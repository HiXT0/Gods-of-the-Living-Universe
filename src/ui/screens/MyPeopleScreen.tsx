import { useState } from 'react';
import { ASSET_MANIFEST } from '../../assets/manifest';
import { GAME_CONFIG } from '../../rules/config';
import { DILEMMA_BY_ID, SPECIES_TRAITS } from '../../rules/content';
import type { GameCommand, PlayerView } from '../../rules/types';
import { getTrustBand } from '../../rules/view';
import type { ScreenId } from '../components/BottomNav';

interface MyPeopleScreenProps {
  view: PlayerView;
  onNavigate: (screen: ScreenId) => void;
  onDispatch: (cmd: GameCommand) => void;
}

const AGE_DIRECTION_META = {
  explore: { label: 'Explore', hint: 'Seeks clues, routes & new sites' },
  grow: { label: 'Grow', hint: 'Raises food stores & population' },
  learn: { label: 'Learn', hint: 'Builds knowledge & crafts' },
  defend: { label: 'Defend', hint: 'Steadies cooperation & walls' },
} as const;

function getCivilizationStage(progress: number): {
  title: string;
  tier: string;
  nextAt: number | null;
  summary: string;
} {
  if (progress < 25) {
    return {
      title: 'Early Settlement',
      tier: 'Stage I',
      nextAt: 25,
      summary: 'Permanent hearths, reed granaries, and shared laws mark your founding civilization.',
    };
  }
  if (progress < 50) {
    return {
      title: 'River Towns',
      tier: 'Stage II',
      nextAt: 50,
      summary: 'Trade boats, storehouses, and market squares connect neighboring settlements.',
    };
  }
  if (progress < 75) {
    return {
      title: 'Bronze Cities',
      tier: 'Stage III',
      nextAt: 75,
      summary: 'Walled citadels, kilns, and written tallies rise beneath your watchful gaze.',
    };
  }
  if (progress < 100) {
    return {
      title: 'Observatory Age',
      tier: 'Stage IV',
      nextAt: 100,
      summary: 'Scholars map the solar system and chart the orbits of the Creator Orbs.',
    };
  }
  return {
    title: 'Living Wonder',
    tier: 'Stage V',
    nextAt: null,
    summary: 'Your people stand at the apex of the season’s chronicle.',
  };
}

