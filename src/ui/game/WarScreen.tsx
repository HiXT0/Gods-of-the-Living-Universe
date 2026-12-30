import { useEffect, useMemo, useState } from 'react';
import { ASSET_MANIFEST } from '../../assets/manifest';
import { GAME_CONFIG } from '../../rules/config';
import { DOMAIN_META, getAiTemplate } from '../../rules/content';
import type { GameCommand, PlayerView, PublicGodView, WarStake, WarState } from '../../rules/types';
import { atlasSound } from '../sound';
import { ArrowRight } from './glyphs';
import { DOMAIN_COLOR, DOMAIN_GLYPH, WAR_STAKE_INFO, clockLabel } from './layout';
import type { GameScreen } from './Nav';

interface WarScreenProps {
  view: PlayerView;
  presetTargetId: string | null;
  onDispatch: (cmd: GameCommand) => void;
  onNavigate: (screen: GameScreen) => void;
}

const STAKES: WarStake[] = ['orb', 'territory', 'research', 'tribute'];

function portraitForGod(view: PlayerView, godId: string): string {
  if (godId === view.viewerGodId) return ASSET_MANIFEST.celestial.wayfarerPortrait;
  const key = getAiTemplate(godId)?.portrait;
  const table = ASSET_MANIFEST.godPortraits as Record<string, string>;
  return (key && table[key]) || ASSET_MANIFEST.celestial.wayfarerPortrait;
}

function SideRoster({ view, title, leaderId, allies, helperId, helperAmount, color }: { view: PlayerView; title: string; leaderId: string; allies: string[]; helperId?: string | null; helperAmount?: number; color: string }) {
  const nameOf = (id: string) => (id === view.self.id ? view.self.name : view.others.find((o) => o.id === id)?.name ?? id);
  const domainOf = (id: string) => (id === view.self.id ? view.self.domain : view.others.find((o) => o.id === id)?.domain ?? 'water');
  return (
    <div className="g-war-side" style={{ borderColor: `${color}55` }}>
      <span className="g-eyebrow">{title}</span>
      <div className="g-war-leader">
        <img src={portraitForGod(view, leaderId)} alt="" />
        <div>
          <strong>{nameOf(leaderId)}</strong>
          <small style={{ color: DOMAIN_COLOR[domainOf(leaderId)] }}>{DOMAIN_GLYPH[domainOf(leaderId)]} {DOMAIN_META[domainOf(leaderId)].label} · leader</small>
        </div>
      </div>
      {allies.length > 0 && (
        <div className="g-war-allies">
          {allies.map((id) => (
            <span key={id} className="g-ally-chip">
              <img src={portraitForGod(view, id)} alt="" />
              {nameOf(id)}
            </span>
          ))}
        </div>
      )}
      {helperId && helperAmount ? (
        <p className="g-note">Creator helper: <strong>{nameOf(helperId)}</strong> adds +{helperAmount} whenever this side bids.</p>
      ) : (
        <p className="g-note">No Creator helper on this side.</p>
      )}
    </div>
  );
}

