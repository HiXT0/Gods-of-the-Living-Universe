import { GAME_CONFIG } from './config';
import {
  ABILITY_BY_ID,
  AI_GOD_TEMPLATES,
  DILEMMAS,
  DILEMMA_BY_ID,
  SITES,
  SITE_BY_ID,
  TRAIT_BY_ID,
} from './content';
import { createRng, nextInt, nextRandom, pickOne } from './rng';
import type {
  ChronicleEntry,
  CommandResult,
  DomainId,
  GameCommand,
  GameEvent,
  GameState,
  GodState,
  Mood,
  OrbContestState,
  OrbState,
  PactState,
  RulesContext,
  SiteState,
  WarState,
} from './types';
import { getClockParts, getTrustBand } from './view';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function getAetherCap(god: GodState): number {
  return god.isCreator ? GAME_CONFIG.aetherCreatorCap : GAME_CONFIG.aetherCap;
}

function allocId(state: GameState, prefix: string): string {
  const id = `${prefix}_${state.nextIdCounter}`;
  state.nextIdCounter += 1;
  return id;
}

function addChronicle(
  state: GameState,
  category: ChronicleEntry['category'],
  text: string,
  options?: { reason?: string; visibility?: 'public' | 'private'; visibleToGodIds?: string[] },
): void {
  const clock = getClockParts(state.totalMinutes);
  state.chronicle.unshift({
    id: allocId(state, 'chr'),
    day: clock.day,
    hour: clock.hour,
    minute: clock.minute,
    category,
    text,
    reason: options?.reason,
    visibility: options?.visibility ?? 'public',
    visibleToGodIds: options?.visibleToGodIds,
  });
  if (state.chronicle.length > 260) {
    state.chronicle.length = 260;
  }
}

function makeDefaultSpecies(domain: DomainId, name: string) {
  if (domain === 'water') {
    return {
      name: `${name} Kin`,
      habitat: 'wetland' as const,
      bodyPlan: 'amphibious' as const,
      traitIds: ['t_gills', 't_delta_plow', 't_choral'],
      pendingChange: null,
      inheritedFromGodId: null,
    };
  }
  if (domain === 'fire') {
    return {
      name: `${name} Kin`,
      habitat: 'desert' as const,
      bodyPlan: 'biped' as const,
      traitIds: ['t_deep_roots', 't_sun_weave', 't_craft_hands'],
      pendingChange: null,
      inheritedFromGodId: null,
    };
  }
  return {
    name: `${name} Kin`,
    habitat: 'highland' as const,
    bodyPlan: 'biped' as const,
    traitIds: ['t_ink_lore', 't_star_chart', 't_calm_blood'],
    pendingChange: null,
    inheritedFromGodId: null,
  };
}

function makeGod(params: {
  id: string;
  name: string;
  domain: DomainId;
  isHuman: boolean;
  aiStyle: GodState['aiStyle'];
  peopleName: string;
  homeSiteId: string;
  proxyName: string;
  heirName: string;
  firstDilemmaId: string | null;
}): GodState {
  return {
    id: params.id,
    name: params.name,
    domain: params.domain,
    isHuman: params.isHuman,
    aiStyle: params.aiStyle,
    aether: GAME_CONFIG.aetherStart,
    aetherTransferredToday: 0,
    spark: 0,
    isCreator: false,
    creatorCooldownUntilDay: 0,
    weakenedUntilDay: 0,
    warCooldownUntilDay: 0,
    protectedLeaveUntilDay: null,
    hoursSinceLastAction: 0,
    homeSiteId: params.homeSiteId,
    people: {
      name: params.peopleName,
      population: GAME_CONFIG.peopleStartPopulation,
      food: GAME_CONFIG.peopleStartFood,
      knowledge: GAME_CONFIG.peopleStartKnowledge,
      cooperation: GAME_CONFIG.peopleStartCooperation,
      progress: 0,
      trust: GAME_CONFIG.peopleTrustStart,
      mood: 'wary',
      lastReactionReason: 'The riverbed sits dry and your people watch the sky for a first sign.',
      ageDirection: 'harvest',
      proxy: {
        name: params.proxyName,
        heirName: params.heirName,
        ageDays: 0,
        alive: true,
        rejected: false,
        rejectionReason: null,
      },
      absencePopLost: 0,
    },
    species: makeDefaultSpecies(params.domain, params.peopleName),
    activeDilemmaId: params.firstDilemmaId,
    dilemmasResolved: [],
    abilityCooldowns: {},
    wards: [],
    titles: [],
    warsWon: 0,
    orbsHeldCount: 0,
    pactsKept: 0,
    pactsBroken: 0,
    abilitiesUsed: 0,
    discoveredClues: [],
  };
}

export function createInitialState(options?: {
  seed?: number;
  humanName?: string;
  humanDomain?: DomainId;
  started?: boolean;
}): GameState {
  const seed = options?.seed ?? 104729;
  let rng = createRng(seed);
  const humanDomain: DomainId = options?.humanDomain ?? 'water';
  const humanName = (options?.humanName ?? 'You').trim() || 'Nameless Deity';

  const sites: Record<string, SiteState> = {};
  for (const s of SITES) {
    sites[s.id] = {
      id: s.id,
      exploredBy: s.id === 'reed_village' ? ['player'] : [],
      riverRefilled: false,
      emptyHutIndex: s.isHutVillage ? 2 : null, // hut index 2 has the empty-hut marker cleanly on that hut
      lastVisitedDay: s.id === 'reed_village' ? 1 : null,
    };
  }

  const humanGod = makeGod({
    id: 'player',
    name: humanName,
    domain: humanDomain,
    isHuman: true,
    aiStyle: null,
    peopleName: 'Reed Folk',
    homeSiteId: 'reed_village',
    proxyName: 'High Scholar Tala',
    heirName: 'Apprentice Sen',
    firstDilemmaId: DILEMMAS[0].id,
  });

  const gods: Record<string, GodState> = { player: humanGod };
  const godOrder: string[] = ['player'];

  for (const tpl of AI_GOD_TEMPLATES) {
    gods[tpl.id] = makeGod({
      id: tpl.id,
      name: tpl.name,
      domain: tpl.domain,
      isHuman: false,
      aiStyle: tpl.aiStyle,
      peopleName: tpl.peopleName,
      homeSiteId: tpl.homeSiteId,
      proxyName: tpl.proxyName,
      heirName: tpl.heirName,
      firstDilemmaId: DILEMMAS[0].id,
    });
    godOrder.push(tpl.id);
    if (sites[tpl.homeSiteId]) {
      sites[tpl.homeSiteId].exploredBy.push(tpl.id);
    }
  }

  // Place 4 Orbs deterministically across non-village sites
  const candidateSites = SITES.filter((s) => s.id !== 'reed_village').map((s) => s.id);
  const chosenOrbSites: string[] = [];
  for (let i = 0; i < GAME_CONFIG.totalOrbs; i += 1) {
    const avail = candidateSites.filter((id) => !chosenOrbSites.includes(id));
    const pick = pickOne(rng, avail);
    rng = pick.rng;
    chosenOrbSites.push(pick.value);
  }

  const orbNames = ['Orb of Tides', 'Orb of Cinders', 'Orb of Parallax', 'Orb of the Quiet Moon'];
  const clueDays = [1, 2, 3, GAME_CONFIG.lateOrbDay];
  const orbs: Record<string, OrbState> = {};

  for (let i = 0; i < GAME_CONFIG.totalOrbs; i += 1) {
    const orbId = `orb_${i + 1}`;
    const cluePool = candidateSites.filter((id) => id !== chosenOrbSites[i]);
    const cluePick = pickOne(rng, cluePool);
    rng = cluePick.rng;
    orbs[orbId] = {
      id: orbId,
      name: orbNames[i],
      status: 'hidden',
      siteId: chosenOrbSites[i],
      clueSiteIds: [cluePick.value],
      clueDay: clueDays[i],
      clueRevealed: false,
      finderGodId: null,
      holderGodId: null,
      pastHolders: [],
    };
  }

  const state: GameState = {
    version: 1,
    seed,
    rng,
    started: options?.started ?? false,
    seasonEnded: false,
    totalMinutes: 0,
    humanGodId: 'player',
    gods,
    godOrder,
    sites,
    orbs,
    activeContest: null,
    lastContestResult: null,
    pacts: [],
    wars: [],
    messages: [],
    chronicle: [],
    nextIdCounter: 1,
    tutorialDismissed: false,
    seasonTitles: {},
  };

  addChronicle(
    state,
    'world',
    `Season opened with seed ${seed}. Eight gods awaken beneath one planet and its pale moon.`,
  );

  return state;
}

