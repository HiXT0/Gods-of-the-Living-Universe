import { useState } from 'react';
import { DOMAIN_META, PACT_CLAUSES } from '../../rules/content';
import type { GameCommand, PactClause, PlayerView } from '../../rules/types';
import type { ScreenId } from '../components/BottomNav';

interface PantheonScreenProps {
  view: PlayerView;
  onNavigate: (screen: ScreenId) => void;
  onDispatch: (cmd: GameCommand) => void;
}

export function PantheonScreen({ view, onNavigate, onDispatch }: PantheonScreenProps) {
  const [selectedGodId, setSelectedGodId] = useState(view.others[0]?.id ?? '');
  const [clause, setClause] = useState<PactClause>('non_aggression');
  const [messageText, setMessageText] = useState('');
  const [transferAmt, setTransferAmt] = useState(5);

  const godName = (id: string) =>
    id === view.viewerGodId ? view.self.name : view.others.find((o) => o.id === id)?.name ?? id;

  const activeWars = view.wars.filter((w) => w.active);

  return (
    <div className="stack">
      <div className="spread">
        <h2>Pantheon ({view.others.length + 1} Gods)</h2>
        {activeWars.length > 0 && (
          <button type="button" className="compact danger" onClick={() => onNavigate('war')}>
            War Room ({activeWars.length})
          </button>
        )}
      </div>

      {/* Explicit fix for prototype bug: Pantheon lists ALL 7 other gods */}
      <section className="card">
        <div className="card-header">
          <h3>Other Gods of the World</h3>
          <span className="muted">Secret Aether/Spark hidden</span>
        </div>
        <div className="grid-2">
          {view.others.map((g) => (
            <div key={g.id} className="card-subtle stack" style={{ gap: '4px' }}>
              <div className="spread">
                <div className="row" style={{ gap: '6px', alignItems: 'center' }}>
                  <span
                    className="god-sigil-dot"
                    style={{ backgroundColor: DOMAIN_META[g.domain].color }}
                    aria-hidden="true"
                  />
                  <strong>{g.name}</strong>
                </div>
                <span className="badge" style={{ borderColor: DOMAIN_META[g.domain].color }}>
                  {DOMAIN_META[g.domain].label} • {DOMAIN_META[g.domain].counters}
                </span>
              </div>
              <div className="muted">
                {g.peopleName} • Pop {g.population} • Trust: {g.trustBand}
              </div>
              <div className="muted">
                {g.isCreator ? 'Creator' : 'Seeker'} • Orbs: {g.orbsHeldCount} • Wars Won: {g.warsWon}
              </div>
              <div className="row">
                <button
                  type="button"
                  className="compact"
                  onClick={() => setSelectedGodId(g.id)}
                >
                  Select
                </button>
                {view.self.isCreator && g.isCreator && (
                  <button type="button" className="compact danger"
                    onClick={() => onDispatch({ type: 'DECLARE_WAR', attackerId: view.viewerGodId, defenderId: g.id, stake: 'orb' })}>
                    War for their Orb (you stake yours)
                  </button>
                )}
                <button
                  type="button"
                  className="compact danger"
                  onClick={() =>
                    onDispatch({
                      type: 'DECLARE_WAR',
                      attackerId: view.viewerGodId,
                      defenderId: g.id,
                      stake: 'tribute',
                    })
                  }
                >
                  War for tribute
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Diplomacy & Pacts */}
      <section className="card">
        <div className="card-header">
          <h3>Diplomacy with {godName(selectedGodId)}</h3>
          <span className="badge ochre">Fixed Clauses</span>
        </div>

        <label className="field">
          Target God
          <select value={selectedGodId} onChange={(e) => setSelectedGodId(e.target.value)}>
            {view.others.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </label>

        <div className="grid-2">
          <label className="field">
            Pact Clause
            <select value={clause} onChange={(e) => setClause(e.target.value as PactClause)}>
              {(Object.keys(PACT_CLAUSES) as PactClause[]).map((c) => (
                <option key={c} value={c}>
                  {PACT_CLAUSES[c].title}
                </option>
              ))}
            </select>
          </label>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <button
              type="button"
              className="primary"
              style={{ width: '100%' }}
              onClick={() =>
                onDispatch({
                  type: 'PROPOSE_PACT',
                  proposerId: view.viewerGodId,
                  targetId: selectedGodId,
                  clause,
                })
              }
            >
              Propose Pact
            </button>
          </div>
        </div>
        <span className="muted">{PACT_CLAUSES[clause].summary}</span>

        <div className="grid-2" style={{ marginTop: '4px' }}>
          <label className="field">
            Send Aether (fee +2)
            <input
              type="number"
              min={1}
              max={20}
              value={transferAmt}
              onChange={(e) => setTransferAmt(Number(e.target.value))}
            />
          </label>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <button
              type="button"
              style={{ width: '100%' }}
              onClick={() =>
                onDispatch({
                  type: 'TRANSFER_AETHER',
                  fromGodId: view.viewerGodId,
                  toGodId: selectedGodId,
                  amount: transferAmt,
                })
              }
            >
              Transfer {transferAmt} Aether
            </button>
          </div>
        </div>

        <label className="field">
          Send Private Message
          <div className="row" style={{ flexWrap: 'nowrap' }}>
            <input
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Write a brief missive..."
            />
            <button
              type="button"
              className="compact primary"
              onClick={() => {
                if (messageText.trim()) {
                  onDispatch({
                    type: 'SEND_MESSAGE',
                    fromGodId: view.viewerGodId,
                    toGodId: selectedGodId,
                    text: messageText,
                  });
                  setMessageText('');
                }
              }}
            >
              Send
            </button>
          </div>
        </label>
      </section>

      {/* Active & Past Pacts */}
      <section className="card">
        <h3>Pacts ({view.pacts.length})</h3>
        {view.pacts.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No pacts forged yet.
          </p>
        ) : (
          <div className="stack">
            {view.pacts.map((pact) => {
              const isInvolved =
                pact.proposerId === view.viewerGodId || pact.targetId === view.viewerGodId;
              return (
                <div key={pact.id} className="card-subtle stack">
                  <div className="spread">
                    <strong>{PACT_CLAUSES[pact.clause].title}</strong>
                    <span className={`badge ${pact.status === 'active' ? 'moss' : pact.status === 'broken' ? 'clay' : ''}`}>
                      {pact.status}
                    </span>
                  </div>
                  <div className="muted">
                    {godName(pact.proposerId)} ↔ {godName(pact.targetId)} • Expires Day {pact.expiresDay}
                  </div>
                  {pact.status === 'proposed' && pact.targetId === view.viewerGodId && (
                    <div className="row">
                      <button
                        type="button"
                        className="compact primary"
                        onClick={() =>
                          onDispatch({ type: 'RESPOND_PACT', godId: view.viewerGodId, pactId: pact.id, accept: true })
                        }
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        className="compact"
                        onClick={() =>
                          onDispatch({ type: 'RESPOND_PACT', godId: view.viewerGodId, pactId: pact.id, accept: false })
                        }
                      >
                        Decline
                      </button>
                    </div>
                  )}
                  {pact.status === 'active' && isInvolved && (
                    <div className="row">
                      <button
                        type="button"
                        className="compact"
                        onClick={() => onDispatch({ type: 'LEAVE_PACT', godId: view.viewerGodId, pactId: pact.id })}
                      >
                        Leave Cleanly
                      </button>
                      <button
                        type="button"
                        className="compact danger"
                        onClick={() => onDispatch({ type: 'BREAK_PACT', godId: view.viewerGodId, pactId: pact.id })}
                      >
                        Break Pact
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Messages */}
      <section className="card">
        <h3>Messages ({view.messages.length})</h3>
        {view.messages.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No correspondence yet.
          </p>
        ) : (
          view.messages.slice(0, 12).map((m) => (
            <div key={m.id} className="card-subtle">
              <strong>
                {godName(m.fromGodId)} → {godName(m.toGodId)}
              </strong>{' '}
              <span className="muted">(Day {m.day})</span>
              <div>{m.text}</div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