export function MyPeopleScreen({ view, onNavigate, onDispatch }: MyPeopleScreenProps) {
  const [proxyName, setProxyName] = useState('');
  const [heirName, setHeirName] = useState('');
  const [showProxyForm, setShowProxyForm] = useState(false);

  const p = view.self.people;
  const sp = view.self.species;
  const dilemma = view.self.activeDilemmaId ? DILEMMA_BY_ID[view.self.activeDilemmaId] : null;

  if (!p) {
    return (
      <div className="stack">
        <div className="spread">
          <h2>No People Yet</h2>
          <span className="badge ochre">Godling</span>
        </div>
        <section className="card stack">
          <p style={{ margin: 0 }}>
            Under Plan v7, only Creators have a people. Explore the living system, find a Creator Orb, and win its Orb Hour contest. Then design a species and found an Early Civilization.
          </p>
          <div className="row">
            <button type="button" className="primary compact" onClick={() => onNavigate('atlas')}>
              Open Solar System →
            </button>
          </div>
        </section>
        {dilemma && (
          <section className="card stack">
            <div className="card-header">
              <h3>{dilemma.title}</h3>
              <span className="badge ochre">{dilemma.speaker}</span>
            </div>
            <p style={{ margin: 0 }}>{dilemma.prompt}</p>
            <div className="stack">
              {dilemma.choices.map((ch) => (
                <div key={ch.id} className="card-subtle stack">
                  <strong>{ch.label}</strong>
                  <div className="muted">
                    Gain: <strong>{ch.gainSummary}</strong> • Cost: <strong>{ch.costSummary}</strong>
                  </div>
                  <button
                    type="button"
                    className="compact primary"
                    onClick={() =>
                      onDispatch({
                        type: 'RESOLVE_DILEMMA',
                        godId: view.viewerGodId,
                        dilemmaId: dilemma.id,
                        choiceId: ch.id,
                      })
                    }
                  >
                    Choose This Path
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  const band = getTrustBand(p.trust);
  const portrait = ASSET_MANIFEST.portraits[p.mood];
  const needs = [
    { key: 'Food', val: p.food },
    { key: 'Knowledge', val: p.knowledge },
    { key: 'Cooperation', val: p.cooperation },
  ];
  const lowestNeed = needs.reduce((min, cur) => (cur.val < min.val ? cur : min), needs[0]);
  const civ = getCivilizationStage(p.progress);
  const progressPct = Math.min(100, Math.max(0, Math.round(p.progress)));
  const canAffordProxy = view.self.aether >= GAME_CONFIG.aetherAppointProxyCost;
  const activeTraits = sp
    ? sp.traitIds
        .map((id) => SPECIES_TRAITS.find((t) => t.id === id)?.name)
        .filter((n): n is string => Boolean(n))
    : [];

  return (
    <div className="stack">
      <div className="spread">
        <div>
          <h2>{p.name}</h2>
          <span className="muted" style={{ fontSize: '0.8rem' }}>
            {sp ? `${sp.name} • ${sp.habitat} ${sp.bodyPlan}` : 'Civilized People'}
          </span>
        </div>
        <span className={`badge ${band === 'Devoted' ? 'moss' : band === 'Hostile' ? 'clay' : 'ochre'}`}>
          {band} • Trust {p.trust}
        </span>
      </div>

      {/* Early Civilization Banner */}
      <section className="card civ-stage-card stack">
        <div className="spread">
          <div className="row" style={{ gap: '8px', alignItems: 'center' }}>
            <span className="civ-stage-pill">{civ.tier}</span>
            <strong style={{ fontFamily: 'Georgia, serif', fontSize: '1.02rem' }}>{civ.title}</strong>
          </div>
          <span className="mono-num muted" style={{ fontSize: '0.82rem' }}>
            Progress {p.progress}{civ.nextAt ? `/${civ.nextAt}` : ''}
          </span>
        </div>
        <div className="civ-progress-track">
          <div className="civ-progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
        <p className="muted" style={{ margin: 0, fontSize: '0.82rem' }}>
          {civ.summary} Paced by lowest need: <strong>{lowestNeed.key} ({lowestNeed.val})</strong>.
        </p>
        <div className="row" style={{ gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" className="compact" onClick={() => onNavigate('species')}>
            Species Sketch ({activeTraits.length} Traits)
          </button>
          <button type="button" className="compact" onClick={() => onNavigate('atlas')}>
            View on Atlas
          </button>
        </div>
      </section>

      {/* Portrait & Spoken Reaction */}
      <section className="card">
        <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
          <div className="portrait-box">
            <img src={portrait} alt={`${p.name} portrait showing ${p.mood} mood`} />
          </div>
          <div className="stack" style={{ flex: 1, gap: '4px' }}>
            <div className="spread">
              <strong>{p.proxy ? p.proxy.name : 'Council of Elders'}</strong>
              <span className="badge">Mood: {p.mood}</span>
            </div>
            <p className="speech" style={{ margin: 0 }}>
              “{p.lastReactionReason}”
            </p>
            <span className="muted" style={{ fontSize: '0.82rem' }}>
              Population: <strong className="mono-num">{p.population}</strong>
              {p.food > 40 ? ' (growing)' : p.food < 25 ? ' (declining)' : ' (steady)'}
            </span>
            {p.proxy && (
              <span className="muted" style={{ fontSize: '0.8rem' }}>
                Heir: <strong>{p.proxy.heirName}</strong>{' '}
                {p.proxy.rejected ? `(Rejected: ${p.proxy.rejectionReason})` : '(+1 Trust/day)'}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Pillars of Civilization */}
      <section className="card">
        <div className="card-header">
          <h3>Pillars of Civilization</h3>
          <span className="muted">Updated hourly</span>
        </div>
        <div className="grid-2">
          {[
            { label: 'Food', val: p.food, cls: 'food', note: 'Grows >40, falls <25' },
            { label: 'Knowledge', val: p.knowledge, cls: 'knowledge', note: 'Raises progress' },
            { label: 'Cooperation', val: p.cooperation, cls: 'coop', note: 'Steadies defense' },
            { label: 'Trust', val: p.trust, cls: 'trust', note: `${band} (<35 Hostile, 70+ Devoted)` },
          ].map((m) => (
            <div key={m.label}>
              <div className="meter-head">
                <span>{m.label}</span>
                <span className="mono-num">{m.val}/100</span>
              </div>
              <div className="meter-track">
                <div className={`meter-fill ${m.cls}`} style={{ width: `${m.val}%` }} />
              </div>
              <span className="muted" style={{ fontSize: '0.72rem' }}>
                {m.note}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Age Direction */}
      <section className="card stack">
        <div className="card-header">
          <h3>Age Direction</h3>
          {band === 'Hostile' && <span className="badge clay">Ignored while Hostile</span>}
        </div>
        <div className="grid-2">
          {(['explore', 'grow', 'learn', 'defend'] as const).map((dir) => (
            <button
              key={dir}
              type="button"
              className={`domain-choice ${p.ageDirection === dir ? 'selected' : ''}`}
              onClick={() =>
                onDispatch({ type: 'SET_AGE_DIRECTION', godId: view.viewerGodId, direction: dir })
              }
            >
              <strong>{AGE_DIRECTION_META[dir].label}</strong>
              <span className="muted" style={{ fontSize: '0.74rem' }}>
                {AGE_DIRECTION_META[dir].hint}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Proxy Appointment */}
      <section className="card stack">
        <div className="spread">
          <div>
            <h3>Mortal Proxy</h3>
            <span className="muted" style={{ fontSize: '0.78rem' }}>
              Adds +1 Trust/day • Named heir succeeds if lost
            </span>
          </div>
          <button
            type="button"
            className="compact"
            onClick={() => setShowProxyForm((prev) => !prev)}
          >
            {showProxyForm ? 'Close' : p.proxy ? 'Replace Proxy' : `Appoint (${GAME_CONFIG.aetherAppointProxyCost} Aether)`}
          </button>
        </div>
        {showProxyForm && (
          <div className="card-subtle stack">
            <div className="grid-2">
              <label className="field">
                Proxy Name
                <input
                  value={proxyName}
                  onChange={(e) => setProxyName(e.target.value)}
                  placeholder="e.g. Mira of the Locks"
                />
              </label>
              <label className="field">
                Named Heir
                <input
                  value={heirName}
                  onChange={(e) => setHeirName(e.target.value)}
                  placeholder="e.g. Taro the Scribe"
                />
              </label>
            </div>
            <button
              type="button"
              className="primary compact"
              disabled={!canAffordProxy || !proxyName.trim() || !heirName.trim()}
              onClick={() => {
                onDispatch({
                  type: 'APPOINT_PROXY',
                  godId: view.viewerGodId,
                  name: proxyName.trim(),
                  heirName: heirName.trim(),
                });
                setProxyName('');
                setHeirName('');
                setShowProxyForm(false);
              }}
            >
              {canAffordProxy
                ? `Appoint Proxy (−${GAME_CONFIG.aetherAppointProxyCost} Aether)`
                : `Need ${GAME_CONFIG.aetherAppointProxyCost} Aether`}
            </button>
          </div>
        )}
      </section>

      {/* Active Dilemma */}
      <section className="card stack">
        <div className="card-header">
          <h3>{dilemma ? dilemma.title : 'No Pending Dilemma'}</h3>
          <span className="badge ochre">{dilemma ? dilemma.speaker : 'Choice'}</span>
        </div>
        {dilemma ? (
          <>
            <p style={{ margin: 0 }}>{dilemma.prompt}</p>
            <div className="stack">
              {dilemma.choices.map((ch) => (
                <div key={ch.id} className="card-subtle stack">
                  <strong>{ch.label}</strong>
                  <div className="muted">
                    Gain: <strong>{ch.gainSummary}</strong> • Cost: <strong>{ch.costSummary}</strong>
                  </div>
                  <button
                    type="button"
                    className="compact primary"
                    onClick={() =>
                      onDispatch({
                        type: 'RESOLVE_DILEMMA',
                        godId: view.viewerGodId,
                        dilemmaId: dilemma.id,
                        choiceId: ch.id,
                      })
                    }
                  >
                    Choose This Path
                  </button>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            New dilemmas arrive with each dawn. Advance time to continue your civilization’s story.
          </p>
        )}
      </section>
    </div>
  );
}