function getMoodFromStats(people: GodState['people']): Mood {
  const trust = people.trust;
  if (people.food < 25) return 'grieving';
  if (trust < GAME_CONFIG.trustHostileBelow) return 'angry';
  if (trust >= GAME_CONFIG.trustDevotedAtOrAbove && people.food >= 55) return 'hopeful';
  return 'wary';
}

function pickNextDilemma(state: GameState, god: GodState): void {
  const unused = DILEMMAS.filter((d) => !god.dilemmasResolved.includes(d.id));
  if (unused.length === 0) {
    god.activeDilemmaId = null;
    return;
  }
  const pick = pickOne(state.rng, unused);
  state.rng = pick.rng;
  god.activeDilemmaId = pick.value.id;
}

function bondOrbToGod(state: GameState, orb: OrbState, god: GodState, reason: string, events: GameEvent[]): void {
  const clock = getClockParts(state.totalMinutes);
  const previousHolderId = orb.holderGodId;
  if (previousHolderId && state.gods[previousHolderId]) {
    const prevGod = state.gods[previousHolderId];
    prevGod.orbsHeldCount = Math.max(0, prevGod.orbsHeldCount - 1);
    prevGod.isCreator = Object.values(state.orbs).some(
      (o) => o.id !== orb.id && o.holderGodId === prevGod.id,
    );
    const openRecord = orb.pastHolders.find((h) => h.toDay === null);
    if (openRecord) {
      openRecord.toDay = clock.day;
      openRecord.reason = reason;
    }
    // Species inheritance from previous holder if not already inherited
    if (god.species.inheritedFromGodId !== prevGod.id && prevGod.isCreator === false) {
      god.species = {
        ...god.species,
        habitat: prevGod.species.habitat,
        bodyPlan: prevGod.species.bodyPlan,
        traitIds: [...prevGod.species.traitIds],
        inheritedFromGodId: prevGod.id,
      };
      addChronicle(
        state,
        'creator',
        `${god.name} inherited the ${prevGod.species.name} lineage with ${orb.name}.`,
        { reason: 'Orb passed from a former Creator.' },
      );
    }
  }

  orb.status = 'bonded';
  orb.holderGodId = god.id;
  orb.pastHolders.push({
    godId: god.id,
    godName: god.name,
    fromDay: clock.day,
    toDay: null,
    reason,
  });

  god.isCreator = true;
  god.orbsHeldCount += 1;
  god.spark = clamp(god.spark + GAME_CONFIG.sparkStart, 0, GAME_CONFIG.sparkMax);
  events.push({
    type: 'ORB_BONDED',
    godId: god.id,
    message: `${god.name} bonded with ${orb.name} and became a Creator!`,
    reason,
  });
  addChronicle(state, 'orb', `${god.name} bonded with ${orb.name}.`, { reason });
}

function startContestForOrb(state: GameState, orbId: string, events: GameEvent[]): OrbContestState | null {
  if (state.activeContest?.active) return state.activeContest;
  const orb = state.orbs[orbId];
  if (!orb || orb.status === 'bonded') return null;
  const clock = getClockParts(state.totalMinutes);
  orb.status = 'contested';
  const contest: OrbContestState = {
    id: allocId(state, 'cnt'),
    orbId: orb.id,
    day: clock.day,
    round: 1,
    minutesLeftInRound: GAME_CONFIG.contestRoundMinutes,
    active: true,
    bids: [],
    roundResults: [],
    winnerGodId: null,
    finderGodId: orb.finderGodId,
  };
  state.activeContest = contest;
  events.push({
    type: 'CONTEST_STARTED',
    message: `Orb Hour began! ${orb.name} is now contested (Round 1 of ${GAME_CONFIG.contestRounds}).`,
  });
  addChronicle(state, 'contest', `Orb Hour opened for ${orb.name} (Day ${clock.day}).`);
  return contest;
}

function resolveContestRound(state: GameState, events: GameEvent[]): void {
  const contest = state.activeContest;
  if (!contest || !contest.active) return;

  const orb = state.orbs[contest.orbId];
  const roundBids = contest.bids.filter((b) => b.round === contest.round);
  const refunds: Record<string, number> = {};

  if (roundBids.length === 0) {
    contest.roundResults.push({
      round: contest.round,
      winnerGodId: null,
      winningEffectiveBid: 0,
      refunds: {},
      note: 'No bids placed this round.',
    });
  } else {
    const scored = roundBids.map((b) => {
      const finderBonus = orb.finderGodId === b.godId ? GAME_CONFIG.finderBonusAether : 0;
      const effective = b.amount + b.helperAmount + finderBonus;
      return { bid: b, effective, isFinder: orb.finderGodId === b.godId };
    });
    scored.sort((a, b) => {
      if (b.effective !== a.effective) return b.effective - a.effective;
      if (GAME_CONFIG.finderTieBreaker && a.isFinder !== b.isFinder) return a.isFinder ? -1 : 1;
      return a.bid.godId.localeCompare(b.bid.godId);
    });

    const winner = scored[0];
    const tie =
      scored.length > 1 &&
      scored[1].effective === winner.effective &&
      !(GAME_CONFIG.finderTieBreaker && winner.isFinder);

    // Process refunds for non-winners
    for (const entry of scored) {
      const god = state.gods[entry.bid.godId];
      if (!god) continue;
      if (entry.bid.godId !== winner.bid.godId) {
        const refund = Math.floor(entry.bid.amount * GAME_CONFIG.runnerUpRefundRate);
        if (refund > 0) {
          god.aether = clamp(god.aether + refund, 0, getAetherCap(god));
          refunds[god.id] = (refunds[god.id] ?? 0) + refund;
        }
      }
    }

    contest.roundResults.push({
      round: contest.round,
      winnerGodId: winner.bid.godId,
      winningEffectiveBid: winner.effective,
      refunds,
      note: tie
        ? `${state.gods[winner.bid.godId].name} edged a tie at ${winner.effective} effective Aether (deterministic order).`
        : `${state.gods[winner.bid.godId].name} led Round ${contest.round} with ${winner.effective} effective Aether.`,
    });
  }

  if (contest.round >= GAME_CONFIG.contestRounds) {
    // Finish contest: count round wins, tiebreak by total effective bid then finder
    const winsByGod: Record<string, number> = {};
    const totalByGod: Record<string, number> = {};
    for (const r of contest.roundResults) {
      if (r.winnerGodId) {
        winsByGod[r.winnerGodId] = (winsByGod[r.winnerGodId] ?? 0) + 1;
        totalByGod[r.winnerGodId] = (totalByGod[r.winnerGodId] ?? 0) + r.winningEffectiveBid;
      }
    }
    const candidates = Object.keys(winsByGod);
    if (candidates.length === 0) {
      orb.status = 'hidden';
      contest.active = false;
      state.lastContestResult = contest;
      state.activeContest = null;
      addChronicle(state, 'contest', `${orb.name} drew no bids and slipped back into hiding.`);
      return;
    }

    candidates.sort((a, b) => {
      if (winsByGod[b] !== winsByGod[a]) return winsByGod[b] - winsByGod[a];
      if ((totalByGod[b] ?? 0) !== (totalByGod[a] ?? 0)) return (totalByGod[b] ?? 0) - (totalByGod[a] ?? 0);
      if (orb.finderGodId === a) return -1;
      if (orb.finderGodId === b) return 1;
      return a.localeCompare(b);
    });

    const winnerId = candidates[0];
    const winnerGod = state.gods[winnerId];
    contest.winnerGodId = winnerId;
    contest.active = false;
    state.lastContestResult = contest;
    state.activeContest = null;
    bondOrbToGod(
      state,
      orb,
      winnerGod,
      `Won Orb Hour contest (${winsByGod[winnerId]}/${GAME_CONFIG.contestRounds} rounds).`,
      events,
    );
  } else {
    contest.round += 1;
    contest.minutesLeftInRound = GAME_CONFIG.contestRoundMinutes;
    events.push({
      type: 'CONTEST_ROUND_ADVANCED',
      message: `${orb.name} contest advanced to Round ${contest.round} of ${GAME_CONFIG.contestRounds}.`,
    });
  }
}

