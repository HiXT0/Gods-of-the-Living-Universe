import { useState } from 'react';
import { GAME_CONFIG } from '../../rules/config';
import type { GameCommand, PlayerView } from '../../rules/types';
import type { ScreenId } from '../components/BottomNav';

interface OrbContestScreenProps {
  view: PlayerView;
  onNavigate: (screen: ScreenId) => void;
  onDispatch: (cmd: GameCommand) => void;
}

export function OrbContestScreen({ view, onNavigate, onDispatch }: OrbContestScreenProps) {
  const contest = view.activeContest;
  const last = view.lastContestResult;
  const [bidAmount, setBidAmount] = useState(15);

  const alreadyBid = contest?.myBids.some((b) => b.round === contest.round) ?? false;
  const godName = (id: string | null) => {
    if (!id) return 'None';
    if (id === view.viewerGodId) return view.self.name;
    return view.others.find((o) => o.id === id)?.name ?? id;
  };

  return (
    <div className="stack">
      <div className="spread">
        <h2>Orb Hour Contest</h2>
        <button type="button" className="compact" onClick={() => onNavigate('atlas')}>
          ← Atlas
        </button>
      </div>

      {contest && contest.active ? (
        <section className="card">
          <div className="card-header">
            <h3>
              {view.orbs.find((o) => o.id === contest.orbId)?.name ?? 'Contested Orb'} — Round {contest.round}/{GAME_CONFIG.contestRounds}
            </h3>
            <span className="badge ochre">{contest.minutesLeftInRound}m left</span>
          </div>

          <p className="muted" style={{ margin: 0 }}>
            Secret bids: {contest.otherBidCount} other bid(s) sealed. Runner-ups receive {Math.round(GAME_CONFIG.runnerUpRefundRate * 100)}% refund.
            Winning side pays in full; others get 50% back. Losing finder gets {GAME_CONFIG.losingFinderShare} Aether. Ties use a random draw.
          </p>

          {alreadyBid ? (
            <div className="card-subtle stack" style={{ gap: '8px' }}>
              <span>
                Your secret bid for Round {contest.round} is sealed. The timer counts down every minute, or resolve the round now:
              </span>
              <button
                type="button"
                className="compact primary"
                onClick={() =>
                  onDispatch({ type: 'ADVANCE_TIME', minutes: Math.max(1, contest.minutesLeftInRound) })
                }
              >
                Resolve Round {contest.round} Now (+{contest.minutesLeftInRound}m)
              </button>
            </div>
          ) : (
            <div className="stack">
              <label className="field">
                Secret Aether Bid ({GAME_CONFIG.minBidAether}–{GAME_CONFIG.maxClaimSpendAether})
                <input
                  type="number"
                  min={GAME_CONFIG.minBidAether}
                  max={GAME_CONFIG.maxClaimSpendAether}
                  value={bidAmount}
                  onChange={(e) => setBidAmount(Number(e.target.value))}
                />
              </label>
              <button
                type="button"
                className="primary"
                disabled={view.self.aether < bidAmount || bidAmount < GAME_CONFIG.minBidAether}
                onClick={() =>
                  onDispatch({ type: 'PLACE_BID', godId: view.viewerGodId, amount: bidAmount })
                }
              >
                Seal Secret Bid ({bidAmount} Aether)
              </button>
            </div>
          )}

          {contest.roundResults.length > 0 && (
            <div className="stack">
              <strong>Resolved Rounds</strong>
              {contest.roundResults.map((r) => (
                <div key={r.round} className="card-subtle">
                  Round {r.round}: {r.note}
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="card">
          <h3>No Active Contest Right Now</h3>
          <p className="muted" style={{ margin: 0 }}>
            Daily Orb Hour opens automatically at {GAME_CONFIG.orbHourStartHourUtc}:00 game time ({GAME_CONFIG.orbHourDurationMinutes} minutes, 3 secret rounds).
            Next Orb Hour in <strong>{Math.floor(view.minutesUntilOrbHour / 60)}h {view.minutesUntilOrbHour % 60}m</strong>.
          </p>
        </section>
      )}

      {last && (
        <section className="card">
          <div className="card-header">
            <h3>Latest Contest Result</h3>
            <span className="badge teal">Day {last.day}</span>
          </div>
          <p style={{ margin: 0 }}>
            Winner: <strong>{godName(last.winnerGodId)}</strong>
          </p>
          {last.roundResults.map((r) => (
            <div key={r.round} className="muted">
              R{r.round}: {r.note}
            </div>
          ))}
        </section>
      )}

      <section className="card">
        <h3>Orb Status & Visibility</h3>
        <div className="stack">
          {view.orbs.map((orb) => (
            <div key={orb.id} className="card-subtle spread">
              <div>
                <strong>{orb.name}</strong>
                <div className="muted">
                  Holder: {godName(orb.holderGodId)} •{' '}
                  {orb.status === 'hidden'
                    ? orb.siteFound && orb.siteId !== null
                      ? `Found at ${orb.siteId}; awaiting Orb Hour`
                      : orb.siteId !== null
                        ? `Your ${view.self.domain} domain senses an Orb at ${orb.siteId}`
                      : orb.clueRevealed
                        ? `Clue on ${orb.clueSiteIds.join(', ')} (exact site hidden)`
                        : 'Location hidden'
                    : `Visible (${orb.status})`}
                </div>
              </div>
              <span className={`badge ${orb.status === 'bonded' ? 'teal' : orb.status === 'contested' ? 'clay' : ''}`}>
                {orb.status}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
