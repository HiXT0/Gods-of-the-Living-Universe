import { useEffect, useMemo, useState } from 'react';
import { ASSET_MANIFEST } from '../../assets/manifest';
import { GAME_CONFIG } from '../../rules/config';
import { getAiTemplate } from '../../rules/content';
import type { GameCommand, PlayerView, PublicContestView, PublicGodView } from '../../rules/types';
import { atlasSound } from '../sound';
import { ArrowRight, OrbMark } from './glyphs';
import { clockLabel } from './layout';
import type { TourStep } from './tour';

interface ContestScreenProps {
  view: PlayerView;
  tour: TourStep | null;
  onDismissTour: () => void;
  onDispatch: (cmd: GameCommand) => void;
  onNavigate: (screen: 'world' | 'species') => void;
}

function portraitFor(view: PlayerView, godId: string): string {
  if (godId === view.viewerGodId) return ASSET_MANIFEST.celestial.wayfarerPortrait;
  const key = getAiTemplate(godId)?.portrait;
  const table = ASSET_MANIFEST.godPortraits as Record<string, string>;
  return (key && table[key]) || ASSET_MANIFEST.celestial.wayfarerPortrait;
}

function nameFor(view: PlayerView, godId: string): string {
  if (godId === view.self.id) return view.self.name;
  return view.others.find((o) => o.id === godId)?.name ?? godId;
}

function ContestBoard({ view, contest }: { view: PlayerView; contest: PublicContestView }) {
  const orb = view.orbs.find((o) => o.id === contest.orbId);
  const godlings = view.others.filter((o) => !o.isCreator);
  const myName = view.self.name;

  return (
    <div className="g-contest-top">
      <div className="g-arena" aria-label={`Contest for ${orb?.name ?? 'the Orb'}`}>
        <div className="g-arena-stars" aria-hidden="true" />
        <div className="g-arena-orbit one" aria-hidden="true" />
        <div className="g-arena-orbit two" aria-hidden="true" />
        <div className={`g-arena-orb ${contest.active ? 'live' : 'settled'}`}>
          <OrbMark size={120} />
          <span>{orb?.name ?? 'Orb'}</span>
        </div>
        {godlings.slice(0, 6).map((g, i) => {
          const angle = (i / Math.min(6, Math.max(1, godlings.length))) * Math.PI * 2 - Math.PI / 2;
          const left = 50 + Math.cos(angle) * 37;
          const top = 50 + Math.sin(angle) * 36;
          const isWinner = contest.winnerGodId === g.id;
          return (
            <div
              key={g.id}
              className={`g-medallion ${isWinner ? 'winner' : ''}`}
              style={{ left: `${left}%`, top: `${top}%` }}
              title={g.name}
            >
              <img src={portraitFor(view, g.id)} alt={g.name} />
              <span>{g.name.split(' ')[0]}</span>
            </div>
          );
        })}
        <div className={`g-medallion self ${contest.winnerGodId === view.self.id ? 'winner' : ''}`}>
          <img src={ASSET_MANIFEST.celestial.wayfarerPortrait} alt={myName} />
          <span>You</span>
        </div>
      </div>

      <div className="g-contest-meta">
        <span className="g-eyebrow">{contest.active ? `Round ${contest.round} of ${GAME_CONFIG.contestRounds}` : 'Contest settled'}</span>
        <h1>{contest.active ? 'Orb Hour' : contest.winnerGodId === view.self.id ? 'The Orb is yours' : 'Another god holds the Orb'}</h1>
        <p className="g-lead">
          {contest.active
            ? `${orb?.name ?? 'This Orb'} · secret bids · three rounds of ten minutes. Highest total after Round ${GAME_CONFIG.contestRounds} bonds with the Orb.`
            : `Day ${contest.day} · ${orb?.name ?? 'Orb'} · winner: ${nameFor(view, contest.winnerGodId ?? '')}`}
        </p>
        <div className="g-round-chips" aria-label="Contest rounds">
          {[1, 2, 3].map((r) => {
            const done = contest.roundResults.some((rr) => rr.round === r) || (!contest.active && r <= GAME_CONFIG.contestRounds);
            const current = contest.active && contest.round === r;
            return (
              <span key={r} className={`g-round-chip ${done ? 'done' : ''} ${current ? 'current' : ''}`}>
                R{r} {done ? '✓' : current ? '· bidding' : '· waiting'}
              </span>
            );
          })}
          {contest.active && <span className="g-round-timer">{clockLabel(contest.minutesLeftInRound)} left</span>}
        </div>
      </div>
    </div>
  );
}

