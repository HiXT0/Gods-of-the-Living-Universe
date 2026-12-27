import { GAME_CONFIG } from './config';
import { ABILITIES, DILEMMA_BY_ID, SITES } from './content';
import { dispatch } from './engine';
import type { GameCommand, GameState, PactClause, PlayerView } from './types';
import { getPlayerView } from './view';

/**
 * Deterministic rule-based AI for the 7 computer gods.
 *
 * Security invariant: Every decision is computed ONLY from `PlayerView`
 * (never from raw `GameState`), guaranteeing AI gods cannot peek at
 * secret bids, hidden Orb locations, or private messages.
 */
export function decideAiCommand(view: PlayerView, seedOffset: number): GameCommand | null {
  const self = view.self;
  const style = self.aiStyle ?? 'cautious';
  if (view.seasonEnded) return null;

  // Deterministic pseudo-choice from day + hour + seed + offset
  const roll = Math.abs((view.seed + view.day * 37 + view.hour * 13 + seedOffset * 97) % 100);

  // 1. Answer any pending incoming pact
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
  if (activeWar) {
    return { type: 'RESOLVE_WAR_ROUND', godId: self.id, warId: activeWar.id };
  }

  // 3. Place secret bid during active Orb Hour contest
  if (view.activeContest?.active && !view.activeContest.myBids.some((b) => b.round === view.activeContest?.round)) {
    const reserveFloor = style === 'ambitious' ? 6 : style === 'cautious' ? 24 : 16;
    if (self.aether >= GAME_CONFIG.minBidAether + reserveFloor && view.day >= self.creatorCooldownUntilDay) {
      const bidRaw =
        style === 'ambitious'
          ? Math.floor(self.aether * 0.45)
          : style === 'cautious'
            ? Math.floor(self.aether * 0.25)
            : Math.floor(self.aether * 0.35);
      const amount = Math.max(GAME_CONFIG.minBidAether, Math.min(GAME_CONFIG.maxBidPerRound, bidRaw));
      return { type: 'PLACE_BID', godId: self.id, amount };
    }
  }

  // 4. Resolve dilemma
  if (self.activeDilemmaId) {
    const d = DILEMMA_BY_ID[self.activeDilemmaId];
    if (d) {
      const choiceIdx = style === 'ambitious' ? 0 : Math.min(d.choices.length - 1, roll % d.choices.length);
      const ch = d.choices[choiceIdx];
      if (!ch.effects.aether || self.aether + ch.effects.aether >= 0) {
        return { type: 'RESOLVE_DILEMMA', godId: self.id, dilemmaId: d.id, choiceId: ch.id };
      }
    }
  }

  // 5. Explore unexplored site occasionally
  if (self.aether >= GAME_CONFIG.aetherExploreCost + 22 && roll < 32) {
    const unexplored = SITES.find((s) => !view.sites[s.id]?.exploredBy.includes(self.id));
    if (unexplored) {
      return { type: 'EXPLORE_SITE', godId: self.id, siteId: unexplored.id };
    }
  }

  // 6. Use a domain ability when ready
  const readyAbility = ABILITIES.find(
    (a) =>
      a.domain === self.domain &&
      (self.abilityCooldowns[a.id] ?? 0) <= view.day &&
      self.aether >= a.cost + 18,
  );
  if (readyAbility && roll >= 32 && roll < 50) {
    const target = view.others[roll % view.others.length];
    return { type: 'USE_ABILITY', godId: self.id, abilityId: readyAbility.id, targetGodId: target?.id };
  }

  // 7. Propose a pact (cautious / loyal favor pacts)
  if ((style === 'loyal' || style === 'cautious') && roll >= 70 && roll < 82 && view.others.length > 0) {
    const partner = view.others[roll % view.others.length];
    const clause: PactClause = style === 'loyal' ? 'mutual_defense' : 'non_aggression';
    const exists = view.pacts.some(
      (p) =>
        (p.status === 'proposed' || p.status === 'active') &&
        ((p.proposerId === self.id && p.targetId === partner.id) ||
          (p.proposerId === partner.id && p.targetId === self.id)),
    );
    if (!exists) {
      return { type: 'PROPOSE_PACT', proposerId: self.id, targetId: partner.id, clause };
    }
  }

  // 8. Ambitious gods occasionally declare war after protection period
  if (
    style === 'ambitious' &&
    view.day > GAME_CONFIG.warNewGodProtectionDays &&
    self.warCooldownUntilDay <= view.day &&
    self.aether >= GAME_CONFIG.warMinAetherToDeclare + 16 &&
    roll >= 88
  ) {
    const target = view.others.find((o) => o.protectedLeaveUntilDay === null || view.day > o.protectedLeaveUntilDay);
    if (target) {
      return { type: 'DECLARE_WAR', attackerId: self.id, defenderId: target.id };
    }
  }

  return null;
}

/** Runs one turn of decisions across all 7 computer gods using strictly filtered views. */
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

/** Utility for automated full-season simulation (100-season test & fast-forward). */
export function runFullSeasonSimulation(seed: number): GameState {
  let state = dispatch(
    {
      version: 1,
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
    { type: 'START_GAME', name: 'Sim Tester', domain: (['water', 'fire', 'wisdom'] as const)[seed % 3], seed },
  ).state;

  // Step through 42 days efficiently: 10-min steps during active Orb Hour, 6-hour steps otherwise.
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