function finalizeSeason(state: GameState, events: GameEvent[]): void {
  if (state.seasonEnded) return;
  state.seasonEnded = true;
  const gods = state.godOrder.map((id) => state.gods[id]);

  const byOrb = [...gods].sort((a, b) => {
    const aHeld = Object.values(state.orbs).filter((o) => o.holderGodId === a.id).length;
    const bHeld = Object.values(state.orbs).filter((o) => o.holderGodId === b.id).length;
    if (bHeld !== aHeld) return bHeld - aHeld;
    return b.orbsHeldCount - a.orbsHeldCount;
  })[0];

  const byFolk = [...gods].sort(
    (a, b) => b.people.population + b.people.trust * 2 - (a.people.population + a.people.trust * 2),
  )[0];

  const byAccord = [...gods].sort(
    (a, b) => b.pactsKept - b.pactsBroken - (a.pactsKept - a.pactsBroken),
  )[0];

  const byWar = [...gods].sort((a, b) => b.warsWon - a.warsWon)[0];

  const byArchivist = [...gods].sort(
    (a, b) => b.people.knowledge + b.people.progress - (a.people.knowledge + a.people.progress),
  )[0];

  const byAether = [...gods].sort((a, b) => b.aether - a.aether)[0];

  state.seasonTitles = {
    orb_sovereign: {
      godId: byOrb.id,
      godName: byOrb.name,
      reason: `${byOrb.orbsHeldCount} total Orb bond(s).`,
    },
    shepherd_of_folk: {
      godId: byFolk.id,
      godName: byFolk.name,
      reason: `Population ${byFolk.people.population}, Trust ${byFolk.people.trust}.`,
    },
    keeper_of_accord: {
      godId: byAccord.id,
      godName: byAccord.name,
      reason: `${byAccord.pactsKept} kept, ${byAccord.pactsBroken} broken.`,
    },
    conqueror: {
      godId: byWar.id,
      godName: byWar.name,
      reason: `${byWar.warsWon} war(s) won.`,
    },
    archivist: {
      godId: byArchivist.id,
      godName: byArchivist.name,
      reason: `Knowledge ${byArchivist.people.knowledge}, Progress ${byArchivist.people.progress}.`,
    },
    aether_steward: {
      godId: byAether.id,
      godName: byAether.name,
      reason: `${byAether.aether} Aether remaining.`,
    },
  };

  for (const [titleKey, award] of Object.entries(state.seasonTitles)) {
    const g = state.gods[award.godId];
    if (g && !g.titles.includes(titleKey)) {
      g.titles.push(titleKey);
    }
  }

  events.push({ type: 'SEASON_ENDED', message: 'The six-week season has ended. Titles have been inscribed.' });
  addChronicle(state, 'season', 'Season ended after 42 days. Final titles awarded in the Chronicle.');
}

function tickHour(state: GameState, events: GameEvent[]): void {
  const clock = getClockParts(state.totalMinutes);
  for (const godId of state.godOrder) {
    const god = state.gods[godId];
    const p = god.people;
    const band = getTrustBand(p.trust);
    const weakened = clock.day < god.weakenedUntilDay;
    const protectedLeave = god.protectedLeaveUntilDay !== null && clock.day <= god.protectedLeaveUntilDay;

    // Track absence
    if (!protectedLeave) {
      god.hoursSinceLastAction += 1;
    }

    // Aether income
    let income: number = GAME_CONFIG.aetherBaseIncomePerHour;
    if (band !== 'Hostile') {
      income += GAME_CONFIG.aetherBeliefIncomePerHour;
      if (band === 'Devoted') income += GAME_CONFIG.aetherDevotedBonusPerHour;
    }
    if (weakened) {
      income = Math.max(GAME_CONFIG.remnantFaithAetherPerHour, Math.floor(income * GAME_CONFIG.warWeakenedIncomeMultiplier));
    }
    god.aether = clamp(god.aether + income, 0, getAetherCap(god));

    // Gentle drift from Age direction (Hostile people ignore Age direction!)
    if (band !== 'Hostile') {
      if (p.ageDirection === 'harvest') {
        p.food = clamp(p.food + 1, GAME_CONFIG.peopleStatMin, GAME_CONFIG.peopleStatMax);
      } else if (p.ageDirection === 'study') {
        p.knowledge = clamp(p.knowledge + 1, GAME_CONFIG.peopleStatMin, GAME_CONFIG.peopleStatMax);
      } else {
        p.cooperation = clamp(p.cooperation + 1, GAME_CONFIG.peopleStatMin, GAME_CONFIG.peopleStatMax);
      }
    }

    // Progress depends on the lowest of food, knowledge, cooperation
    const lowest = Math.min(p.food, p.knowledge, p.cooperation);
    const progressGain = Math.floor(lowest / GAME_CONFIG.peopleProgressDivisor);
    p.progress += progressGain;

    // Population rules
    if (p.food > GAME_CONFIG.peopleFoodGrowThreshold) {
      p.population = clamp(p.population + GAME_CONFIG.peopleGrowthPerHour, GAME_CONFIG.peoplePopMin, GAME_CONFIG.peoplePopMax);
    } else if (p.food < GAME_CONFIG.peopleFoodFallThreshold) {
      p.population = clamp(p.population - GAME_CONFIG.peopleFallPerHour, GAME_CONFIG.peoplePopMin, GAME_CONFIG.peoplePopMax);
    }

    // Absence penalties (with population loss cap and Orb return to hiding)
    if (!protectedLeave && god.hoursSinceLastAction >= GAME_CONFIG.absenceStartHours && god.isHuman) {
      const capLoss = Math.floor(GAME_CONFIG.peopleStartPopulation * GAME_CONFIG.absenceMaxPopLossFraction);
      if (p.absencePopLost < capLoss && p.population > GAME_CONFIG.peoplePopMin) {
        p.population = Math.max(GAME_CONFIG.peoplePopMin, p.population - 1);
        p.absencePopLost += 1;
      }
      if (god.hoursSinceLastAction >= GAME_CONFIG.absenceOrbReleaseHours) {
        for (const orb of Object.values(state.orbs)) {
          if (orb.holderGodId === god.id) {
            orb.status = 'hidden';
            orb.holderGodId = null;
            god.orbsHeldCount = Math.max(0, god.orbsHeldCount - 1);
            const open = orb.pastHolders.find((h) => h.toDay === null);
            if (open) {
              open.toDay = clock.day;
              open.reason = 'Returned to hiding after prolonged absence.';
            }
            god.isCreator = Object.values(state.orbs).some((o) => o.holderGodId === god.id);
            addChronicle(state, 'orb', `${orb.name} slipped back into hiding due to ${god.name}'s absence.`);
            events.push({ type: 'ORB_RELEASED_ABSENCE', godId: god.id, message: `${orb.name} returned to hiding.` });
          }
        }
      }
    }

    p.mood = getMoodFromStats(p);
  }
}