function RoundResults({ view, contest }: { view: PlayerView; contest: PublicContestView }) {
  if (contest.roundResults.length === 0) return null;
  return (
    <div className="g-round-results">
      {contest.roundResults.map((rr) => (
        <div key={rr.round} className="g-round-card">
          <div className="g-round-head">
            <strong>Round {rr.round}</strong>
            <span>{rr.leaderGodId ? `${nameFor(view, rr.leaderGodId)} led the bids` : 'No bids'}</span>
          </div>
          <div className="g-total-bars">
            {Object.entries(rr.totalsByGod)
              .sort((a, b) => b[1] - a[1])
              .map(([gid, total]) => {
                const max = Math.max(1, ...Object.values(rr.totalsByGod));
                return (
                  <div key={gid} className={`g-total-row ${gid === view.viewerGodId ? 'mine' : ''}`}>
                    <span>{nameFor(view, gid)}</span>
                    <div className="g-total-track"><i style={{ width: `${Math.max(3, (total / max) * 100)}%` }} /></div>
                    <strong>{total}</strong>
                  </div>
                );
              })}
          </div>
          <p className="g-note">{rr.note}</p>
        </div>
      ))}
      <p className="g-note">
        Public totals only. Sealed bids stay secret until each round closes. Losers get 50% of every bid back; the finder who loses also receives {GAME_CONFIG.losingFinderShare} Aether from the winner’s payment.
      </p>
    </div>
  );
}