function ActiveWarCard({ view, war, presetSide, onDispatch, onClearPresetSide }: { view: PlayerView; war: WarState; presetSide: 'attacker' | 'defender' | null; onDispatch: (cmd: GameCommand) => void; onClearPresetSide: () => void }) {
  const self = view.self;
  const [bid, setBid] = useState(0);
  const [helperSelect, setHelperSelect] = useState('');
  const [helperAmount, setHelperAmount] = useState(10);
  const [offerSide, setOfferSide] = useState<'attacker' | 'defender'>(presetSide ?? 'attacker');
  const [showHelper, setShowHelper] = useState(false);

  const isAtt = war.attackerId === self.id || war.attackerAllies.includes(self.id);
  const isDef = war.defenderId === self.id || war.defenderAllies.includes(self.id);
  const mySide: 'attacker' | 'defender' | null = isAtt ? 'attacker' : isDef ? 'defender' : null;
  const isParticipant = mySide !== null;
  const leaderId = mySide === 'attacker' ? war.attackerId : war.defenderId;
  const isLeader = isParticipant && leaderId === self.id;
  const attPending = war.pendingA ?? 0;
  const defPending = war.pendingD ?? 0;
  const attSpentCommitted = war.attackerSpent + attPending;
  const defSpentCommitted = war.defenderSpent + defPending;
  const myPending = mySide === 'attacker' ? attPending : mySide === 'defender' ? defPending : 0;
  const mySpent = mySide === 'attacker' ? war.attackerSpent : mySide === 'defender' ? war.defenderSpent : 0;
  const myRemaining = Math.max(0, GAME_CONFIG.warMaxSpendPerSide - mySpent - myPending);
  const minutesToRound = war.nextRoundTotalMinutes - view.totalMinutes;
  const noticeActive = view.totalMinutes < war.noticeEndsTotalMinutes;
  const untilNext = Math.max(0, minutesToRound);
  const helperOnWar = war.attackerHelperId || war.defenderHelperId;
  const nameOf = (id: string) => (id === self.id ? self.name : view.others.find((o) => o.id === id)?.name ?? id);

  const creatorHelpers = useMemo(() => {
    const people: PublicGodView[] = [];
    if (self.isCreator && !isParticipant) people.push({ ...view.others[0], id: self.id, name: self.name, isCreator: true, domain: self.domain });
    for (const o of view.others) if (o.isCreator) people.push(o);
    const participants = new Set([war.attackerId, war.defenderId, ...war.attackerAllies, ...war.defenderAllies, war.attackerHelperId, war.defenderHelperId].filter(Boolean) as string[]);
    return people.filter((p) => p && p.isCreator && !participants.has(p.id));
  }, [view.others, view.self, self.isCreator, isParticipant, war]);

  useEffect(() => {
    if (presetSide) {
      setOfferSide(presetSide);
      setShowHelper(true);
      onClearPresetSide();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetSide]);

  const submitBid = () => {
    if (!mySide || bid < 1 || bid > myRemaining || bid > self.aether) return;
    atlasSound.playDrumCue();
    onDispatch({ type: 'PLACE_WAR_BID', godId: self.id, warId: war.id, amount: Math.floor(bid) });
    setBid(0);
  };

  const advance = () => {
    atlasSound.playClick();
    if (untilNext > 0) onDispatch({ type: 'ADVANCE_TIME', minutes: untilNext, active: true });
    else onDispatch({ type: 'RESOLVE_WAR_ROUND', godId: self.id, warId: war.id });
  };

  const assignHelper = () => {
    if (!helperSelect || helperAmount < 1) return;
    atlasSound.playChime();
    onDispatch({ type: 'ASSIGN_WAR_HELPER', godId: self.id, warId: war.id, side: isParticipant ? mySide! : offerSide, helperCreatorId: helperSelect, amount: helperAmount });
    setHelperSelect('');
    setShowHelper(false);
  };

  return (
    <article className={`g-war-card ${war.active ? 'active' : 'ended'}`} aria-label={`War: ${nameOf(war.attackerId)} against ${nameOf(war.defenderId)}`}>
      <header className="g-war-head">
        <div>
          <span className="g-eyebrow">Stake: {WAR_STAKE_INFO[war.stake].title} · declared Day {war.declaredDay}</span>
          <h2>{nameOf(war.attackerId)} <em>vs</em> {nameOf(war.defenderId)}</h2>
        </div>
        <div className="g-war-score">
          <span className={`g-round-chip ${war.attackerWins > war.defenderWins ? 'win' : ''}`}>Attacker {war.attackerWins}</span>
          <span className={`g-round-chip ${war.defenderWins > war.attackerWins ? 'win' : ''}`}>Defender {war.defenderWins}</span>
          {!war.active && <span className="g-badge">Winner: {war.winnerId ? nameOf(war.winnerId) : '—'}</span>}
        </div>
      </header>

      <div className="g-war-sides">
        <SideRoster view={view} title="Attacking side" leaderId={war.attackerId} allies={war.attackerAllies} helperId={war.attackerHelperId} helperAmount={war.attackerHelperAmount} color="#F08A5D" />
        <SideRoster view={view} title="Defending side" leaderId={war.defenderId} allies={war.defenderAllies} helperId={war.defenderHelperId} helperAmount={war.defenderHelperAmount} color="#6FC7D0" />
      </div>

      {war.active && (
        <>
          <div className="g-war-status">
            <div>
              <span className="g-small-label">{noticeActive ? '48-hour notice' : `Round ${war.currentRound} of ${GAME_CONFIG.warRounds}`}</span>
              <strong>
                {untilNext > 0
                  ? `${noticeActive ? 'First round opens' : 'Round closes'} in ${clockLabel(untilNext)}`
                  : `Round ${war.currentRound} is ready to resolve`}
              </strong>
            </div>
            <div className="g-war-caps">
              <span>Attacker spend <strong>{attSpentCommitted}/{GAME_CONFIG.warMaxSpendPerSide}</strong></span>
              <span>Defender spend <strong>{defSpentCommitted}/{GAME_CONFIG.warMaxSpendPerSide}</strong></span>
            </div>
          </div>

          <div className="g-war-effects">
            <span className="g-chip gain">{WAR_STAKE_INFO[war.stake].risk}</span>
            <span className="g-chip cost">A round is won by bid + domain counter (+{GAME_CONFIG.domainCounterWarBonus}) + Creator helper. First to two rounds wins.</span>
            {war.beneficiaryId && <span className="g-chip gain">Named beneficiary: {nameOf(war.beneficiaryId)}</span>}
          </div>

          {isParticipant ? (
            <div className="g-war-bid-box">
              <div className="g-spread">
                <strong>Your side: {mySide === 'attacker' ? 'attacker' : 'defender'}{isLeader ? ' · you are the leader' : ' · ally'}</strong>
                <span className="g-chip">{myRemaining} Aether left under the {GAME_CONFIG.warMaxSpendPerSide} cap</span>
              </div>
              <p className="g-note">
                Sealed bids on your side: <strong>{myPending}</strong> Aether. You hold {self.aether} Aether. {attPending + defPending > 0 ? 'Both sides may have sealed bids; totals reveal when the round resolves.' : 'No sealed bid on your side yet.'}
              </p>
              {minutesToRound <= 0 && myPending === 0 && (
                <p className="g-choice-why">If you seal nothing, the rules use an automatic even-share defence bid from the defender’s remaining Aether to keep the round moving.</p>
              )}
              <div className="g-bid-line">
                <input
                  type="range"
                  min={1}
                  max={Math.max(1, Math.min(self.aether, myRemaining))}
                  value={Math.min(Math.max(1, bid), Math.max(1, Math.min(self.aether, myRemaining)))}
                  onChange={(e) => setBid(Number(e.target.value))}
                  aria-label="War bid amount"
                />
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, Math.min(self.aether, myRemaining))}
                  value={bid || ''}
                  placeholder="0"
                  onChange={(e) => setBid(Math.max(0, Math.floor(Number(e.target.value))))}
                  aria-label="War bid number"
                  disabled={myRemaining <= 0 || self.aether <= 0}
                />
              </div>
              <div className="g-quick-row">
                {[5, 10, 20, 30, 50].map((v) => (
                  <button key={v} type="button" className="g-quick" disabled={v > self.aether || v > myRemaining} onClick={() => setBid(v)}>{v}</button>
                ))}
                <button type="button" className="g-quick" disabled={myRemaining <= 0 || self.aether <= 0} onClick={() => setBid(Math.min(self.aether, myRemaining))}>Max</button>
              </div>
              <button type="button" className="g-btn primary" disabled={bid < 1 || bid > self.aether || bid > myRemaining} onClick={submitBid}>
                Seal war bid <ArrowRight />
              </button>
              {bid > self.aether && <p className="g-choice-why">Your bid is larger than your Aether ({self.aether}).</p>}
              {bid > myRemaining && <p className="g-choice-why">This side can spend at most {GAME_CONFIG.warMaxSpendPerSide} Aether in total.</p>}
            </div>
          ) : (
            <p className="g-note">You are not a participant in this war. {self.isCreator && !helperOnWar ? 'As a Creator you may offer to help one side below.' : 'You can watch rounds resolve from the public record.'}</p>
          )}

          {myRemaining > 0 && self.aether > 0 && !isParticipant && minutesToRound <= 0 && (
            <p className="g-note">The side leaders will resolve this round; it will resolve automatically when time passes.</p>
          )}

          <div className="g-war-actions">
            <button type="button" className="g-btn primary" onClick={advance}>
              {untilNext > 0 ? `Advance to ${noticeActive ? 'first round' : `Round ${war.currentRound}`} (${clockLabel(untilNext)})` : `Resolve Round ${war.currentRound} now`} <ArrowRight />
            </button>
          </div>

          {!helperOnWar && self.isCreator && !isParticipant && (
            <div className="g-subcard">
              <button type="button" className="g-btn ghost small" onClick={() => setShowHelper((v) => !v)} aria-expanded={showHelper}>
                {showHelper ? 'Cancel helper offer' : `Offer Creator help (up to ${GAME_CONFIG.warCreatorHelperMaxAether} Aether)`}
              </button>
              {showHelper && (
                <>
                  <div className="g-form-row">
                    <label className="g-field">
                      <span>Side to help</span>
                      <select value={offerSide} onChange={(e) => setOfferSide(e.target.value as 'attacker' | 'defender')}>
                        <option value="attacker">{nameOf(war.attackerId)} (attacker)</option>
                        <option value="defender">{nameOf(war.defenderId)} (defender)</option>
                      </select>
                    </label>
                    <label className="g-field">
                      <span>Amount (1–{GAME_CONFIG.warCreatorHelperMaxAether})</span>
                      <input type="number" min={1} max={GAME_CONFIG.warCreatorHelperMaxAether} value={helperAmount || ''} onChange={(e) => setHelperAmount(Math.max(0, Math.min(GAME_CONFIG.warCreatorHelperMaxAether, Math.floor(Number(e.target.value)))))} />
                    </label>
                  </div>
                  <button type="button" className="g-btn primary" disabled={helperAmount < 1 || helperAmount > self.aether} onClick={assignHelper}>
                    Give +{helperAmount || 0} per bidding round · −{helperAmount || 0} Aether
                  </button>
                </>
              )}
              <p className="g-note">Your Aether is spent once. The side receives +{helperAmount || 0} whenever it bids. Only one Creator helper is allowed per war.</p>
            </div>
          )}

          {isLeader && !helperOnWar && (
            <div className="g-subcard">
              <button type="button" className="g-btn ghost small" onClick={() => setShowHelper((v) => !v)} aria-expanded={showHelper}>
                {showHelper ? 'Cancel helper invitation' : `Invite a Creator helper (up to ${GAME_CONFIG.warCreatorHelperMaxAether} Aether)`}
              </button>
              {showHelper && (
                <>
                  <div className="g-form-row">
                    <label className="g-field">
                      <span>Creator helper</span>
                      <select value={helperSelect} onChange={(e) => setHelperSelect(e.target.value)}>
                        <option value="">Choose a Creator…</option>
                        {creatorHelpers.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </label>
                    <label className="g-field">
                      <span>Amount (1–{GAME_CONFIG.warCreatorHelperMaxAether})</span>
                      <input type="number" min={1} max={GAME_CONFIG.warCreatorHelperMaxAether} value={helperAmount || ''} onChange={(e) => setHelperAmount(Math.max(0, Math.min(GAME_CONFIG.warCreatorHelperMaxAether, Math.floor(Number(e.target.value)))))} />
                    </label>
                  </div>
                  {creatorHelpers.length === 0 && <p className="g-note">No Creator is free to help this war.</p>}
                  <button
                    type="button"
                    className="g-btn primary"
                    disabled={!helperSelect || helperAmount < 1}
                    onClick={() => {
                      if (!helperSelect || helperAmount < 1 || !mySide) return;
                      atlasSound.playChime();
                      onDispatch({ type: 'ASSIGN_WAR_HELPER', godId: self.id, warId: war.id, side: mySide, helperCreatorId: helperSelect, amount: helperAmount });
                      setHelperSelect('');
                      setShowHelper(false);
                    }}
                  >
                    Assign +{helperAmount || 0} helper on your side
                  </button>
                </>
              )}
              <p className="g-note">The helper’s Aether is deducted once, and this side gains the amount whenever it bids in a round.</p>
            </div>
          )}
        </>
      )}

      {war.rounds.length > 0 && (
        <div className="g-war-rounds">
          <span className="g-small-label">Round record</span>
          {war.rounds.map((r) => {
            const max = Math.max(1, r.attackerEffective, r.defenderEffective);
            return (
              <div key={r.round} className="g-war-round">
                <div className="g-war-round-head">
                  <strong>Round {r.round}</strong>
                  <span>Won by {nameOf(r.winnerId)}</span>
                </div>
                <div className="g-war-bar-row">
                  <span>{nameOf(war.attackerId)}</span>
                  <div className="g-total-track"><i style={{ width: `${Math.max(3, (r.attackerEffective / max) * 100)}%`, background: '#F08A5D' }} /></div>
                  <strong>{r.attackerEffective} <small>(bid {r.attackerBid}{r.attackerEffective > r.attackerBid ? ` +${r.attackerEffective - r.attackerBid}` : ''})</small></strong>
                </div>
                <div className="g-war-bar-row">
                  <span>{nameOf(war.defenderId)}</span>
                  <div className="g-total-track"><i style={{ width: `${Math.max(3, (r.defenderEffective / max) * 100)}%`, background: '#6FC7D0' }} /></div>
                  <strong>{r.defenderEffective} <small>(bid {r.defenderBid}{r.defenderEffective > r.defenderBid ? ` +${r.defenderEffective - r.defenderBid}` : ''})</small></strong>
                </div>
                <p className="g-note">{r.note}</p>
              </div>
            );
          })}
        </div>
      )}

      {!war.active && (
        <p className="g-note">
          Final: {war.winnerId ? `${nameOf(war.winnerId)} won` : 'No winner'} · stake {WAR_STAKE_INFO[war.stake].title}. {WAR_STAKE_INFO[war.stake].risk}
          {war.tributeUntilDay && war.tributeUntilDay >= view.day ? ` Tribute runs until Day ${war.tributeUntilDay}.` : ''}
          {war.territoryUntilDay && war.territoryUntilDay >= view.day ? ` Territory effects run until Day ${war.territoryUntilDay}.` : ''}
          {war.researchUntilDay && war.researchUntilDay >= view.day ? ` Research effects run until Day ${war.researchUntilDay}.` : ''}
        </p>
      )}
    </article>
  );
}