function tickDay(state: GameState, events: GameEvent[]): void {
  const clock = getClockParts(state.totalMinutes);

  // Reveal scheduled Orb clues
  for (const orb of Object.values(state.orbs)) {
    if (!orb.clueRevealed && clock.day >= orb.clueDay) {
      orb.clueRevealed = true;
      addChronicle(state, 'orb', `New star-chart clue surfaced for ${orb.name} (Day ${clock.day}).`);
      events.push({ type: 'ORB_CLUE_REVEALED', message: `A clue for ${orb.name} appeared on the Atlas.` });
    }
  }

  // Expire pacts
  for (const pact of state.pacts) {
    if (pact.status === 'active' && clock.day >= pact.expiresDay) {
      pact.status = 'expired';
      state.gods[pact.proposerId].pactsKept += 1;
      state.gods[pact.targetId].pactsKept += 1;
      addChronicle(state, 'pact', `Pact (${pact.clause}) between ${state.gods[pact.proposerId].name} and ${state.gods[pact.targetId].name} expired honored.`);
    }
  }

  // Daily god updates: reset transfer counters, Spark income, proxy trust/lifecycle, pending species change
  for (const godId of state.godOrder) {
    const god = state.gods[godId];
    god.aetherTransferredToday = 0;
    if (god.isCreator) {
      god.spark = clamp(god.spark + GAME_CONFIG.sparkIncomePerDay, 0, GAME_CONFIG.sparkMax);
    }

    // Complete pending species change after 1 Age
    if (god.species.pendingChange && clock.day >= god.species.pendingChange.completesDay) {
      const pc = god.species.pendingChange;
      god.species.habitat = pc.targetHabitat;
      god.species.bodyPlan = pc.targetBodyPlan;
      god.species.traitIds = [...pc.targetTraits];
      god.species.pendingChange = null;
      addChronicle(state, 'creator', `${god.species.name} completed its evolutionary shift.`);
    }

    // Proxy lifecycle (+1 trust/day, can be rejected or pass to heir)
    const proxy = god.people.proxy;
    if (proxy.alive && !proxy.rejected) {
      proxy.ageDays += 1;
      if (god.people.trust < GAME_CONFIG.proxyRejectionTrustThreshold) {
        proxy.rejected = true;
        proxy.rejectionReason = 'Trust fell below 25 (Hostile), so the village rejected the proxy.';
        god.people.lastReactionReason = proxy.rejectionReason;
        addChronicle(state, 'people', `${proxy.name} was rejected by ${god.people.name}.`, {
          reason: proxy.rejectionReason,
        });
      } else {
        god.people.trust = clamp(god.people.trust + GAME_CONFIG.proxyTrustPerDay, 0, 100);
        if (proxy.ageDays >= GAME_CONFIG.proxyMaxLifespanDays) {
          const oldName = proxy.name;
          proxy.name = proxy.heirName;
          proxy.heirName = `Young ${oldName.split(' ')[0]}`;
          proxy.ageDays = 0;
          addChronicle(state, 'people', `${oldName} passed away; heir ${proxy.name} stepped forward.`);
        }
      }
    }

    // Offer a new dilemma daily if none active
    if (!god.activeDilemmaId) {
      pickNextDilemma(state, god);
    }
  }
}

function advanceTimeInternal(state: GameState, minutes: number, events: GameEvent[]): void {
  const safeMinutes = Math.max(0, Math.floor(minutes));
  if (safeMinutes === 0 || state.seasonEnded) return;

  const endTotalMinutes = GAME_CONFIG.seasonDays * GAME_CONFIG.hoursPerDay * GAME_CONFIG.minutesPerHour;
  let remaining = Math.min(safeMinutes, Math.max(0, endTotalMinutes - state.totalMinutes));

  while (remaining > 0 && !state.seasonEnded) {
    const prevParts = getClockParts(state.totalMinutes);
    const step = Math.min(remaining, 10); // 10-minute deterministic tick granularity
    state.totalMinutes += step;
    remaining -= step;
    const nextParts = getClockParts(state.totalMinutes);

    // Contest round ticks
    if (state.activeContest?.active) {
      state.activeContest.minutesLeftInRound -= step;
      if (state.activeContest.minutesLeftInRound <= 0) {
        resolveContestRound(state, events);
      }
    } else if (nextParts.inOrbHour && !prevParts.inOrbHour) {
      // Automatically open Orb Hour for first unbonded Orb with revealed clue
      const candidate = Object.values(state.orbs).find((o) => o.status === 'hidden' && o.clueRevealed);
      if (candidate) {
        startContestForOrb(state, candidate.id, events);
      }
    }

    // Hourly tick
    if (Math.floor((state.totalMinutes - step) / 60) !== Math.floor(state.totalMinutes / 60)) {
      tickHour(state, events);
    }

    // Daily tick
    if (nextParts.day > prevParts.day) {
      tickDay(state, events);
    }

    // Season end check
    if (state.totalMinutes >= endTotalMinutes) {
      finalizeSeason(state, events);
    }
  }
}

