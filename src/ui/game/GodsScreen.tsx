import { useMemo, useState } from 'react';
import { ASSET_MANIFEST } from '../../assets/manifest';
import { GAME_CONFIG } from '../../rules/config';
import { DOMAIN_META, PACT_CLAUSES, PERMISSION_LABELS, getAiTemplate } from '../../rules/content';
import { PACT_PERMISSIONS } from '../../rules/effects';
import type { GameCommand, PactClause, PlayerView, PublicGodView } from '../../rules/types';
import { atlasSound } from '../sound';
import { ArrowRight } from './glyphs';
import { DOMAIN_COLOR, DOMAIN_GLYPH } from './layout';

interface GodsScreenProps {
  view: PlayerView;
  onDispatch: (cmd: GameCommand) => void;
  onOpenWar: (targetId: string) => void;
}

function portraitForGod(view: PlayerView, godId: string): string {
  if (godId === view.viewerGodId) return ASSET_MANIFEST.celestial.wayfarerPortrait;
  const key = getAiTemplate(godId)?.portrait;
  const table = ASSET_MANIFEST.godPortraits as Record<string, string>;
  return (key && table[key]) || ASSET_MANIFEST.celestial.wayfarerPortrait;
}

function statusLine(god: PublicGodView, day: number): string {
  if (day < god.weakenedUntilDay) return `Weakened until Day ${god.weakenedUntilDay}`;
  if (god.protectedLeaveUntilDay && day <= god.protectedLeaveUntilDay) return `On protected leave until Day ${god.protectedLeaveUntilDay}`;
  if (god.isCreator) return `Creator of ${god.peopleName ?? 'a people'}`;
  return 'Godling, hunting an Orb';
}

function permissionsFor(clause: PactClause): string {
  const perms = PACT_PERMISSIONS[clause];
  if (perms === 'all') return Object.values(PERMISSION_LABELS).join(', ');
  if (perms.length === 0) return 'No territory permissions; only the written clause applies.';
  return perms.map((p) => PERMISSION_LABELS[p] ?? p).join(', ');
}

