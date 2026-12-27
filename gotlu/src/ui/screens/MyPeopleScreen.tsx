import { ASSET_MANIFEST } from '../../assets/manifest';
import { DILEMMA_BY_ID } from '../../rules/content';
import type { GameCommand, PlayerView } from '../../rules/types';
import { getTrustBand } from '../../rules/view';

interface MyPeopleScreenProps {
  view: PlayerView;
  onDispatch: (cmd: GameCommand) => void;
}

export function MyPeopleScreen({ view, onDispatch }: MyPeopleScreenProps) {
  const p = view.self.people;
  const band = getTrustBand(p.trust);
  const portrait = ASSET_MANIFEST.portraits[p.mood];
  const dilemma = view.self.activeDilemmaId ? DILEMMA_BY_ID[view.self.activeDilemmaId] : null;
  const lowest = Math.min(p.food, p.knowledge, p.cooperation);

  return (
    <div className="stack">
      <div className="spread">
        <h2>{p.name}</h2>
        <span className={`badge ${band === 'Devoted' ? 'moss' : band === 'Hostile' ? 'clay' : 'ochre'}`}>
          {band} • Trust {p.trust}
        </span>
      </div>

      {/* Portrait & reaction */}
      <section className="card">
        <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
          <div className="portrait-box">
            <img src={portrait} alt={`${p.name} portrait showing ${p.mood} mood`} />
          </div>
          <div className="stack" style={{ flex: 1, gap: '4px' }}>
            <div className="spread">
              <strong>{p.proxy.name}</strong>
              <span className="badge">Mood: {p.mood}</span>
            </div>
            <p className="speech" style={{ margin: 0 }}>
              “{p.lastReactionReason}”
            </p>
            <span className="muted">
              Population: <strong className="mono-num">{p.population}</strong> • Progress:{' '}
              <strong className="mono-num">{p.progress}</strong> (paced by lowest need: {lowest})
            </span>
            <span className="muted">
              Proxy heir: <strong>{p.proxy.heirName}</strong>{' '}
              {p.proxy.rejected ? `(Rejected: ${p.proxy.rejectionReason})` : '(+1 Trust/day)'}
            </span>
          </div>
        </div>
      </section>

      {/* Needs */}
      <section className="card">
        <div className="grid-2">
          {[
            { label: 'Food', val: p.food, cls: 'food', note: 'Grows >40, falls <25' },
            { label: 'Knowledge', val: p.knowledge, cls: 'knowledge', note: 'Drives progress' },
            { label: 'Cooperation', val: p.cooperation, cls: 'coop', note: 'Helps defense' },
            { label: 'Trust', val: p.trust, cls: 'trust', note: `${band} band` },
          ].map((m) => (
            <div key={m.label}>
              <div className="meter-head">
                <span>{m.label}</span>
                <span>{m.val}/100</span>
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

      {/* Age direction */}
      <section className="card">
        <div className="card-header">
          <h3>Age Direction</h3>
          {band === 'Hostile' && <span className="badge clay">Ignored while Hostile</span>}
        </div>
        <div className="grid-3">
          {(['harvest', 'study', 'accord'] as const).map((dir) => (
            <button
              key={dir}
              type="button"
              className={p.ageDirection === dir ? 'primary' : ''}
              onClick={() =>
                onDispatch({ type: 'SET_AGE_DIRECTION', godId: view.viewerGodId, direction: dir })
              }
            >
              {dir === 'harvest' ? 'Harvest (+Food)' : dir === 'study' ? 'Study (+Knowledge)' : 'Accord (+Coop)'}
            </button>
          ))}
        </div>
      </section>

      {/* Active Dilemma */}
      <section className="card">
        <div className="card-header">
          <h3>{dilemma ? dilemma.title : 'No Pending Dilemma'}</h3>
          <span className="badge ochre">Choice</span>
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
            New dilemmas arrive with each dawn. Advance time to continue your people’s story.
          </p>
        )}
      </section>
    </div>
  );
}