export function dispatch(
  prevState: GameState,
  command: GameCommand,
  _ctx: RulesContext = {},
): CommandResult {
  const state: GameState = structuredClone(prevState);
  const events: GameEvent[] = [];

  if (command.type === 'START_GAME') {
    const fresh = createInitialState({
      seed: command.seed ?? prevState.seed,
      humanName: command.name,
      humanDomain: command.domain,
      started: true,
    });
    return {
      ok: true,
      state: fresh,
      events: [{ type: 'GAME_STARTED', message: `Season begun as ${fresh.gods.player.name} (${command.domain}).` }],
    };
  }

  if (command.type === 'DISMISS_TUTORIAL') {
    state.tutorialDismissed = true;
    return { ok: true, state, events };
  }

  if (command.type === 'DEV_SET_SEED') {
    state.seed = command.seed;
    state.rng = createRng(command.seed);
    events.push({ type: 'DEV_SEED_CHANGED', message: `RNG seed updated to ${command.seed}.` });
    return { ok: true, state, events };
  }

  if (command.type === 'DEV_GRANT_AETHER') {
    const g = state.gods[command.godId];
    if (!g) return { ok: false, error: 'God not found.', state: prevState, events: [] };
    g.aether = clamp(g.aether + command.amount, 0, getAetherCap(g));
    events.push({ type: 'DEV_GRANT_AETHER', godId: g.id, message: `Granted ${command.amount} Aether to ${g.name}.` });
    return { ok: true, state, events };
  }

  if (command.type === 'DEV_START_CONTEST') {
    const targetOrb = command.orbId
      ? state.orbs[command.orbId]
      : Object.values(state.orbs).find((o) => o.status !== 'bonded');
    if (!targetOrb) return { ok: false, error: 'No unbonded Orb available.', state: prevState, events: [] };
    targetOrb.clueRevealed = true;
    startContestForOrb(state, targetOrb.id, events);
    return { ok: true, state, events };
  }

  if (command.type === 'DEV_START_WAR') {
    const a = state.gods[command.attackerId];
    const d = state.gods[command.defenderId];
    if (!a || !d || a.id === d.id) {
      return { ok: false, error: 'Select two distinct gods.', state: prevState, events: [] };
    }
    const war: WarState = {
      id: allocId(state, 'war'),
      attackerId: a.id,
      defenderId: d.id,
      stakeAether: GAME_CONFIG.warStakeAether,
      currentRound: 1,
      rounds: [],
      attackerWins: 0,
      defenderWins: 0,
      active: true,
      winnerId: null,
      declaredDay: getClockParts(state.totalMinutes).day,
    };
    state.wars.unshift(war);
    addChronicle(state, 'war', `${a.name} declared war on ${d.name} (dev trigger).`);
    events.push({ type: 'WAR_DECLARED', message: `${a.name} challenged ${d.name} to war.` });
    return { ok: true, state, events };
  }

  if (command.type === 'ADVANCE_TIME') {
    advanceTimeInternal(state, command.minutes, events);
    return { ok: true, state, events };
  }

  // Record activity for non-dev player actions
  const markActive = (godId: string) => {
    const g = state.gods[godId];
    if (g) g.hoursSinceLastAction = 0;
  };

  if (state.seasonEnded) {
    return { ok: false, error: 'The season has already ended.', state: prevState, events: [] };
  }

  switch (command.type) {
    case 'SET_AGE_DIRECTION': {
      const god = state.gods[command.godId];
      if (!god) return { ok: false, error: 'God not found.', state: prevState, events: [] };
      god.people.ageDirection = command.direction;
      markActive(god.id);
      const band = getTrustBand(god.people.trust);
      god.people.lastReactionReason =
        band === 'Hostile'
          ? `Trust is Hostile (${god.people.trust}), so they will ignore the Age direction until trust rises.`
          : `Shifted Age focus to ${command.direction}.`;
      events.push({ type: 'AGE_DIRECTION_SET', godId: god.id, message: god.people.lastReactionReason });
      return { ok: true, state, events };
    }

    case 'EXPLORE_SITE': {
      const god = state.gods[command.godId];
      const site = state.sites[command.siteId];
      const siteDef = SITE_BY_ID[command.siteId];
      if (!god || !site || !siteDef) return { ok: false, error: 'Site or god not found.', state: prevState, events: [] };
      if (site.exploredBy.includes(god.id)) {
        return { ok: false, error: `${siteDef.name} is already explored.`, state: prevState, events: [] };
      }
      if (god.aether < GAME_CONFIG.aetherExploreCost) {
        return {
          ok: false,
          error: `Need ${GAME_CONFIG.aetherExploreCost} Aether to explore (have ${god.aether}).`,
          state: prevState,
          events: [],
        };
      }
      god.aether -= GAME_CONFIG.aetherExploreCost;
      site.exploredBy.push(god.id);
      site.lastVisitedDay = getClockParts(state.totalMinutes).day;
      god.people.knowledge = clamp(god.people.knowledge + 4, 0, 100);
      markActive(god.id);

      let foundOrbMsg = '';
      for (const orb of Object.values(state.orbs)) {
        if (orb.clueSiteIds.includes(site.id) && !god.discoveredClues.includes(orb.id)) {
          god.discoveredClues.push(orb.id);
          orb.clueRevealed = true;
          foundOrbMsg = ` Clue discovered for ${orb.name}!`;
        }
        if (orb.siteId === site.id && !orb.finderGodId && orb.status !== 'bonded') {
          orb.finderGodId = god.id;
          orb.clueRevealed = true;
          god.discoveredClues.push(orb.id);
          foundOrbMsg = ` You are the Finder of ${orb.name} (+${GAME_CONFIG.finderBonusAether} bid weight and tie-breaker)!`;
          addChronicle(state, 'orb', `${god.name} discovered the resting site of ${orb.name}.`);
        }
      }

      const msg = `Explored ${siteDef.name} (+4 Knowledge).${foundOrbMsg}`;
      addChronicle(state, 'world', `${god.name} explored ${siteDef.name}.`, {
        visibility: god.isHuman ? 'public' : 'private',
        visibleToGodIds: god.isHuman ? undefined : [god.id],
      });
      events.push({ type: 'SITE_EXPLORED', godId: god.id, message: msg });
      return { ok: true, state, events };
    }

    case 'RESOLVE_DILEMMA': {
      const god = state.gods[command.godId];
      const dilemma = DILEMMA_BY_ID[command.dilemmaId];
      if (!god || !dilemma) return { ok: false, error: 'Dilemma not found.', state: prevState, events: [] };
      const choice = dilemma.choices.find((c) => c.id === command.choiceId);
      if (!choice) return { ok: false, error: 'Invalid choice.', state: prevState, events: [] };
      if (choice.effects.aether && choice.effects.aether < 0 && god.aether < Math.abs(choice.effects.aether)) {
        return { ok: false, error: 'Not enough Aether for this choice.', state: prevState, events: [] };
      }

      const p = god.people;
      if (choice.effects.food) p.food = clamp(p.food + choice.effects.food, 0, 100);
      if (choice.effects.knowledge) p.knowledge = clamp(p.knowledge + choice.effects.knowledge, 0, 100);
      if (choice.effects.cooperation) p.cooperation = clamp(p.cooperation + choice.effects.cooperation, 0, 100);
      if (choice.effects.trust) p.trust = clamp(p.trust + choice.effects.trust, 0, 100);
      if (choice.effects.population) p.population = clamp(p.population + choice.effects.population, GAME_CONFIG.peoplePopMin, GAME_CONFIG.peoplePopMax);
      if (choice.effects.aether) god.aether = clamp(god.aether + choice.effects.aether, 0, getAetherCap(god));

      p.mood = choice.moodIfChosen;
      p.lastReactionReason = choice.reasonText;
      god.dilemmasResolved.push(dilemma.id);
      pickNextDilemma(state, god);
      markActive(god.id);

      addChronicle(state, 'dilemma', `${god.name} resolved "${dilemma.title}": ${choice.label}.`, {
        reason: choice.reasonText,
        visibility: god.isHuman ? 'public' : 'private',
        visibleToGodIds: god.isHuman ? undefined : [god.id],
      });
      events.push({ type: 'DILEMMA_RESOLVED', godId: god.id, message: choice.reasonText });
      return { ok: true, state, events };
    }

    case 'USE_ABILITY': {
      const god = state.gods[command.godId];
      const ability = ABILITY_BY_ID[command.abilityId];
      if (!god || !ability) return { ok: false, error: 'Ability not found.', state: prevState, events: [] };
      if (god.domain !== ability.domain) {
        return { ok: false, error: `Only ${ability.domain} gods can cast ${ability.name}.`, state: prevState, events: [] };
      }
      const clock = getClockParts(state.totalMinutes);
      if ((god.abilityCooldowns[ability.id] ?? 0) > clock.day) {
        return { ok: false, error: `${ability.name} is on cooldown until Day ${god.abilityCooldowns[ability.id]}.`, state: prevState, events: [] };
      }
      if (god.aether < ability.cost) {
        return { ok: false, error: `Need ${ability.cost} Aether (have ${god.aether}).`, state: prevState, events: [] };
      }

      god.aether -= ability.cost;
      god.abilityCooldowns[ability.id] = clock.day + 1;
      god.abilitiesUsed += 1;
      markActive(god.id);

      const p = god.people;
      const target = command.targetGodId ? state.gods[command.targetGodId] : undefined;
      let outcome = ability.effectText;

      switch (ability.id) {
        case 'w_rain':
          p.food = clamp(p.food + 14, 0, 100);
          p.trust = clamp(p.trust + 6, 0, 100);
          p.knowledge = clamp(p.knowledge - 3, 0, 100);
          for (const s of Object.values(state.sites)) {
            if (SITE_BY_ID[s.id]?.isRiverSite) s.riverRefilled = true;
          }
          outcome = 'Rain refilled the riverbed (+14 Food, +6 Trust, -3 Knowledge).';
          break;
        case 'w_mist':
          god.wards.push('w_mist');
          p.trust = clamp(p.trust + 4, 0, 100);
          p.cooperation = clamp(p.cooperation - 3, 0, 100);
          break;
        case 'w_spring':
          p.food = clamp(p.food + 8, 0, 100);
          p.cooperation = clamp(p.cooperation + 6, 0, 100);
          if (state.sites[god.homeSiteId]) state.sites[god.homeSiteId].emptyHutIndex = null;
          outcome = 'Deep Spring restored village wells (+8 Food, +6 Cooperation, empty hut resettled).';
          break;
        case 'f_wildfire':
          p.knowledge = clamp(p.knowledge + 12, 0, 100);
          p.food = clamp(p.food + 6, 0, 100);
          p.trust = clamp(p.trust + 3, 0, 100);
          if (getTrustBand(p.trust) !== 'Devoted') p.cooperation = clamp(p.cooperation - 5, 0, 100);
          break;
        case 'f_flare':
          p.food = clamp(p.food - 4, 0, 100);
          if (target && target.wards.includes('w_mist')) {
            target.wards = target.wards.filter((w) => w !== 'w_mist');
            outcome = `Solar Flare pierced ${target.name}'s Veil of Mist (-4 Food).`;
          } else {
            god.aether = clamp(god.aether + 10, 0, getAetherCap(god));
            outcome = 'Solar Flare sparked +10 Aether surge (-4 Food).';
          }
          break;
        case 'f_drought':
          p.trust = clamp(p.trust - 4, 0, 100);
          if (target && target.id !== god.id) {
            if (target.wards.includes('s_audit')) {
              target.wards = target.wards.filter((w) => w !== 's_audit');
              outcome = `${target.name}'s Ledger of Accord countered Dry Wind.`;
            } else {
              target.people.food = clamp(target.people.food - 8, 0, 100);
              outcome = `Dry Wind parched ${target.name}'s stores (-8 Food); your trust dipped 4.`;
            }
          }
          break;
        case 's_ward':
          god.wards.push('s_ward');
          p.knowledge = clamp(p.knowledge + 5, 0, 100);
          p.food = clamp(p.food - 2, 0, 100);
          break;
        case 's_reveal': {
          p.knowledge = clamp(p.knowledge + 6, 0, 100);
          p.cooperation = clamp(p.cooperation - 4, 0, 100);
          const hiddenOrb = Object.values(state.orbs).find((o) => o.status === 'hidden' && !god.discoveredClues.includes(o.id));
          if (hiddenOrb) {
            hiddenOrb.clueRevealed = true;
            god.discoveredClues.push(hiddenOrb.id);
            outcome = `True Sight unveiled a clue for ${hiddenOrb.name} (+6 Knowledge, -4 Cooperation).`;
          }
          break;
        }
        case 's_audit':
          god.wards.push('s_audit');
          p.cooperation = clamp(p.cooperation + 10, 0, 100);
          p.trust = clamp(p.trust + 6, 0, 100);
          p.knowledge = clamp(p.knowledge - 3, 0, 100);
          break;
      }

      p.lastReactionReason = outcome;
      p.mood = getMoodFromStats(p);
      addChronicle(state, 'ability', `${god.name} invoked ${ability.name}.`, { reason: outcome });
      events.push({ type: 'ABILITY_USED', godId: god.id, message: outcome });
      return { ok: true, state, events };
    }

    case 'PLACE_BID': {
      const contest = state.activeContest;
      const god = state.gods[command.godId];
      if (!god) return { ok: false, error: 'God not found.', state: prevState, events: [] };
      if (!contest || !contest.active) {
        return { ok: false, error: 'No Orb Hour contest is currently active.', state: prevState, events: [] };
      }
      if (contest.bids.some((b) => b.round === contest.round && b.godId === god.id)) {
        return { ok: false, error: 'You already submitted a secret bid for this round.', state: prevState, events: [] };
      }
      const clock = getClockParts(state.totalMinutes);
      if (clock.day < god.creatorCooldownUntilDay) {
        return {
          ok: false,
          error: `Creator cooldown active until Day ${god.creatorCooldownUntilDay}.`,
          state: prevState,
          events: [],
        };
      }
      const amt = Math.floor(command.amount);
      if (amt < GAME_CONFIG.minBidAether || amt > GAME_CONFIG.maxBidPerRound) {
        return {
          ok: false,
          error: `Bid must be between ${GAME_CONFIG.minBidAether} and ${GAME_CONFIG.maxBidPerRound} Aether.`,
          state: prevState,
          events: [],
        };
      }
      if (god.aether < amt) {
        return { ok: false, error: `Insufficient Aether (have ${god.aether}, need ${amt}).`, state: prevState, events: [] };
      }

      let helperAmount = 0;
      let helperId: string | null = null;
      if (command.helperGodId && (command.helperAmount ?? 0) > 0) {
        const helper = state.gods[command.helperGodId];
        const reqHelper = clamp(Math.floor(command.helperAmount ?? 0), 0, GAME_CONFIG.maxHelperBonusPerRound);
        if (helper && helper.id !== god.id && helper.aether >= reqHelper) {
          helper.aether -= reqHelper;
          helperAmount = reqHelper;
          helperId = helper.id;
        }
      }

      god.aether -= amt;
      contest.bids.push({
        godId: god.id,
        round: contest.round,
        amount: amt,
        helperGodId: helperId,
        helperAmount,
      });
      markActive(god.id);
      events.push({
        type: 'BID_PLACED',
        godId: god.id,
        message: `Secret bid placed for Round ${contest.round}.`,
      });
      return { ok: true, state, events };
    }

    case 'GIVE_UP_ORB': {
      const god = state.gods[command.godId];
      const orb = state.orbs[command.orbId];
      if (!god || !orb || orb.holderGodId !== god.id) {
        return { ok: false, error: 'You do not hold that Orb.', state: prevState, events: [] };
      }
      const clock = getClockParts(state.totalMinutes);
      orb.status = 'hidden';
      orb.holderGodId = null;
      const open = orb.pastHolders.find((h) => h.toDay === null);
      if (open) {
        open.toDay = clock.day;
        open.reason = 'Relinquished voluntarily (7-day Creator wait).';
      }
      god.orbsHeldCount = Math.max(0, god.orbsHeldCount - 1);
      god.isCreator = Object.values(state.orbs).some((o) => o.holderGodId === god.id);
      god.creatorCooldownUntilDay = clock.day + GAME_CONFIG.creatorCooldownDays;
      markActive(god.id);
      addChronicle(state, 'creator', `${god.name} relinquished ${orb.name}.`, {
        reason: `7-day wait until Day ${god.creatorCooldownUntilDay}.`,
      });
      events.push({
        type: 'ORB_GIVEN_UP',
        godId: god.id,
        message: `${orb.name} released. Creator wait active until Day ${god.creatorCooldownUntilDay}.`,
      });
      return { ok: true, state, events };
    }

    case 'DESIGN_SPECIES': {
      const god = state.gods[command.godId];
      if (!god) return { ok: false, error: 'God not found.', state: prevState, events: [] };
      if (!god.isCreator) {
        return { ok: false, error: 'Only Creators who hold an Orb may reshape a species.', state: prevState, events: [] };
      }
      if (command.traitIds.length !== GAME_CONFIG.speciesTraitsRequired) {
        return { ok: false, error: `Choose exactly ${GAME_CONFIG.speciesTraitsRequired} traits.`, state: prevState, events: [] };
      }
      const unique = new Set(command.traitIds);
      if (unique.size !== GAME_CONFIG.speciesTraitsRequired) {
        return { ok: false, error: 'Traits must be distinct.', state: prevState, events: [] };
      }
      for (const tid of command.traitIds) {
        const trait = TRAIT_BY_ID[tid];
        if (!trait) return { ok: false, error: `Unknown trait: ${tid}.`, state: prevState, events: [] };
        if (trait.allowedHabitats.length > 0 && !trait.allowedHabitats.includes(command.habitat)) {
          return {
            ok: false,
            error: `"${trait.name}" cannot be used in ${command.habitat} habitat.`,
            state: prevState,
            events: [],
          };
        }
      }
      if (god.spark < GAME_CONFIG.sparkSpeciesChangeCost) {
        return {
          ok: false,
          error: `Need ${GAME_CONFIG.sparkSpeciesChangeCost} Spark (have ${god.spark}).`,
          state: prevState,
          events: [],
        };
      }
      const clock = getClockParts(state.totalMinutes);
      god.spark -= GAME_CONFIG.sparkSpeciesChangeCost;
      god.species.name = command.name.trim() || god.species.name;
      god.species.pendingChange = {
        targetHabitat: command.habitat,
        targetBodyPlan: command.bodyPlan,
        targetTraits: [...command.traitIds],
        startedDay: clock.day,
        completesDay: clock.day + GAME_CONFIG.daysPerAge,
      };
      markActive(god.id);
      addChronicle(state, 'creator', `${god.name} began shaping ${god.species.name} (${command.habitat}, ${command.bodyPlan}).`, {
        reason: `Changes spread across 1 Age (completes Day ${clock.day + GAME_CONFIG.daysPerAge}).`,
      });
      events.push({
        type: 'SPECIES_CHANGE_QUEUED',
        godId: god.id,
        message: `Species shift started; completes Day ${clock.day + GAME_CONFIG.daysPerAge}.`,
      });
      return { ok: true, state, events };
    }

    case 'TRANSFER_AETHER': {
      const from = state.gods[command.fromGodId];
      const to = state.gods[command.toGodId];
      if (!from || !to || from.id === to.id) {
        return { ok: false, error: 'Invalid transfer target.', state: prevState, events: [] };
      }
      const amt = Math.floor(command.amount);
      if (amt <= 0) return { ok: false, error: 'Transfer amount must be positive.', state: prevState, events: [] };
      if (from.aetherTransferredToday + amt > GAME_CONFIG.aetherTransferMaxPerDay) {
        return {
          ok: false,
          error: `Daily transfer limit is ${GAME_CONFIG.aetherTransferMaxPerDay} Aether.`,
          state: prevState,
          events: [],
        };
      }
      const totalCost = amt + GAME_CONFIG.aetherTransferFee;
      if (from.aether < totalCost) {
        return {
          ok: false,
          error: `Need ${totalCost} Aether (${amt} + ${GAME_CONFIG.aetherTransferFee} fee).`,
          state: prevState,
          events: [],
        };
      }
      from.aether -= totalCost;
      from.aetherTransferredToday += amt;
      to.aether = clamp(to.aether + amt, 0, getAetherCap(to));
      markActive(from.id);
      addChronicle(state, 'pact', `${from.name} transferred ${amt} Aether to ${to.name} (${GAME_CONFIG.aetherTransferFee} fee).`, {
        visibility: 'private',
        visibleToGodIds: [from.id, to.id],
      });
      events.push({ type: 'AETHER_TRANSFERRED', godId: from.id, message: `Sent ${amt} Aether to ${to.name}.` });
      return { ok: true, state, events };
    }

    case 'PROPOSE_PACT': {
      const proposer = state.gods[command.proposerId];
      const target = state.gods[command.targetId];
      if (!proposer || !target || proposer.id === target.id) {
        return { ok: false, error: 'Invalid pact partner.', state: prevState, events: [] };
      }
      const existing = state.pacts.find(
        (p) =>
          (p.status === 'proposed' || p.status === 'active') &&
          ((p.proposerId === proposer.id && p.targetId === target.id) ||
            (p.proposerId === target.id && p.targetId === proposer.id)) &&
          p.clause === command.clause,
      );
      if (existing) return { ok: false, error: 'An identical pact already exists.', state: prevState, events: [] };

      const clock = getClockParts(state.totalMinutes);
      const pact: PactState = {
        id: allocId(state, 'pct'),
        proposerId: proposer.id,
        targetId: target.id,
        clause: command.clause,
        status: 'proposed',
        createdDay: clock.day,
        expiresDay: clock.day + GAME_CONFIG.pactDurationDays,
        note: `Proposed by ${proposer.name}.`,
      };
      state.pacts.unshift(pact);
      markActive(proposer.id);
      addChronicle(state, 'pact', `${proposer.name} proposed a ${command.clause} pact to ${target.name}.`);
      events.push({ type: 'PACT_PROPOSED', godId: proposer.id, message: `Pact proposed to ${target.name}.` });
      return { ok: true, state, events };
    }

    case 'RESPOND_PACT': {
      const pact = state.pacts.find((p) => p.id === command.pactId);
      if (!pact || pact.status !== 'proposed' || pact.targetId !== command.godId) {
        return { ok: false, error: 'Pact cannot be answered.', state: prevState, events: [] };
      }
      pact.status = command.accept ? 'active' : 'declined';
      pact.note = command.accept ? 'Accepted by both gods.' : 'Declined politely.';
      markActive(command.godId);
      addChronicle(state, 'pact', `${state.gods[command.godId].name} ${command.accept ? 'accepted' : 'declined'} the ${pact.clause} pact.`);
      events.push({ type: 'PACT_RESPONDED', godId: command.godId, message: `Pact ${pact.status}.` });
      return { ok: true, state, events };
    }

    case 'LEAVE_PACT': {
      const pact = state.pacts.find((p) => p.id === command.pactId);
      if (!pact || pact.status !== 'active') return { ok: false, error: 'Pact is not active.', state: prevState, events: [] };
      if (pact.proposerId !== command.godId && pact.targetId !== command.godId) {
        return { ok: false, error: 'You are not a party to this pact.', state: prevState, events: [] };
      }
      pact.status = 'left';
      pact.note = `${state.gods[command.godId].name} withdrew cleanly.`;
      markActive(command.godId);
      addChronicle(state, 'pact', `${state.gods[command.godId].name} left the ${pact.clause} pact.`);
      return { ok: true, state, events: [{ type: 'PACT_LEFT', message: pact.note }] };
    }

    case 'BREAK_PACT': {
      const pact = state.pacts.find((p) => p.id === command.pactId);
      const god = state.gods[command.godId];
      if (!pact || !god || pact.status !== 'active') return { ok: false, error: 'Pact is not active.', state: prevState, events: [] };
      if (pact.proposerId !== god.id && pact.targetId !== god.id) {
        return { ok: false, error: 'Not a party to this pact.', state: prevState, events: [] };
      }
      pact.status = 'broken';
      pact.note = `Broken by ${god.name} (trust and Aether penalty applied).`;
      god.pactsBroken += 1;
      god.people.trust = clamp(god.people.trust - GAME_CONFIG.pactBreakTrustPenalty, 0, 100);
      god.aether = clamp(god.aether - GAME_CONFIG.pactBreakAetherPenalty, 0, getAetherCap(god));
      markActive(god.id);
      addChronicle(state, 'pact', `${god.name} broke the ${pact.clause} pact!`, {
        reason: `-${GAME_CONFIG.pactBreakTrustPenalty} Trust, -${GAME_CONFIG.pactBreakAetherPenalty} Aether.`,
      });
      return { ok: true, state, events: [{ type: 'PACT_BROKEN', godId: god.id, message: pact.note }] };
    }

    case 'SEND_MESSAGE': {
      const text = command.text.trim();
      if (!text) return { ok: false, error: 'Message cannot be empty.', state: prevState, events: [] };
      const from = state.gods[command.fromGodId];
      const to = state.gods[command.toGodId];
      if (!from || !to) return { ok: false, error: 'Recipient not found.', state: prevState, events: [] };
      state.messages.unshift({
        id: allocId(state, 'msg'),
        fromGodId: from.id,
        toGodId: to.id,
        day: getClockParts(state.totalMinutes).day,
        text: text.slice(0, 280),
        read: false,
      });
      markActive(from.id);
      return { ok: true, state, events: [{ type: 'MESSAGE_SENT', message: `Message delivered to ${to.name}.` }] };
    }

    case 'DECLARE_WAR': {
      const a = state.gods[command.attackerId];
      const d = state.gods[command.defenderId];
      if (!a || !d || a.id === d.id) return { ok: false, error: 'Choose two distinct gods.', state: prevState, events: [] };
      const clock = getClockParts(state.totalMinutes);
      if (clock.day <= GAME_CONFIG.warNewGodProtectionDays) {
        return { ok: false, error: `New-god protection active through Day ${GAME_CONFIG.warNewGodProtectionDays}.`, state: prevState, events: [] };
      }
      if (d.protectedLeaveUntilDay !== null && clock.day <= d.protectedLeaveUntilDay) {
        return { ok: false, error: `${d.name} is on protected leave.`, state: prevState, events: [] };
      }
      if (a.warCooldownUntilDay > clock.day) {
        return { ok: false, error: `War cooldown active until Day ${a.warCooldownUntilDay}.`, state: prevState, events: [] };
      }
      if (a.aether < GAME_CONFIG.warMinAetherToDeclare) {
        return { ok: false, error: `Need at least ${GAME_CONFIG.warMinAetherToDeclare} Aether to declare war.`, state: prevState, events: [] };
      }
      const truce = state.pacts.find(
        (p) =>
          p.status === 'active' &&
          p.clause === 'non_aggression' &&
          ((p.proposerId === a.id && p.targetId === d.id) || (p.proposerId === d.id && p.targetId === a.id)),
      );
      if (truce) {
        return { ok: false, error: 'Active Truce of Still Water blocks war. Break the pact first.', state: prevState, events: [] };
      }

      a.aether -= GAME_CONFIG.warStakeAether;
      const war: WarState = {
        id: allocId(state, 'war'),
        attackerId: a.id,
        defenderId: d.id,
        stakeAether: GAME_CONFIG.warStakeAether,
        currentRound: 1,
        rounds: [],
        attackerWins: 0,
        defenderWins: 0,
        active: true,
        winnerId: null,
        declaredDay: clock.day,
      };
      state.wars.unshift(war);
      a.warCooldownUntilDay = clock.day + GAME_CONFIG.warCooldownDays;
      markActive(a.id);
      addChronicle(state, 'war', `${a.name} declared a 3-round war on ${d.name}.`);
      return { ok: true, state, events: [{ type: 'WAR_DECLARED', godId: a.id, message: `War declared on ${d.name}.` }] };
    }

    case 'RESOLVE_WAR_ROUND': {
      const war = state.wars.find((w) => w.id === command.warId);
      if (!war || !war.active) return { ok: false, error: 'War is not active.', state: prevState, events: [] };
      const att = state.gods[war.attackerId];
      const def = state.gods[war.defenderId];

      const attRoll = nextInt(state.rng, 1, 20);
      state.rng = attRoll.rng;
      const defRoll = nextInt(state.rng, 1, 20);
      state.rng = defRoll.rng;

      const defMutualBonus = state.pacts.some(
        (p) => p.status === 'active' && p.clause === 'mutual_defense' && (p.proposerId === def.id || p.targetId === def.id),
      )
        ? 6
        : 0;
      const attWard = att.wards.includes('s_ward') ? 4 : 0;
      const defWard = def.wards.includes('s_ward') || def.wards.includes('w_mist') ? 5 : 0;

      const attPower = Math.floor(att.people.cooperation / 5) + attWard + attRoll.value;
      const defPower = Math.floor(def.people.cooperation / 5) + defWard + defMutualBonus + defRoll.value;
      const winnerId = attPower >= defPower ? att.id : def.id;

      if (winnerId === att.id) war.attackerWins += 1;
      else war.defenderWins += 1;

      war.rounds.push({
        round: war.currentRound,
        attackerPower: attPower,
        defenderPower: defPower,
        winnerId,
        note: `${state.gods[winnerId].name} took Round ${war.currentRound} (${attPower} vs ${defPower}).`,
      });

      markActive(command.godId);

      if (war.currentRound >= GAME_CONFIG.warRounds || war.attackerWins >= 2 || war.defenderWins >= 2) {
        war.active = false;
        const overallWinner = war.attackerWins >= war.defenderWins ? att : def;
        const loser = overallWinner.id === att.id ? def : att;
        war.winnerId = overallWinner.id;
        overallWinner.warsWon += 1;
        overallWinner.aether = clamp(overallWinner.aether + war.stakeAether, 0, getAetherCap(overallWinner));
        loser.weakenedUntilDay = getClockParts(state.totalMinutes).day + GAME_CONFIG.warDefeatWeakenedDays;
        loser.people.mood = 'grieving';
        loser.people.lastReactionReason = `Defeated in war by ${overallWinner.name}; weakened with Remnant Faith until Day ${loser.weakenedUntilDay}.`;
        addChronicle(state, 'war', `${overallWinner.name} won the war against ${loser.name}.`, {
          reason: `${loser.name} enters ${GAME_CONFIG.warDefeatWeakenedDays}-day weakened period.`,
        });
        events.push({ type: 'WAR_ENDED', message: `${overallWinner.name} won the war!` });
      } else {
        war.currentRound += 1;
        events.push({ type: 'WAR_ROUND', message: war.rounds[war.rounds.length - 1].note });
      }
      return { ok: true, state, events };
    }

    case 'SET_PROTECTED_LEAVE': {
      const god = state.gods[command.godId];
      if (!god) return { ok: false, error: 'God not found.', state: prevState, events: [] };
      const days = clamp(Math.floor(command.days), 1, GAME_CONFIG.protectedLeaveMaxDays);
      const clock = getClockParts(state.totalMinutes);
      god.protectedLeaveUntilDay = clock.day + days;
      addChronicle(state, 'world', `${god.name} began ${days} days of protected leave.`);
      return {
        ok: true,
        state,
        events: [{ type: 'LEAVE_STARTED', message: `Protected leave active through Day ${god.protectedLeaveUntilDay}.` }],
      };
    }

    case 'END_PROTECTED_LEAVE': {
      const god = state.gods[command.godId];
      if (!god) return { ok: false, error: 'God not found.', state: prevState, events: [] };
      god.protectedLeaveUntilDay = null;
      markActive(god.id);
      return { ok: true, state, events: [{ type: 'LEAVE_ENDED', message: 'Protected leave ended.' }] };
    }
  }
}

/** Convenience helper so tests and callers can inspect random rolls cleanly. */
export function rollTestCheck(state: GameState): { value: number; state: GameState } {
  const next = nextRandom(state.rng);
  return { value: next.value, state: { ...state, rng: next.rng } };
}