export function GodsScreen({ view, onDispatch, onOpenWar }: GodsScreenProps) {
  const self = view.self;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [clause, setClause] = useState<PactClause>('non_aggression');
  const [aetherAmount, setAetherAmount] = useState(10);
  const [message, setMessage] = useState('');
  const [sentNote, setSentNote] = useState<string | null>(null);

  const selected = view.others.find((o) => o.id === selectedId) ?? null;
  const template = selected ? getAiTemplate(selected.id) : undefined;

  const incoming = view.pacts.filter((p) => p.status === 'proposed' && p.targetId === self.id);
  const outgoing = view.pacts.filter((p) => p.status === 'proposed' && p.proposerId === self.id);
  const active = view.pacts.filter((p) => p.status === 'active');
  const recent = useMemo(
    () =>
      view.pacts
        .filter((p) => p.status !== 'proposed')
        .slice()
        .sort((a, b) => b.expiresDay - a.expiresDay)
        .slice(0, 8),
    [view.pacts],
  );
  const threads = useMemo(
    () =>
      selected
        ? view.messages.filter(
            (m) =>
              (m.fromGodId === self.id && m.toGodId === selected.id) ||
              (m.fromGodId === selected.id && m.toGodId === self.id),
          )
        : [],
    [selected, view.messages, self.id],
  );

  const nameOf = (id: string) => (id === self.id ? self.name : view.others.find((o) => o.id === id)?.name ?? id);

  const openGod = (id: string) => {
    atlasSound.playClick();
    setSelectedId(id);
    setSentNote(null);
    setMessage('');
    setAetherAmount(Math.min(10, Math.max(1, self.aether)));
  };

  return (
    <div className="g-screen g-scroll g-gods-screen">
      <div className="g-gods-wrap">
        <header className="g-screen-head">
          <div>
            <span className="g-eyebrow">The pantheon · Day {view.day}</span>
            <h1>Gods & pacts</h1>
            <p className="g-lead">
              Seven rival gods share the solar system. Each has a face, a domain, a temperament and lines you will hear across Orb Hour, pacts and war. Tap a god to open one side panel.
            </p>
          </div>
        </header>

        {(incoming.length > 0 || outgoing.length > 0) && (
          <section className="g-pact-inbox" aria-label="Pending pacts">
            {incoming.map((p) => {
              const proposer = view.others.find((o) => o.id === p.proposerId);
              const t = getAiTemplate(p.proposerId);
              return (
                <div key={p.id} className="g-pact-card incoming">
                  <div className="g-pact-portrait">
                    <img src={portraitForGod(view, p.proposerId)} alt="" />
                  </div>
                  <div className="g-pact-copy">
                    <span className="g-eyebrow">Pact offered · {PACT_CLAUSES[p.clause].title}</span>
                    <strong>{p.proposerId === self.id ? 'You' : proposer?.name ?? 'A god'} offers an agreement</strong>
                    <p>“{t?.lines.pact ?? 'Will you stand with me?'}”</p>
                    <small>{PACT_CLAUSES[p.clause].summary} Permissions: {permissionsFor(p.clause)}. Lasts 10 days.</small>
                  </div>
                  <div className="g-pact-actions">
                    <button
                      type="button"
                      className="g-btn primary"
                      onClick={() => {
                        atlasSound.playChime();
                        onDispatch({ type: 'RESPOND_PACT', godId: self.id, pactId: p.id, accept: true });
                      }}
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      className="g-btn ghost"
                      onClick={() => {
                        atlasSound.playClick();
                        onDispatch({ type: 'RESPOND_PACT', godId: self.id, pactId: p.id, accept: false });
                      }}
                    >
                      Decline
                    </button>
                  </div>
                </div>
              );
            })}
            {outgoing.map((p) => (
              <div key={p.id} className="g-pact-card outgoing">
                <div className="g-pact-portrait">
                  <img src={portraitForGod(view, p.targetId)} alt="" />
                </div>
                <div className="g-pact-copy">
                  <span className="g-eyebrow">Waiting for an answer</span>
                  <strong>{PACT_CLAUSES[p.clause].title} → {nameOf(p.targetId)}</strong>
                  <small>{PACT_CLAUSES[p.clause].summary} They answer on their next action.</small>
                </div>
              </div>
            ))}
          </section>
        )}

        <div className="g-gods-layout">
          <div className="g-gods-grid" aria-label="Rival gods">
            {view.others.map((g) => {
              const t = getAiTemplate(g.id);
              const color = DOMAIN_COLOR[g.domain];
              const isSelected = selectedId === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  className={`g-god-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => openGod(g.id)}
                  aria-pressed={isSelected}
                >
                  <span className="g-god-portrait" style={{ borderColor: color }}>
                    <img src={portraitForGod(view, g.id)} alt={g.name} loading="lazy" />
                    <span className="g-god-domain" style={{ color, borderColor: `${color}66` }}>
                      {DOMAIN_GLYPH[g.domain]} {DOMAIN_META[g.domain].label}
                    </span>
                  </span>
                  <span className="g-god-copy">
                    <strong>{g.name}</strong>
                    <em>{g.isCreator ? `${g.peopleName ?? 'People'} · ${g.population ?? 0} people` : 'Godling · no people yet'}</em>
                    <small>{statusLine(g, view.day)}</small>
                    <small className="g-god-tags">
                      ◉ {g.orbsHeldCount} Orb{g.orbsHeldCount === 1 ? '' : 's'} · ★ {g.pactsKept} kept · ⚔ {g.warsWon} won
                    </small>
                    {t && <span className="g-god-quote">“{t.personality}”</span>}
                    {!t && <span className="g-god-quote">A traveller like you, still writing their story.</span>}
                  </span>
                  <span className="g-god-open" aria-hidden="true"><ArrowRight /></span>
                </button>
              );
            })}
          </div>

          {selected && (
            <>
              <button type="button" className="g-sheet-backdrop" aria-label="Close god details" onClick={() => setSelectedId(null)} />
              <aside className="g-god-detail" aria-label={`${selected.name} details`}>
                <div className="g-panel-head">
                  <div className="g-god-detail-title">
                    <img src={portraitForGod(view, selected.id)} alt={selected.name} />
                    <div>
                      <span className="g-eyebrow">{DOMAIN_META[selected.domain].label} · {selected.isCreator ? 'Creator' : 'Godling'}</span>
                      <h2>{selected.name}</h2>
                      <small>{statusLine(selected, view.day)}</small>
                      {portraitForGod(view, selected.id) !== ASSET_MANIFEST.godPortraits['god-fire'] && (
                        <span className="g-placeholder-tag" title="Reused painted portrait used until final rival art is delivered">
                          Placeholder portrait
                        </span>
                      )}
                    </div>
                  </div>
                  <button type="button" className="g-close" onClick={() => setSelectedId(null)} aria-label="Close god details">×</button>
                </div>

                <p className="g-lead">
                  {template?.personality ?? 'A rival god with a domain, a home site and a plan for this season.'}
                </p>

                <div className="g-god-stats">
                  <div><small>Domain</small><strong style={{ color: DOMAIN_COLOR[selected.domain] }}>{DOMAIN_META[selected.domain].label}</strong></div>
                  <div><small>Style</small><strong>{template?.aiStyle ?? 'unknown'}</strong></div>
                  <div><small>Trust band</small><strong>{selected.trustBand ?? '—'}</strong></div>
                  <div><small>Pacts broken</small><strong>{selected.pactsBroken}</strong></div>
                </div>

                {template && (
                  <div className="g-god-lines">
                    {(
                      [
                        ['At Orb Hour', template.lines.bid],
                        ['On a pact', template.lines.pact],
                        ['Declaring war', template.lines.attack],
                        ['After defeat', template.lines.defeat],
                      ] as [string, string][]
                    ).map(([label, line]) => (
                      <div key={label}>
                        <small>{label}</small>
                        <p>{line}</p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="g-subcard">
                  <strong>Offer a pact</strong>
                  <label className="g-field">
                    <span>Clause</span>
                    <select value={clause} onChange={(e) => setClause(e.target.value as PactClause)}>
                      {(Object.keys(PACT_CLAUSES) as PactClause[]).map((c) => (
                        <option key={c} value={c}>{PACT_CLAUSES[c].title}</option>
                      ))}
                    </select>
                  </label>
                  <p className="g-note">
                    {PACT_CLAUSES[clause].summary} <strong>Permissions:</strong> {permissionsFor(clause)}. Lasts {GAME_CONFIG.pactDurationDays} days. {template ? `“${template.lines.pact}”` : ''}
                  </p>
                  <button
                    type="button"
                    className="g-btn primary"
                    onClick={() => {
                      atlasSound.playChime();
                      onDispatch({ type: 'PROPOSE_PACT', proposerId: self.id, targetId: selected.id, clause });
                    }}
                  >
                    Propose {PACT_CLAUSES[clause].title} <ArrowRight />
                  </button>
                </div>

                <div className="g-subcard">
                  <strong>Send Aether</strong>
                  <div className="g-helper-line">
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, Math.min(self.aether, GAME_CONFIG.aetherReceiveMaxPerDay))}
                      value={aetherAmount || ''}
                      onChange={(e) => setAetherAmount(Math.max(0, Math.floor(Number(e.target.value))))}
                      aria-label="Aether to send"
                    />
                    <button
                      type="button"
                      className="g-btn ghost"
                      disabled={aetherAmount < 1 || aetherAmount > self.aether}
                      onClick={() => {
                        atlasSound.playClick();
                        onDispatch({ type: 'TRANSFER_AETHER', fromGodId: self.id, toGodId: selected.id, amount: aetherAmount });
                        setSentNote(`Sent ${aetherAmount} Aether to ${selected.name}. No fee applies.`);
                      }}
                    >
                      Send {aetherAmount || 0} Aether
                    </button>
                  </div>
                  <p className="g-note">You have {self.aether} Aether. A god may receive at most {GAME_CONFIG.aetherReceiveMaxPerDay} Aether per day. Transfer fee: {GAME_CONFIG.aetherTransferFee}.</p>
                  {sentNote && <p className="g-note">{sentNote}</p>}
                </div>

                <div className="g-subcard">
                  <strong>Private message</strong>
                  <label className="g-field">
                    <span>Message to {selected.name}</span>
                    <input value={message} maxLength={160} placeholder="Write a short message…" onChange={(e) => setMessage(e.target.value)} />
                  </label>
                  <button
                    type="button"
                    className="g-btn ghost"
                    disabled={!message.trim()}
                    onClick={() => {
                      atlasSound.playClick();
                      onDispatch({ type: 'SEND_MESSAGE', fromGodId: self.id, toGodId: selected.id, text: message.trim() });
                      setMessage('');
                    }}
                  >
                    Send message
                  </button>
                  {threads.length > 0 && (
                    <div className="g-thread">
                      {threads.slice(-5).map((m) => (
                        <div key={m.id} className={`g-thread-msg ${m.fromGodId === self.id ? 'mine' : ''}`}>
                          <small>Day {m.day} · {m.fromGodId === self.id ? 'You' : selected.name}</small>
                          <p>{m.text}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="g-subcard">
                  <strong>War</strong>
                  <p className="g-note">
                    You may declare war for Orb, territory, research or tribute stake, invite up to two allies (three gods per side), and bring one Creator helper for up to {GAME_CONFIG.warCreatorHelperMaxAether} Aether. A Godling Orb war needs at least two Godlings on the attacking side.
                  </p>
                  <button
                    type="button"
                    className="g-btn war"
                    onClick={() => {
                      atlasSound.playDrumCue();
                      onOpenWar(selected.id);
                    }}
                  >
                    Open war council against {selected.name} <ArrowRight />
                  </button>
                </div>
              </aside>
            </>
          )}
        </div>

        <section className="g-card-block" aria-label="Active and recent pacts">
          <div className="g-spread">
            <span className="g-small-label">Active pacts ({active.length})</span>
            <span className="g-note">Pact terms last {GAME_CONFIG.pactDurationDays} days. Breaking costs {GAME_CONFIG.pactBreakTrustPenalty} Trust and {GAME_CONFIG.pactBreakAetherPenalty} Aether.</span>
          </div>
          {active.length === 0 && <p className="g-note">No active pacts. Propose one from a god’s side panel.</p>}
          <div className="g-pact-list">
            {active.map((p) => {
              const mine = p.proposerId === self.id || p.targetId === self.id;
              const t = getAiTemplate(p.proposerId === self.id ? p.targetId : p.proposerId);
              return (
                <div key={p.id} className="g-pact-row">
                  <div className="g-pact-row-main">
                    <strong>{nameOf(p.proposerId)} ↔ {nameOf(p.targetId)} · {PACT_CLAUSES[p.clause].title}</strong>
                    <small>{PACT_CLAUSES[p.clause].summary} Permissions: {permissionsFor(p.clause)}.</small>
                    <small>Expires Day {p.expiresDay} ({(p.expiresDay - view.day).toFixed(0)} days left) · kept count {view.others.find((o) => o.id === p.proposerId)?.pactsKept ?? '—'}/{view.others.find((o) => o.id === p.targetId)?.pactsKept ?? '—'}</small>
                    {mine && t && <em>“{t.lines.pact}”</em>}
                  </div>
                  {mine && (
                    <div className="g-pact-actions">
                      <button
                        type="button"
                        className="g-btn ghost small"
                        onClick={() => {
                          atlasSound.playClick();
                          onDispatch({ type: 'LEAVE_PACT', godId: self.id, pactId: p.id });
                        }}
                        title="Leave at the end of the current day without a breach penalty."
                      >
                        Leave honorably
                      </button>
                      <button
                        type="button"
                        className="g-btn ghost small danger"
                        onClick={() => {
                          atlasSound.playDrumCue();
                          onDispatch({ type: 'BREAK_PACT', godId: self.id, pactId: p.id });
                        }}
                      >
                        Break pact
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {recent.length > 0 && (
            <p className="g-note">
              Recent: {recent.map((p) => `${nameOf(p.proposerId)} ↔ ${nameOf(p.targetId)} (${PACT_CLAUSES[p.clause].title}) ${p.status}`).join(' · ')}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