export function ContestScreen({ view, tour, onDismissTour, onDispatch, onNavigate }: ContestScreenProps) {
  const contest = view.activeContest ?? view.lastContestResult;
  const active = Boolean(view.activeContest?.active);
  const self = view.self;
  const isGodling = !self.isCreator;
  const [amount, setAmount] = useState(0);
  const [allyIds, setAllyIds] = useState<string[]>([]);
  const [allyAmounts, setAllyAmounts] = useState<Record<string, number>>({});
  const [helperId, setHelperId] = useState('');
  const [helperAmount, setHelperAmount] = useState(0);
  const roundKey = `${contest?.id ?? 'none'}-${contest?.round ?? 0}`;
  useEffect(() => {
    setAmount(0);
  }, [roundKey]);

  const otherGodlings: PublicGodView[] = useMemo(() => view.others.filter((o) => !o.isCreator), [view.others]);
  const creators: PublicGodView[] = useMemo(() => view.others.filter((o) => o.isCreator), [view.others]);

  if (!contest) {
    return (
      <div className="g-screen g-contest g-scroll">
        <div className="g-contest-empty g-panel-body">
          <OrbMark size={92} />
          <span className="g-eyebrow">Orb Hour</span>
          <h1>No contest is open</h1>
          <p className="g-lead">
            Every day at 18:00 the sunken Orbs open for bidding for 30 minutes. Find an Orb at a site, then rest until Orb Hour. The next Orb Hour is in <strong>{clockLabel(view.minutesUntilOrbHour)}</strong>.
          </p>
          <button type="button" className="g-btn primary" onClick={() => onNavigate('world')}>
            Return to the world <ArrowRight />
          </button>
        </div>
      </div>
    );
  }

  const orb = view.orbs.find((o) => o.id === contest.orbId);
  const currentBid = contest.myBids.find((b) => b.round === contest.round);
  const spentBefore = contest.myBids
    .filter((b) => b.round < (view.activeContest?.round ?? 99))
    .reduce((acc, b) => acc + b.amount + Object.values(b.alliedAmounts).reduce((x, y) => x + y, 0) + b.helperAmount, 0);
  const remainingCap = Math.max(0, GAME_CONFIG.maxClaimSpendAether - spentBefore);
  const allyTotal = allyIds.reduce((acc, id) => acc + Math.floor(allyAmounts[id] ?? 0), 0);
  const claimRound = Math.floor(amount) + allyTotal + Math.max(0, Math.floor(helperAmount));
  const claimTotal = spentBefore + claimRound;
  const isWinner = contest.winnerGodId === self.id;
  const isFinder = contest.finderGodId === self.id;
  const winnerName = contest.winnerGodId ? nameFor(view, contest.winnerGodId) : 'Nobody';
  const inRound = active && view.activeContest?.active;
  const roundNow = view.activeContest?.round ?? contest.round;
  const roundMinutes = view.activeContest?.minutesLeftInRound ?? 0;
  const canBidRound = inRound && isGodling && !currentBid;

  const toggleAlly = (id: string) => {
    setAllyIds((prev) => {
      if (prev.includes(id)) {
        setAllyAmounts((amts) => {
          const next = { ...amts };
          delete next[id];
          return next;
        });
        return prev.filter((x) => x !== id);
      }
      if (prev.length >= GAME_CONFIG.maxAlliedGodlingsPerClaim) return prev;
      setAllyAmounts((amts) => ({ ...amts, [id]: amts[id] ?? 5 }));
      return [...prev, id];
    });
  };

  const sealBid = () => {
    if (!canBidRound) return;
    const amt = Math.floor(amount);
    if (amt < GAME_CONFIG.minBidAether) return;
    atlasSound.playChime();
    const alliedAmounts: Record<string, number> = {};
    for (const id of allyIds) {
      const a = Math.floor(allyAmounts[id] ?? 0);
      if (a > 0) alliedAmounts[id] = a;
    }
    onDispatch({
      type: 'PLACE_BID',
      godId: self.id,
      amount: amt,
      alliedGodlingIds: Object.keys(alliedAmounts),
      alliedAmounts,
      helperCreatorId: helperId && helperAmount > 0 ? helperId : undefined,
      helperAmount: helperId && helperAmount > 0 ? Math.floor(helperAmount) : undefined,
    });
    setAllyIds([]);
    setAllyAmounts({});
    setHelperId('');
    setHelperAmount(0);
    setAmount(0);
  };

  const advanceRound = () => {
    if (!inRound) return;
    atlasSound.playClick();
    onDispatch({ type: 'ADVANCE_TIME', minutes: Math.max(1, roundMinutes), active: true });
    setAmount(0);
  };

  return (
    <div className="g-screen g-contest g-scroll">
      <div className="g-contest-wrap">
        {tour?.kind === 'contest' && active && (
          <div className="g-tour contest" role="note">
            <div className="g-tour-head">
              <span className="g-tour-mark" aria-hidden="true">✦</span>
              <strong>{tour.title}</strong>
              <button type="button" className="g-tour-skip" onClick={onDismissTour}>Skip guide</button>
            </div>
            <p>{tour.text}</p>
          </div>
        )}

        <ContestBoard view={view} contest={contest} />

        {contest.active && inRound && (
          <div className="g-contest-grid">
            <section className="g-contest-card" aria-label="Your sealed bid">
              <span className="g-eyebrow">Round {roundNow}</span>
              <h2>{currentBid ? 'Your bid is sealed' : isGodling ? 'Seal your secret bid' : 'Watch the bidding'}</h2>

              {currentBid ? (
                <>
                  <div className="g-sealed">
                    <div><span>Bid</span><strong>{currentBid.amount} Aether</strong></div>
                    {Object.entries(currentBid.alliedAmounts).map(([id, a]) => (
                      <div key={id}><span>Ally · {nameFor(view, id)}</span><strong>+{a} Aether</strong></div>
                    ))}
                    {currentBid.alliedGodlingIds.length > 0 && Object.keys(currentBid.alliedAmounts).length === 0 && (
                      <div><span>Allied Godlings</span><strong>{currentBid.alliedGodlingIds.map((id) => nameFor(view, id)).join(', ')}</strong></div>
                    )}
                    {currentBid.helperCreatorId && currentBid.helperAmount > 0 && (
                      <div><span>Creator helper · {nameFor(view, currentBid.helperCreatorId)}</span><strong>+{currentBid.helperAmount} Aether</strong></div>
                    )}
                    <div className="total"><span>This round</span><strong>{currentBid.amount + Object.values(currentBid.alliedAmounts).reduce((x, y) => x + y, 0) + currentBid.helperAmount} Aether</strong></div>
                  </div>
                  <p className="g-note">
                    Other sealed bids this round: <strong>{contest.otherBidCount}</strong>. Bids reveal together when the round closes.
                  </p>
                  <button type="button" className="g-btn primary" onClick={advanceRound}>
                    {roundNow >= GAME_CONFIG.contestRounds ? 'Reveal final result' : `Reveal Round ${roundNow} now`} <ArrowRight />
                  </button>
                  <p className="g-note">You can also wait for the 10-minute timer; revealing now is the same rule, just faster.</p>
                </>
              ) : isGodling ? (
                <>
                  <label className="g-field">
                    <span>Your bid (Aether)</span>
                    <div className="g-bid-line">
                      <input
                        type="range"
                        min={1}
                        max={Math.max(1, Math.min(self.aether, remainingCap))}
                        value={Math.min(amount, Math.max(1, Math.min(self.aether, remainingCap)))}
                        onChange={(e) => setAmount(Number(e.target.value))}
                        aria-label="Bid amount"
                      />
                      <input
                        type="number"
                        min={1}
                        max={Math.min(self.aether, remainingCap)}
                        value={amount || ''}
                        placeholder="0"
                        onChange={(e) => setAmount(Math.max(0, Math.floor(Number(e.target.value))))}
                        aria-label="Bid amount number"
                      />
                    </div>
                    <small>You have {self.aether} Aether · claim cap {GAME_CONFIG.maxClaimSpendAether} · {remainingCap} left for this claim</small>
                  </label>
                  <div className="g-quick-row">
                    {[5, 10, 20, 30, 50].map((v) => (
                      <button key={v} type="button" className="g-quick" onClick={() => setAmount(v)} disabled={v > self.aether || spentBefore + v > GAME_CONFIG.maxClaimSpendAether}>
                        {v}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="g-quick"
                      disabled={self.aether < 1 || remainingCap < 1}
                      onClick={() => setAmount(Math.max(0, Math.min(self.aether - allyTotal - Math.floor(helperAmount), remainingCap - allyTotal - Math.floor(helperAmount))))}
                    >
                      Max
                    </button>
                  </div>

                  <div className="g-subcard">
                    <strong>Allied Godlings <small>up to {GAME_CONFIG.maxAlliedGodlingsPerClaim} · each backs one claim at a time</small></strong>
                    <div className="g-ally-list">
                      {otherGodlings.map((g) => {
                        const picked = allyIds.includes(g.id);
                        return (
                          <div key={g.id} className={`g-ally-row ${picked ? 'picked' : ''}`}>
                            <button type="button" className="g-ally-pick" aria-pressed={picked} onClick={() => toggleAlly(g.id)}>
                              <img src={portraitFor(view, g.id)} alt="" />
                              <span>{g.name}</span>
                              <em>{picked ? 'Allied' : 'Ask'}</em>
                            </button>
                            {picked && (
                              <input
                                type="number"
                                min={0}
                                max={150}
                                value={allyAmounts[g.id] ?? 0}
                                onChange={(e) => setAllyAmounts((prev) => ({ ...prev, [g.id]: Math.max(0, Math.floor(Number(e.target.value))) }))}
                                aria-label={`Aether from ${g.name}`}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="g-subcard">
                    <strong>Creator helper <small>one Creator · up to {GAME_CONFIG.maxCreatorHelperAether} Aether per claim</small></strong>
                    <div className="g-helper-line">
                      <select value={helperId} onChange={(e) => { setHelperId(e.target.value); if (!e.target.value) setHelperAmount(0); }} aria-label="Creator helper">
                        <option value="">No helper</option>
                        {creators.map((g) => (
                          <option key={g.id} value={g.id}>{g.name}</option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={0}
                        max={GAME_CONFIG.maxCreatorHelperAether}
                        value={helperAmount || ''}
                        placeholder="0"
                        disabled={!helperId}
                        onChange={(e) => setHelperAmount(Math.max(0, Math.min(GAME_CONFIG.maxCreatorHelperAether, Math.floor(Number(e.target.value)))))}
                        aria-label="Helper Aether"
                      />
                    </div>
                    {helperId && <small className="g-note">The helper’s Aether is spent only if they have enough; the bid message names who helped.</small>}
                  </div>

                  <div className="g-claim-summary">
                    <div><span>Round claim</span><strong>{claimRound} Aether</strong></div>
                    <div><span>Claim total after this bid</span><strong>{claimTotal} / {GAME_CONFIG.maxClaimSpendAether}</strong></div>
                  </div>
                  <button type="button" className="g-btn primary" disabled={amount < 1 || claimTotal > GAME_CONFIG.maxClaimSpendAether || amount + allyTotal + Math.floor(helperAmount) > self.aether + allyTotal + Math.floor(helperAmount)} onClick={sealBid}>
                    Seal secret bid <ArrowRight />
                  </button>
                  {spentBefore + claimRound > GAME_CONFIG.maxClaimSpendAether && (
                    <p className="g-choice-why">This claim would pass the {GAME_CONFIG.maxClaimSpendAether} Aether total cap. Lower one of the amounts.</p>
                  )}
                  {amount > self.aether && <p className="g-choice-why">Your bid is larger than your Aether. Lower it to {self.aether} or less.</p>}
                  {self.aether < GAME_CONFIG.minBidAether && <p className="g-note">You have no Aether left for this round. Let it pass; losing bids are partly refunded when the contest closes.</p>}
                  <button type="button" className="g-btn ghost" onClick={advanceRound}>Let this round pass</button>
                </>
              ) : (
                <>
                  <p className="g-lead">Creators cannot own a second Orb or bid in contests. You can watch the public totals, and your Aether stays yours.</p>
                  <p className="g-note">Other sealed bids this round: <strong>{contest.otherBidCount}</strong>. {creators.length > 0 ? 'Godlings may name you as their Creator helper; the bid card will state the amount.' : ''}</p>
                  <button type="button" className="g-btn primary" onClick={advanceRound}>
                    {roundNow >= GAME_CONFIG.contestRounds ? 'Reveal final result' : `Reveal Round ${roundNow} now`}
                  </button>
                </>
              )}
            </section>

            <section className="g-contest-card" aria-label="Round by round totals">
              <span className="g-eyebrow">The open record</span>
              <h2>Round totals</h2>
              {contest.roundResults.length === 0 ? (
                <p className="g-note">No round has closed yet. Sealed bids are counted together when Round {roundNow} ends.</p>
              ) : (
                <RoundResults view={view} contest={contest} />
              )}
              <div className="g-claim-summary">
                <div><span>Your Aether</span><strong>{self.aether} / {GAME_CONFIG.aetherCap}</strong></div>
                <div><span>Bid placed this round</span><strong>{currentBid ? 'Yes' : 'No'}</strong></div>
              </div>
            </section>
          </div>
        )}

        {!contest.active && (
          <div className="g-contest-result g-panel-body">
            <div className="g-result-head">
              <OrbMark size={64} />
              <div>
                <span className="g-eyebrow">{isWinner ? 'Bonded' : 'Contest closed'}</span>
                <h2>{isWinner ? `You bonded with ${orb?.name ?? 'the Orb'}` : `${winnerName} bonded with ${orb?.name ?? 'the Orb'}`}</h2>
              </div>
            </div>
            <p className="g-lead">
              {isWinner
                ? 'The Orb answers your claim. Spark begins to gather inside it, and your people now need a species and a guiding hand.'
                : `You keep ${Math.round(GAME_CONFIG.runnerUpRefundRate * 100)}% of every bid you placed${isFinder ? `, plus the ${contest.finderPayout} Aether finder share from the winner’s payment` : ''}. No dead end: follow your next Orb clue and try the next Orb Hour.`}
            </p>
            {(isFinder || contest.finderPayout > 0) && (
              <div className="g-effect-list">
                <span className="g-chip gain">Finder share: {isFinder ? `+${contest.finderPayout} Aether` : `${contest.finderPayout} Aether paid to the finder`}</span>
                <span className="g-chip cost">{Math.round((1 - GAME_CONFIG.runnerUpRefundRate) * 100)}% of losing bids goes to the winner</span>
              </div>
            )}
            <RoundResults view={view} contest={contest} />
            <div className="g-delta-strip">
              <div><span>Aether now</span><strong>{self.aether}</strong></div>
              <div><span>Orbs held</span><strong>{view.self.isCreator ? '1' : '0'}</strong></div>
              <div><span>Next Orb Hour</span><strong>{view.inOrbHour ? 'Now' : clockLabel(view.minutesUntilOrbHour)}</strong></div>
            </div>
            {isWinner && (isGodling || self.progressionStage === 'species_design') ? (
              <button type="button" className="g-btn primary" onClick={() => onNavigate('species')}>
                Design your species <ArrowRight />
              </button>
            ) : (
              <button type="button" className="g-btn primary" onClick={() => onNavigate('world')}>
                Return to the world <ArrowRight />
              </button>
            )}
            {!isWinner && isGodling && (
              <button type="button" className="g-btn ghost" onClick={() => onNavigate('world')}>
                Follow my next clue
              </button>
            )}
          </div>
        )}

        {contest.active && !isGodling && !inRound && (
          <div className="g-note">Preparing the next round…</div>
        )}
      </div>
    </div>
  );
}
