import { GAME_CONFIG } from './config';
import { ABILITIES, DILEMMA_BY_ID, SITES } from './content';
import { dispatch } from './engine';
import type { GameCommand, GameState, PactClause, PlayerView } from './types';
import { getPlayerView } from './view';

/**
 * Deterministic rule-based AI consuming ONLY `PlayerView`.
 */
export function decideAiCommand(view: PlayerView, seedOffset: number): GameCommand | null {
  const self = view.self;
  const style = self.aiStyle ?? 'cautious';
  if (view.seasonEnded) return null;

  const roll = Math.abs((view.seed + view.day * 37 + view.hour * 13 + seedOffset * 97) % 100);

  // 1. Answer pending pact
  const incomingPact = view.pacts.find((p) => p.status === 'proposed' && p.targetId === self.id);
  if (incomingPact) {
    const accept =
      style === 'loyal'
        ? true
        : style === 'cautious'
          ? incomingPact.clause === 'non_aggression' || incomingPact.clause === 'shared_clues'
          : roll > 55;
    return { type: 'RESPOND_PACT', godId: self.id, pactId: incomingPact.id, accept };
  }

  // 2. Resolve active war round
  const activeWar = view.wars.find((w) => w.active && (w.attackerId === self.id || w.defenderId === self.id));
  const myBid = activeWar?.attackerId === self.id ? activeWar.pendingA : activeWar?.pendingD;
  if (activeWar && !myBid && self.aether >= 3) {
    return { type: 'PLACE_WAR_BID', godId: self.id, warId: activeWar.id, amount: Math.min(40, Math.floor(self.aether / 3)) };
  }

  // 3. Place secret bid during Orb Hour (ONLY Godlings may bid [Plan v7])
  if (
    !self.isCreator &&
    view.activeContest?.active &&
    !view.activeContest.myBids.some((b) => b.round === view.activeContest?.round) &&
    view.day >= self.weakenedUntilDay &&
    view.day >= self.creatorCooldownUntilDay
  ) {
    const reserveFloor = style === 'ambitious' ? 4 : style === 'cautious' ? 20 : 12;
    if (self.aether >= GAME_CONFIG.minBidAether + reserveFloor) {
      const bidRaw =
        style === 'ambitious'
          ? Math.floor(self.aether * 0.4)
          : style === 'cautious'
            ? Math.floor(self.aether * 0.22)
            : Math.floor(self.aether * 0.3);
      const amount = Math.max(GAME_CONFIG.minBidAether, Math.min(50, bidRaw));
      return { type: 'PLACE_BID', godId: self.id, amount };
    }
  }

  // 4. Resolve dilemma
  if (self.activeDilemmaId) {
    const d = DILEMMA_BY_ID[self.activeDilemmaId];
    if (d) {
      const ch = d.choices[roll % d.choices.length];
      if (!ch.effects.aether || self.aether + ch.effects.aether >= 0) {
        return { type: 'RESOLVE_DILEMMA', godId: self.id, dilemmaId: d.id, choiceId: ch.id };
      }
    }
  }

  // 5. Explore unexplored site (10 Aether)
  if (self.aether >= GAME_CONFIG.aetherExploreCost + 20 && roll < 30) {
    const unexplored = SITES.find((s) => !view.sites[s.id]?.exploredBy.includes(self.id));
    if (unexplored) return { type: 'EXPLORE_SITE', godId: self.id, siteId: unexplored.id };
  }

  // 6. Use domain ability (20 Aether)
  const readyAbility = ABILITIES.find(
    (a) =>
      a.domain === self.domain &&
      self.lockedAbilityId !== a.id &&
      (self.abilityCooldowns[a.id] ?? 0) <= view.day &&
      self.aether >= a.cost + 15,
  );
  if (readyAbility && roll >= 30 && roll < 45) {
    return { type: 'USE_ABILITY', godId: self.id, abilityId: readyAbility.id };
  }

  // 7. Propose pact
  if ((style === 'loyal' || style === 'cautious') && roll >= 70 && roll < 82 && view.others.length > 0) {
    const partner = view.others[roll % view.others.length];
    const clause: PactClause = style === 'loyal' ? 'mutual_defense' : 'non_aggression';
    const exists = view.pacts.some(
      (p) =>
        (p.status === 'proposed' || p.status === 'active') &&
        ((p.proposerId === self.id && p.targetId === partner.id) ||
          (p.proposerId === partner.id && p.targetId === self.id)),
    );
    if (!exists) return { type: 'PROPOSE_PACT', proposerId: self.id, targetId: partner.id, clause };
  }

  return null;
}

export function runAiTurn(prevState: GameState): GameState {
  let state = prevState;
  for (let i = 0; i < state.godOrder.length; i += 1) {
    const id = state.godOrder[i];
    if (state.gods[id].isHuman) continue;
    const view = getPlayerView(state, id);
    const cmd = decideAiCommand(view, i + 1);
    if (cmd) {
      const res = dispatch(state, cmd);
      if (res.ok) state = res.state;
    }
  }
  return state;
}

export function runFullSeasonSimulation(seed: number): GameState {
  let state = dispatch(
    {
      version: 3,
      seed,
      rng: { seed, state: seed },
      started: false,
      seasonEnded: false,
      totalMinutes: 0,
      humanGodId: 'player',
      gods: {},
      godOrder: [],
      sites: {},
      orbs: {},
      activeContest: null,
      lastContestResult: null,
      pacts: [],
      wars: [],
      messages: [],
      chronicle: [],
      nextIdCounter: 1,
      tutorialDismissed: true,
      seasonTitles: {},
    },
    { type: 'START_GAME', domain: (['water', 'fire', 'wisdom'] as const)[seed % 3], seed },
  ).state;

  let safety = 0;
  while (!state.seasonEnded && safety < 2000) {
    safety += 1;
    const stepMinutes = state.activeContest?.active ? 10 : 120;
    state = dispatch(state, { type: 'ADVANCE_TIME', minutes: stepMinutes }).state;
    if (state.seasonEnded) break;
    state = runAiTurn(state);
    if (state.gods.player.activeDilemmaId) {
      const d = DILEMMA_BY_ID[state.gods.player.activeDilemmaId];
      if (d) {
        const res = dispatch(state, {
          type: 'RESOLVE_DILEMMA',
          godId: 'player',
          dilemmaId: d.id,
          choiceId: d.choices[safety % d.choices.length].id,
        });
        if (res.ok) state = res.state;
      }
    }
  }
  return state;
}