export function WarScreen({ view, presetTargetId, onDispatch, onNavigate }: WarScreenProps) {
  const self = view.self;
  const others = view.others;
  const defaultTarget = presetTargetId && others.some((o) => o.id === presetTargetId) ? presetTargetId : others[0]?.id ?? '';
  const [targetId, setTargetId] = useState(defaultTarget);
  const [stake, setStake] = useState<WarStake>(() => {
    const target = others.find((o) => o.id === defaultTarget);
    return target?.isCreator ? 'orb' : 'territory';
  });
  const [allyIds, setAllyIds] = useState<string[]>([]);
  const [beneficiaryId, setBeneficiaryId] = useState(self.isCreator ? '' : self.id);
  const [helperId, setHelperId] = useState('');
  const [helperAmount, setHelperAmount] = useState(10);
  const [notice, setNotice] = useState<string | null>(null);

  const activeWars = view.wars.filter((w) => w.active);
  const pastWars = view.wars.filter((w) => !w.active);
  const inActiveWar = activeWars.some(
    (w) => w.attackerId === self.id || w.defenderId === self.id || w.attackerAllies.includes(self.id) || w.defenderAllies.includes(self.id),
  );
  const target = others.find((o) => o.id === targetId) ?? null;
  const helperCandidates = others.filter((o) => o.isCreator && o.id !== targetId && !allyIds.includes(o.id) && !activeWars.some((w) => w.attackerHelperId === o.id || w.defenderHelperId === o.id));
  const allyCandidates = others.filter((o) => o.id !== targetId && !activeWars.some((w) => w.attackerId === o.id || w.defenderId === o.id || w.attackerAllies.includes(o.id) || w.defenderAllies.includes(o.id)));
  const godlingAttackers = [self, ...allyIds.map((id) => others.find((o) => o.id === id)).filter(Boolean) as PublicGodView[]].filter((g) => !g.isCreator);
  const stakeNeedsTwo = stake === 'orb' && !self.isCreator && godlingAttackers.length < GAME_CONFIG.warMinimumGodlingAttackers;
  const targetNoOrb = stake === 'orb' && target && !target.isCreator;
  const beneficiaryOptions = [self, ...others].filter((g) => !g.isCreator && (g.id === self.id || allyIds.includes(g.id)));
  const beneficiaryValid = Boolean(beneficiaryId) && beneficiaryOptions.some((g) => g.id === beneficiaryId);
  const declareDisabled =
    !target ||
    inActiveWar ||
    self.aether < GAME_CONFIG.aetherDeclareWarCost ||
    targetNoOrb ||
    stakeNeedsTwo ||
    (stake === 'orb' && !self.isCreator && !beneficiaryValid) ||
    (helperId !== '' && helperAmount < 1);

  useEffect(() => {
    if (stake !== 'orb' || self.isCreator) return;
    if (!beneficiaryId || !beneficiaryOptions.some((g) => g.id === beneficiaryId)) {
      setBeneficiaryId(self.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stake, allyIds]);

  useEffect(() => {
    if (helperId && !helperCandidates.some((c) => c.id === helperId)) setHelperId('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetId, allyIds, activeWars.length]);

  const chooseTarget = (id: string) => {
    setTargetId(id);
    const t = others.find((o) => o.id === id);
    setStake(t?.isCreator ? 'orb' : 'territory');
    setAllyIds([]);
    setBeneficiaryId(self.isCreator ? '' : self.id);
    setHelperId('');
    setNotice(null);
  };

  const toggleAlly = (id: string) => {
    setAllyIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= GAME_CONFIG.warMaxGodsPerSide - 1) return prev;
      return [...prev, id];
    });
  };

  const declare = () => {
    if (!target || declareDisabled) return;
    atlasSound.playDrumCue();
    onDispatch({
      type: 'DECLARE_WAR',
      attackerId: self.id,
      defenderId: target.id,
      stake,
      allyIds,
      beneficiaryId: stake === 'orb' && !self.isCreator ? beneficiaryId : undefined,
      helperCreatorId: helperId || undefined,
      helperAmount: helperId ? helperAmount : 0,
    });
    setNotice(`War declared on ${target.name}. The 48-hour notice has begun; first round opens after it.`);
  };

  return (
    <div className="g-screen g-scroll g-war-screen">
      <div className="g-war-wrap">
        <header className="g-screen-head">
          <div>
            <span className="g-eyebrow">War council · Day {view.day}</span>
            <h1>War & stakes</h1>
            <p className="g-lead">
              Three rounds, one every 12 hours after 48 hours’ notice. Each side spends at most {GAME_CONFIG.warMaxSpendPerSide} Aether, may bring up to three gods per side, and one Creator helper adds up to {GAME_CONFIG.warCreatorHelperMaxAether} Aether whenever that side bids.
            </p>
          </div>
          <button type="button" className="g-btn ghost small" onClick={() => onNavigate('gods')}>
            Gods & pacts
          </button>
        </header>

        {activeWars.length > 0 && (
          <section className="g-war-list" aria-label="Active wars">
            {activeWars.map((war) => (
              <ActiveWarCard key={war.id} view={view} war={war} presetSide={null} onDispatch={onDispatch} onClearPresetSide={() => {}} />
            ))}
          </section>
        )}

        <section className="g-declare-card" aria-label="Declare war">
          <div className="g-spread">
            <div>
              <span className="g-eyebrow">Declare war</span>
              <h2>Choose the stake before the first drum</h2>
            </div>
            <span className={`g-chip ${self.aether >= GAME_CONFIG.aetherDeclareWarCost ? 'cost' : 'cost'}`}>Cost: −{GAME_CONFIG.aetherDeclareWarCost} Aether</span>
          </div>

          {inActiveWar ? (
            <p className="g-note">You are already in an active war. A god can only be in one war at a time; finish it before opening another front.</p>
          ) : (
            <>
              <div className="g-form-row">
                <label className="g-field">
                  <span>Opponent</span>
                  <select value={targetId} onChange={(e) => chooseTarget(e.target.value)}>
                    {others.map((g) => (
                      <option key={g.id} value={g.id}>{g.name} · {DOMAIN_META[g.domain].label} · {g.isCreator ? `${g.peopleName ?? 'Creator'} (holds an Orb)` : 'Godling'}</option>
                    ))}
                  </select>
                </label>
                <label className="g-field">
                  <span>Stake</span>
                  <select value={stake} onChange={(e) => { setStake(e.target.value as WarStake); setNotice(null); }}>
                    {STAKES.map((s) => (
                      <option key={s} value={s} disabled={s === 'orb' && Boolean(target && !target.isCreator)}>
                        {WAR_STAKE_INFO[s].title}{s === 'orb' && target && !target.isCreator ? ' (target holds no Orb)' : ''}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="g-stake-info">
                <strong>{WAR_STAKE_INFO[stake].title}</strong>
                <p>{WAR_STAKE_INFO[stake].risk}</p>
                <small>{WAR_STAKE_INFO[stake].effect}</small>
              </div>

              <div className="g-form-row">
                <div className="g-field">
                  <span>Allies on your side · up to {GAME_CONFIG.warMaxGodsPerSide - 1}</span>
                  <div className="g-ally-pick-grid">
                    {allyCandidates.length === 0 && <small className="g-note">No god is free to ally right now.</small>}
                    {allyCandidates.map((g) => {
                      const picked = allyIds.includes(g.id);
                      return (
                        <button key={g.id} type="button" className={`g-ally-pick small ${picked ? 'picked' : ''}`} aria-pressed={picked} onClick={() => toggleAlly(g.id)}>
                          <img src={portraitForGod(view, g.id)} alt="" />
                          <span>{g.name}</span>
                          <em>{picked ? 'Allied' : g.isCreator ? 'Creator' : 'Godling'}</em>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {stake === 'orb' && !self.isCreator && (
                <label className="g-field">
                  <span>Named beneficiary if the warband wins</span>
                  <select value={beneficiaryId} onChange={(e) => setBeneficiaryId(e.target.value)}>
                    {beneficiaryOptions.map((g) => (
                      <option key={g.id} value={g.id}>{g.name}{g.id === self.id ? ' (you)' : ' (ally)'}</option>
                    ))}
                  </select>
                  <small>The named Godling bonds with the Orb if your side wins. A Godling Orb war needs at least two Godlings on the attacking side.</small>
                </label>
              )}

              <div className="g-subcard">
                <strong>Creator helper <small>optional · one per claim · up to {GAME_CONFIG.warCreatorHelperMaxAether} Aether</small></strong>
                <div className="g-helper-line">
                  <select value={helperId} onChange={(e) => setHelperId(e.target.value)} aria-label="Creator helper for the war">
                    <option value="">No Creator helper</option>
                    {helperCandidates.map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    max={GAME_CONFIG.warCreatorHelperMaxAether}
                    value={helperAmount || ''}
                    placeholder="0"
                    disabled={!helperId}
                    onChange={(e) => setHelperAmount(Math.max(0, Math.min(GAME_CONFIG.warCreatorHelperMaxAether, Math.floor(Number(e.target.value)))))}
                    aria-label="Creator helper amount"
                  />
                </div>
                <p className="g-note">The helper’s Aether is paid once. Your side receives +{helperId ? helperAmount : 0} whenever it bids in a round (even a losing bid can be close). Helpers may not be on either fighting side, and one Creator helps only one claim.</p>
              </div>

              <div className="g-war-preview">
                <div>
                  <span className="g-eyebrow">You risk</span>
                  <p>{GAME_CONFIG.aetherDeclareWarCost} Aether now. If you lose: half your remaining Aether, one ability locked, weakened for {GAME_CONFIG.warDefeatWeakenedDays} days, and the {WAR_STAKE_INFO[stake].title.toLowerCase()} stake.</p>
                </div>
                <div>
                  <span className="g-eyebrow">{target?.name ?? 'Target'} risks</span>
                  <p>Their {WAR_STAKE_INFO[stake].title.toLowerCase()} stake. If weakened, they also lose half their Aether and one ability. Newly bonded Creators cannot be attacked for {GAME_CONFIG.warNewCreatorProtectionDays} days; a god can be attacked once per {GAME_CONFIG.warAttackCooldownDays} days.</p>
                </div>
              </div>

              <div className="g-effect-list">
                {stakeNeedsTwo && <span className="g-chip cost">A Godling Orb war needs at least two Godlings on the attacking side. You have {godlingAttackers.length}; add a Godling ally.</span>}
                {targetNoOrb && <span className="g-chip cost">{target?.name} holds no Orb. Choose territory, research or tribute stake, or attack a Creator.</span>}
                {self.aether < GAME_CONFIG.aetherDeclareWarCost && <span className="g-chip cost">You need {GAME_CONFIG.aetherDeclareWarCost} Aether to declare war. You have {self.aether}.</span>}
                {helperId && helperAmount < 1 && <span className="g-chip cost">A Creator helper gives between 1 and {GAME_CONFIG.warCreatorHelperMaxAether} Aether.</span>}
              </div>

              <button type="button" className="g-btn war big" disabled={declareDisabled} onClick={declare}>
                Declare war on {target?.name ?? '…'} <ArrowRight />
              </button>
              {notice && <p className="g-note">{notice}</p>}
            </>
          )}
        </section>

        {pastWars.length > 0 && (
          <section className="g-war-list" aria-label="Past wars">
            <span className="g-small-label">Past wars</span>
            {pastWars.map((war) => (
              <ActiveWarCard key={war.id} view={view} war={war} presetSide={null} onDispatch={onDispatch} onClearPresetSide={() => {}} />
            ))}
          </section>
        )}
      </div>
    </div>
  );
}

