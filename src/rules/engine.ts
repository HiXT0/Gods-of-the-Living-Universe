import { GAME_CONFIG } from './config';
import {
  ABILITY_BY_ID,
  AI_GOD_TEMPLATES,
  DILEMMAS,
  DILEMMA_BY_ID,
  DOMAIN_COUNTERS,
  SITES,
  SITE_BY_ID,
  TRAIT_BY_ID,
  getAiTemplate,
} from './content';
import {
  PROXY_FLAWS,
  clampStat,
  createEcology,
  getTraitEffects,
} from './effects';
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
  PeopleState,
  RulesContext,
  SiteState,
  SpeciesState,
  WarState,
  EcologyState,
} from './types';
import { getClockParts, getTrustBand } from './view';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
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

function makeDefaultSpecies(domain: DomainId, peopleName: string): SpeciesState {
  if (domain === 'water') {
    return {
      name: `${peopleName}`,
      habitat: 'coast',
      bodyPlan: 'amphibious',
      traitIds: ['amphibious', 'fine_hands', 'long_life'],
      softenedDrawbacks: [],
      pendingChange: null,
      inheritedFromGodId: null,
    };
  }
  if (domain === 'fire') {
    return {
      name: `${peopleName}`,
      habitat: 'hot',
      bodyPlan: 'biped',
      traitIds: ['heat_lover', 'thick_hide', 'fine_hands'],
      softenedDrawbacks: [],
      pendingChange: null,
      inheritedFromGodId: null,
    };
  }
  return {
    name: `${peopleName}`,
    habitat: 'highland',
    bodyPlan: 'biped',
    traitIds: ['curious_mind', 'long_life', 'inherited_memory'],
    softenedDrawbacks: [],
    pendingChange: null,
    inheritedFromGodId: null,
  };
}

function makeDefaultPeople(peopleName: string, reason?: string): PeopleState {
  return {
    name: peopleName,
    population: GAME_CONFIG.peopleStartPopulation,
    food: GAME_CONFIG.peopleStartFood,
    knowledge: GAME_CONFIG.peopleStartKnowledge,
    cooperation: GAME_CONFIG.peopleStartCooperation,
    progress: 0,
    trust: GAME_CONFIG.peopleTrustStart,
    mood: 'wary',
    lastReactionReason: reason ?? 'The riverbed sits dry and your High Scholar watches the sky.',
    ageDirection: 'grow',
    proxy: null, // A proxy must be appointed by the Creator for 30 Aether.
    absencePopLostThisAge: 0,
    ageStartPopulation: GAME_CONFIG.peopleStartPopulation,
    ecology: createEcology(false),
    crisesSurvived: 0,
  };
}

/** Fill fields added after an older save was written. */
function normalizePeople(p: PeopleState): PeopleState {
  p.ageStartPopulation = p.ageStartPopulation ?? p.population;
  p.ecology = p.ecology ?? createEcology(false);
  if (p.proxy) {
    p.proxy.loyalty = p.proxy.loyalty ?? 3;
    p.proxy.flaw = p.proxy.flaw ?? 'proud';
  }
  return p;
}

function normalizeGod(god: GodState): GodState {
  if (god.people) normalizePeople(god.people);
  god.wardExpiresDay = god.wardExpiresDay ?? {};
  god.lateJoinerWaitUntilDay = god.lateJoinerWaitUntilDay ?? 0;
  return god;
}

function makeGodling(params: {
  id: string;
  name: string;
  domain: DomainId;
  isHuman: boolean;
  aiStyle: GodState['aiStyle'];
  homeSiteId: string;
}): GodState {
  return {
    id: params.id,
    name: params.name,
    domain: params.domain,
    isHuman: params.isHuman,
    aiStyle: params.aiStyle,
    aether: GAME_CONFIG.aetherStart, // [PLAN v7] 50 Aether
    aetherReceivedToday: 0,
    deedsAetherEarnedToday: 0,
    isCreator: false,
    bondedOrbId: null,
    creatorBondedDay: null,
    hasRemnantFaith: false,
    creatorCooldownUntilDay: 0,
    weakenedUntilDay: 0,
    lockedAbilityId: null,
    lockedAbilityUntilDay: 0,
    lastAttackedDay: -99,
    protectedLeaveScheduledDay: null,
    protectedLeaveUntilDay: null,
    protectedLeaveUsedThisSeason: false,
    hoursSinceLastAction: 0,
    homeSiteId: params.homeSiteId,
    people: null, // [PLAN v7] Godlings have NO people! Only Creators have one.
    species: null,
    activeDilemmaId: 'dg_dry_river',
    dilemmasResolved: [],
    abilityCooldowns: {},
    wards: [],
    titles: [],
    warsWon: 0,
    orbsHeldCount: 0,
    lostOrbOnce: false,
    comebackAfterLoss: false,
    longestOrbHoldDays: 0,
    sitesExploredCount: 1,
    pactsKept: 0,
    pactsBroken: 0,
    abilitiesUsed: 0,
    discoveredClues: [],
    rainSceneCompleted: false,
    wardExpiresDay: {},
    lateJoinerWaitUntilDay: 0,
  };
}

export function createInitialState(options?: {
  seed?: number;
  humanName?: string;
  humanDomain?: DomainId;
  started?: boolean;
  startAsCreator?: boolean;
}): GameState {
  const seed = options?.seed ?? 104729;
  let rng = createRng(seed);
  const humanDomain: DomainId = options?.humanDomain ?? 'water';
  const humanName = (options?.humanName ?? '').trim() || 'Wandering Godling';

  const sites: Record<string, SiteState> = {};
  for (const s of SITES) {
    // Initially only the central valley around Reed Folk Village & Drying Riverbed is inked in
    const starterVisible = s.id === 'reed_village' || s.id === 'drying_riverbed' || s.id === 'reed_basin';
    sites[s.id] = {
      id: s.id,
      exploredBy: starterVisible ? ['player'] : [],
      riverRefilled: false,
      plantsRecovered: false,
      emptyHutIndex: s.isHutVillage ? 2 : null,
      lastVisitedDay: starterVisible ? 1 : null,
    };
  }

  const humanGod = makeGodling({
    id: 'player',
    name: humanName,
    domain: humanDomain,
    isHuman: true,
    aiStyle: null,
    homeSiteId: 'reed_village',
  });

  const gods: Record<string, GodState> = { player: humanGod };
  const godOrder: string[] = ['player'];

  for (const tpl of AI_GOD_TEMPLATES) {
    gods[tpl.id] = makeGodling({
      id: tpl.id,
      name: tpl.name,
      domain: tpl.domain,
      isHuman: false,
      aiStyle: tpl.aiStyle,
      homeSiteId: tpl.homeSiteId,
    });
    godOrder.push(tpl.id);
    if (sites[tpl.homeSiteId] && !sites[tpl.homeSiteId].exploredBy.includes(tpl.id)) {
      sites[tpl.homeSiteId].exploredBy.push(tpl.id);
    }
  }

  // Place 4 Orbs deterministically (all start EMPTY: 0 Spark [PLAN v7])
  // An Orb must never spawn at a starter site that is already marked explored.
  const starterSiteIds = new Set(['reed_village', 'drying_riverbed', 'reed_basin']);
  const candidateSites = SITES.filter((s) => !starterSiteIds.has(s.id)).map((s) => s.id);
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
    orbs[orbId] = {
      id: orbId,
      name: orbNames[i],
      status: 'hidden',
      siteId: chosenOrbSites[i],
      clueSiteIds: [chosenOrbSites[i]], // following a clue finds the Orb
      clueDay: clueDays[i],
      clueRevealed: clueDays[i] === 1,
      siteFound: false,
      finderGodId: null,
      holderGodId: null,
      spark: GAME_CONFIG.sparkStartEmpty, // [PLAN v7] starts empty (0 Spark)
      drawnByGodIds: [],
      carriesSpecies: false,
      speciesSnapshot: null,
      peopleSnapshot: null,
      pastHolders: [],
    };
  }

  const state: GameState = {
    version: 3,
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

  if (options?.startAsCreator) {
    bondOrbToGod(state, state.orbs.orb_1, state.gods.player, 'Started sample scene as Creator.', []);
    state.gods.player.species = makeDefaultSpecies(state.gods.player.domain, state.gods.player.people!.name);
    state.orbs.orb_1.carriesSpecies = true;
    state.orbs.orb_1.speciesSnapshot = structuredClone(state.gods.player.species);
    state.orbs.orb_1.peopleSnapshot = structuredClone(state.gods.player.people);
    state.gods.player.progressionStage = 'early_civilization';
    state.gods.player.activeDilemmaId = 'dc_dry_river';
  }

  addChronicle(
    state,
    'world',
    `Season opened with seed ${seed}. Eight gods awaken as Godlings beneath one planet and its pale moon.`,
  );
  for (const orb of Object.values(state.orbs).filter((item) => item.clueRevealed)) {
    addChronicle(state, 'orb', `The first star-chart clue for ${orb.name} appeared as the season opened.`);
  }

  return state;
}

function getMoodFromStats(people: PeopleState): Mood {
  if (people.food < 25) return 'grieving';
  if (people.trust < GAME_CONFIG.trustHostileBelow) return 'angry';
  if (people.trust >= GAME_CONFIG.trustDevotedAtOrAbove && people.food >= 55) return 'hopeful';
  return 'wary';
}

function pickNextDilemma(state: GameState, god: GodState): void {
  const role = god.isCreator ? 'creator' : 'godling';
  const sp = god.species;
  const pop = god.people?.population ?? 0;
  const fits = (d: (typeof DILEMMAS)[number]) => {
    if (d.requiresHabitat && (!sp || !d.requiresHabitat.includes(sp.habitat))) return false;
    if (d.requiresTrait && d.requiresTrait.length > 0 && (!sp || !d.requiresTrait.some((t) => sp.traitIds.includes(t)))) return false;
    if (d.requiresMinPopulation && pop < d.requiresMinPopulation) return false;
    return true;
  };
  const unused = DILEMMAS.filter(
    (d) =>
      (d.role === role || d.role === 'any') &&
      !god.dilemmasResolved.includes(d.id) &&
      fits(d),
  );
  if (unused.length === 0) {
    god.activeDilemmaId = null;
    return;
  }
  const pick = pickOne(state.rng, unused);
  state.rng = pick.rng;
  god.activeDilemmaId = pick.value.id;
}

function grantDeedAether(god: GodState, amount: number): number {
  const remaining = Math.max(0, GAME_CONFIG.aetherGodlingDeedsCapPerDay - god.deedsAetherEarnedToday);
  const grant = Math.min(remaining, Math.max(0, amount));
  god.deedsAetherEarnedToday += grant;
  god.aether = clamp(god.aether + grant, 0, GAME_CONFIG.aetherCap);
  return grant;
}

function isInActiveWar(state: GameState, godId: string): boolean {
  return state.wars.some(
    (w) =>
      w.active &&
      (w.attackerId === godId ||
        w.defenderId === godId ||
        w.attackerAllies.includes(godId) ||
        w.defenderAllies.includes(godId)),
  );
}

function bondOrbToGod(
  state: GameState,
  orb: OrbState,
  god: GodState,
  reason: string,
  events: GameEvent[],
): void {
  const clock = getClockParts(state.totalMinutes);
  const previousHolderId = orb.holderGodId;

  // Preserve the civilization on the Orb before transferring it. Its next holder
  // inherits the species, population, history and current social conditions.
  if (previousHolderId && state.gods[previousHolderId]) {
    const previousHolder = state.gods[previousHolderId];
    if (previousHolder.progressionStage === 'early_civilization' && previousHolder.species) {
      orb.speciesSnapshot = structuredClone(previousHolder.species);
      if (previousHolder.people) orb.peopleSnapshot = structuredClone(previousHolder.people);
      orb.carriesSpecies = true;
    }
    previousHolder.orbsHeldCount = Math.max(0, previousHolder.orbsHeldCount - 1);
    previousHolder.bondedOrbId = null;
    previousHolder.isCreator = false;
    previousHolder.progressionStage = 'godling_explore';
    previousHolder.people = null;
    previousHolder.species = null;
    previousHolder.activeDilemmaId = null;
    previousHolder.hasRemnantFaith = true;
    previousHolder.lostOrbOnce = true;
    const open = orb.pastHolders.find((h) => h.toDay === null);
    if (open) {
      open.toDay = clock.day;
      open.reason = reason;
    }
  }

  const inheritsCivilization = Boolean(orb.carriesSpecies && orb.speciesSnapshot);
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
  god.bondedOrbId = orb.id;
  god.creatorBondedDay = clock.day;
  god.hasRemnantFaith = false;
  if (god.lostOrbOnce) god.comebackAfterLoss = true;
  god.orbsHeldCount += 1;

  if (inheritsCivilization) {
    god.species = structuredClone(orb.speciesSnapshot!);
    god.species.inheritedFromGodId = previousHolderId ?? god.species.inheritedFromGodId;
    god.people = orb.peopleSnapshot ? normalizePeople(structuredClone(orb.peopleSnapshot)) : makeDefaultPeople(god.species.name);
    // A new ruler must earn trust; the people and their history remain.
    god.people.trust = GAME_CONFIG.peopleTrustStart;
    god.people.lastReactionReason = 'A new god bonded with this Orb. The people remember their history, but trust must be earned anew.';
    god.progressionStage = 'early_civilization';
  } else {
    god.people = makeDefaultPeople('Reed Folk');
    god.species = makeDefaultSpecies(god.domain, god.people.name);
    // Empty Orbs require the Creator to make all three initial trait choices.
    god.species.traitIds = [];
    god.progressionStage = 'species_design';
  }

  god.activeDilemmaId = god.isHuman ? 'dc_dry_river' : god.activeDilemmaId;
  events.push({
    type: 'ORB_BONDED',
    godId: god.id,
    message: `${god.name} bonded with ${orb.name} and became a Creator!`,
    reason,
  });
  addChronicle(state, 'orb', `${god.name} bonded with ${orb.name}.`, { reason });
}

function releaseOrbToHiding(
  state: GameState,
  god: GodState,
  orb: OrbState,
  reason: string,
  events: GameEvent[],
): void {
  const clock = getClockParts(state.totalMinutes);
  if (god.progressionStage === 'early_civilization' && god.species) {
    orb.speciesSnapshot = structuredClone(god.species);
    if (god.people) orb.peopleSnapshot = structuredClone(god.people);
    orb.carriesSpecies = true;
  }
  orb.status = 'hidden';
  orb.holderGodId = null;
  orb.siteFound = false;
  orb.finderGodId = null;
  orb.clueRevealed = true; // clues appear to all [PLAN v7]
  const open = orb.pastHolders.find((h) => h.toDay === null);
  if (open) {
    open.toDay = clock.day;
    open.reason = reason;
  }
  god.bondedOrbId = null;
  god.isCreator = false;
  god.progressionStage = 'godling_explore';
  god.people = null;
  god.species = null;
  god.activeDilemmaId = null;
  god.creatorBondedDay = null;
  god.hasRemnantFaith = true; // [PLAN v7] +3 Aether/day until bonded again
  god.lostOrbOnce = true;
  god.orbsHeldCount = Math.max(0, god.orbsHeldCount - 1);
  addChronicle(state, 'orb', `${orb.name} returned to hiding with its species.`, { reason });
  events.push({ type: 'ORB_RELEASED', godId: god.id, message: `${orb.name} returned to hiding. Remnant Faith grants +3 Aether/day.` });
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
    finderPayout: 0,
    refunds: {},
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
  const totalsByGod: Record<string, number> = {};

  for (const b of roundBids) {
    const alliesTotal = Object.values(b.alliedAmounts).reduce((acc, v) => acc + v, 0);
    totalsByGod[b.godId] = (totalsByGod[b.godId] ?? 0) + b.amount + alliesTotal + b.helperAmount;
  }

  const leaders = Object.entries(totalsByGod).sort((a, b) => b[1] - a[1]);
  const leaderGodId = leaders.length > 0 ? leaders[0][0] : null;
  const leaderLine = leaderGodId ? getAiTemplate(leaderGodId)?.lines.bid : undefined;
  contest.roundResults.push({
    round: contest.round,
    totalsByGod,
    leaderGodId,
    note: leaderGodId
      ? `Round ${contest.round}: ${state.gods[leaderGodId].name} led with ${totalsByGod[leaderGodId]} Aether.${leaderLine ? ` ${leaderLine}` : ''}`
      : `Round ${contest.round} saw no bids.`,
  });

  if (contest.round >= GAME_CONFIG.contestRounds) {
    // Sum totals across ALL 3 rounds [PLAN v7]
    const grandTotals: Record<string, number> = {};
    for (const b of contest.bids) {
      const alliesTotal = Object.values(b.alliedAmounts).reduce((acc, v) => acc + v, 0);
      grandTotals[b.godId] = (grandTotals[b.godId] ?? 0) + b.amount + alliesTotal + b.helperAmount;
    }

    const candidates = Object.keys(grandTotals);
    if (candidates.length === 0) {
      // If nobody challenges a Godling finder, the finder bonds when the window ends [PLAN v7]
      const f = orb.finderGodId ? state.gods[orb.finderGodId] : null;
      if (f && !f.isCreator && contest.day >= f.weakenedUntilDay && contest.day >= f.creatorCooldownUntilDay) {
        contest.winnerGodId = f.id;
        contest.active = false;
        state.lastContestResult = contest;
        state.activeContest = null;
        bondOrbToGod(state, orb, f, 'Unchallenged Godling finder.', events);
        return;
      }
      orb.status = 'hidden';
      contest.active = false;
      state.lastContestResult = contest;
      state.activeContest = null;
      addChronicle(state, 'contest', `${orb.name} drew no claims and stays free until the next Orb Hour.`);
      return;
    }

    const topScore = Math.max(...candidates.map((id) => grandTotals[id]));
    const tied = candidates.filter((id) => grandTotals[id] === topScore);
    let winnerId: string;
    if (tied.length > 1) {
      // [PLAN v7] Tie settled by RANDOM DRAW
      const draw = pickOne(state.rng, tied);
      state.rng = draw.rng;
      winnerId = draw.value;
    } else {
      winnerId = tied[0];
    }

    // Refunds: winning side pays in full; losing sides and their allied Godlings get half back [PLAN v7]
    const refunds: Record<string, number> = {};
    const refundTo = (id: string, spent: number) => {
      const refund = Math.floor(spent * GAME_CONFIG.runnerUpRefundRate);
      if (refund <= 0) return;
      const g = state.gods[id];
      if (!g) return;
      g.aether = clamp(g.aether + refund, 0, GAME_CONFIG.aetherCap);
      refunds[id] = (refunds[id] ?? 0) + refund;
    };
    const losingLeaders = new Set(candidates.filter((id) => id !== winnerId));
    for (const godId of losingLeaders) {
      refundTo(godId, contest.bids.filter((b) => b.godId === godId).reduce((acc, b) => acc + b.amount, 0));
    }
    for (const b of contest.bids) {
      if (!losingLeaders.has(b.godId)) continue;
      for (const [allyId, allyAmount] of Object.entries(b.alliedAmounts)) {
        refundTo(allyId, allyAmount);
      }
    }

    // [PLAN v7] A finder who loses receives 20 of the winner's payment
    let finderPayout = 0;
    if (orb.finderGodId && orb.finderGodId !== winnerId) {
      finderPayout = Math.min(GAME_CONFIG.losingFinderShare, grandTotals[winnerId]);
      const finder = state.gods[orb.finderGodId];
      if (finder) {
        finder.aether = clamp(finder.aether + finderPayout, 0, GAME_CONFIG.aetherCap);
        addChronicle(state, 'contest', `${finder.name} (losing finder) received ${finderPayout} Aether from the winner's payment.`);
      }
    }

    contest.winnerGodId = winnerId;
    if (orb.finderGodId && orb.finderGodId !== winnerId) {
      const finder = state.gods[orb.finderGodId];
      if (finder && !finder.isCreator) finder.progressionStage = 'godling_explore';
    }
    contest.refunds = refunds;
    contest.finderPayout = finderPayout;
    contest.active = false;
    state.lastContestResult = contest;
    state.activeContest = null;

    bondOrbToGod(
      state,
      orb,
      state.gods[winnerId],
      `Won Orb Hour contest (total ${grandTotals[winnerId]} Aether${tied.length > 1 ? ', tie broken by random draw' : ''}).`,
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

function resolveWarRound(state: GameState, war: WarState, events: GameEvent[]): void {
  const att = state.gods[war.attackerId];
  const def = state.gods[war.defenderId];
  const day = getClockParts(state.totalMinutes).day;
  let a = war.pendingA ?? 0;
  let d = war.pendingD ?? 0;
  // Automatic defence for a player who has not bid: an even share of what is left.
  if (d === 0) {
    d = Math.floor(Math.min(def.aether, GAME_CONFIG.warMaxSpendPerSide - war.defenderSpent) / (GAME_CONFIG.warRounds - war.currentRound + 1));
    def.aether -= d;
  }
  const bonus = (x: GodState, y: GodState, bid: number) => (bid > 0 && DOMAIN_COUNTERS[x.domain] === y.domain ? GAME_CONFIG.domainCounterWarBonus : 0);
  const helperA = a > 0 ? (war.attackerHelperAmount ?? 0) : 0;
  const helperD = d > 0 ? (war.defenderHelperAmount ?? 0) : 0;
  const ae = a + bonus(att, def, a) + helperA;
  const de = d + bonus(def, att, d) + helperD;
  const roundWinner = ae > de ? att : def;
  if (roundWinner === att) war.attackerWins += 1;
  else war.defenderWins += 1;
  war.attackerSpent += a;
  war.defenderSpent += d;
  war.pendingA = 0;
  war.pendingD = 0;
  war.rounds.push({
    round: war.currentRound,
    attackerBid: a,
    defenderBid: d,
    attackerEffective: ae,
    defenderEffective: de,
    winnerId: roundWinner.id,
    note: `${roundWinner.name} took Round ${war.currentRound} (${ae} vs ${de}${helperA || helperD ? `, helpers +${roundWinner === att ? helperA : helperD}` : ''}).`,
  });
  events.push({ type: 'WAR_ROUND', message: war.rounds[war.rounds.length - 1].note });
  if (war.currentRound < GAME_CONFIG.warRounds && war.attackerWins < 2 && war.defenderWins < 2) {
    war.currentRound += 1;
    war.nextRoundTotalMinutes += GAME_CONFIG.warRoundIntervalHours * 60;
    return;
  }
  war.active = false;
  const attackerWon = war.attackerWins > war.defenderWins;
  const winner = attackerWon ? att : def;
  const loser = attackerWon ? def : att;
  war.winnerId = winner.id;
  winner.warsWon += 1;
  loser.aether = Math.floor(loser.aether / 2);
  loser.weakenedUntilDay = day + GAME_CONFIG.warDefeatWeakenedDays;
  const loserSideIds = attackerWon ? [def.id, ...war.defenderAllies] : [att.id, ...war.attackerAllies];
  const losers = loserSideIds.map((id) => state.gods[id]).filter(Boolean);
  for (const g of losers) {
    g.lockedAbilityId = g.domain === 'water' ? 'w_rain' : g.domain === 'fire' ? 'f_warmth' : 's_discover';
    g.lockedAbilityUntilDay = day + (g.isCreator ? GAME_CONFIG.warDefeatWeakenedDays : GAME_CONFIG.warGodlingLossLockDays);
  }
  const free = (god: GodState) => {
    const orb = god.bondedOrbId ? state.orbs[god.bondedOrbId] : null;
    if (!orb) return;
    releaseOrbToHiding(state, god, orb, 'Lost in war.', events);
    orb.siteFound = true; // goes to the next Orb Hour
  };
  let stakeNote = '';
  if (war.stake === 'orb') {
    if (!attackerWon) {
      free(att);
      stakeNote = `${att.name} lost their own Orb; it returns to the next Orb Hour.`;
    } else if (att.isCreator) {
      free(def);
      stakeNote = `${def.name}'s Orb is torn free and will be contested among Godlings at the next Orb Hour.`;
    } else if (def.bondedOrbId) {
      const beneficiary = state.gods[war.beneficiaryId ?? att.id] ?? att;
      const orb = state.orbs[def.bondedOrbId];
      releaseOrbToHiding(state, def, orb, 'Lost in war.', events);
      bondOrbToGod(state, orb, beneficiary, 'Won by a Godling war band.', events);
      stakeNote = `${beneficiary.name}, named before the war, bonded with ${orb.name}.`;
    }
  } else if (war.stake === 'territory') {
    war.territoryUntilDay = day + 7;
    if (loser.people) {
      loser.people.food = clamp(loser.people.food - 8, 0, 100);
      loser.people.trust = clamp(loser.people.trust - 5 * getTraitEffects(loser.species, loser.people.food, getClockParts(state.totalMinutes).age).trustLossMult, 0, 100);
      loser.people.lastReactionReason = 'The border fields were lost in war. Food stores and trust fell.';
    }
    if (winner.people) {
      winner.people.food = clamp(winner.people.food + 3, 0, 100);
      winner.people.cooperation = clamp(winner.people.cooperation + 2, 0, 100);
    }
    stakeNote = `${winner.name} takes 7 days of border territory: ${loser.name} loses 3 Food/day and ${winner.name} gains 2 Food/day.`;
  } else if (war.stake === 'research') {
    war.researchUntilDay = day + 7;
    if (loser.people) {
      loser.people.knowledge = clamp(loser.people.knowledge - 8, 0, 100);
      loser.people.lastReactionReason = 'The archives were opened to the enemy. Knowledge fell.';
    }
    if (winner.people) winner.people.knowledge = clamp(winner.people.knowledge + 6, 0, 100);
    stakeNote = `${winner.name} wins 7 days of research access: ${loser.name} loses 3 Knowledge/day and ${winner.name} gains 2 Knowledge/day.`;
  } else if (war.stake === 'tribute' && attackerWon) {
    war.tributeUntilDay = day + 7;
    stakeNote = `${winner.name} collects 5 Aether/day in tribute for 7 days.`;
  }
  if (stakeNote) {
    events.push({ type: 'WAR_STAKE', message: stakeNote });
    war.rounds[war.rounds.length - 1].note += ` ${stakeNote}`;
  }
  addChronicle(state, 'war', `${winner.name} defeated ${loser.name}. ${stakeNote}`.trim());
}

function finalizeSeason(state: GameState, events: GameEvent[]): void {
  if (state.seasonEnded) return;
  state.seasonEnded = true;
  const gods = state.godOrder.map((id) => state.gods[id]);

  const awardTop = (scoreFn: (g: GodState) => number, reasonFn: (g: GodState) => string, minPositive = false) => {
    const scores = gods.map((g) => ({ g, s: scoreFn(g) }));
    const max = Math.max(...scores.map((x) => x.s));
    if (minPositive && max <= 0) return [];
    return scores
      .filter((x) => x.s === max)
      .map((x) => ({ godId: x.g.id, godName: x.g.name, reason: reasonFn(x.g) }));
  };

  state.seasonTitles = {
    most_crises: awardTop(
      (g) => g.people?.crisesSurvived ?? 0,
      (g) => `${g.people?.crisesSurvived ?? 0} crisis(es) survived.`,
      true,
    ),
    most_pacts: awardTop(
      (g) => g.pactsKept - g.pactsBroken,
      (g) => `${g.pactsKept} kept, ${g.pactsBroken} broken.`,
      true,
    ),
    most_explored: awardTop(
      (g) => g.sitesExploredCount,
      (g) => `${g.sitesExploredCount} sites explored.`,
      true,
    ),
    best_comeback: awardTop(
      (g) => (g.comebackAfterLoss ? g.orbsHeldCount : 0),
      () => 'Lost an Orb and returned as a Creator.',
      true,
    ),
    longest_orb: awardTop(
      (g) => g.longestOrbHoldDays,
      (g) => `Held an Orb for ${g.longestOrbHoldDays} day(s).`,
      true,
    ),
  };

  for (const [titleKey, awards] of Object.entries(state.seasonTitles)) {
    for (const a of awards) {
      const g = state.gods[a.godId];
      if (g && !g.titles.includes(titleKey)) g.titles.push(titleKey);
    }
  }

  events.push({ type: 'SEASON_ENDED', message: 'The six-week season has ended. Plan v7 titles have been inscribed.' });
  addChronicle(state, 'season', 'Season ended after 42 days. Final titles awarded in the Chronicle.');
}

function tickHour(state: GameState, events: GameEvent[], protectedGodId?: string): void {
  const clock = getClockParts(state.totalMinutes);
  for (const godId of state.godOrder) {
    const god = state.gods[godId];
    const protectedLeave =
      god.protectedLeaveUntilDay !== null &&
      clock.day >= (god.protectedLeaveScheduledDay ?? clock.day) &&
      clock.day <= god.protectedLeaveUntilDay;
    // A player who is actively resting, bidding in a war/contest or using developer skips is not "away".
    const activeProtected = godId === protectedGodId;

    if (!protectedLeave && !activeProtected) {
      god.hoursSinceLastAction += 1;
    }

    // Only Creators have a people! Godlings have null.
    const p = god.people;
    if (!p) continue;

    const band = getTrustBand(p.trust);
    const fx = getTraitEffects(god.species, p.food, clock.age);
    const eco: EcologyState = p.ecology ?? (p.ecology = createEcology(false));
    const riverFlowing = Object.values(state.sites).some((s) => s.riverRefilled);
    const directionActive = band !== 'Hostile';
    const capacity = Math.max(90, 180 + eco.producers * 1.1 + p.knowledge * 0.55 + p.cooperation * 0.35);
    const crowding = p.population / capacity;

    // Food is produced by the land and consumed by every mouth. No free ceiling.
    let foodYield =
      0.62 +
      eco.producers * 0.015 +
      eco.recyclers * 0.003 -
      eco.disease * 0.01 +
      fx.foodProduction +
      (riverFlowing ? 0.18 : -0.12);

    if (directionActive) {
      if (p.ageDirection === 'grow') {
        foodYield += 0.4;
      } else if (p.ageDirection === 'learn') {
        p.knowledge += 0.85 + fx.knowledgeRate;
        p.food -= 0.12;
        p.cooperation -= 0.03;
      } else if (p.ageDirection === 'defend') {
        p.cooperation += 0.8 + fx.cooperationRate;
        p.knowledge -= 0.06;
        eco.producers -= 0.15;
      } else {
        p.knowledge += 0.5 + fx.knowledgeRate * 0.7;
        p.cooperation += 0.12;
        p.food -= 0.08;
      }
    } else if (p.lastReactionReason.indexOf('refuse your Age direction') === -1) {
      p.lastReactionReason = `Trust is Hostile (${p.trust}); the people refuse your Age direction and follow their own council.`;
    }

    // Passive trait effects act every hour, strengths and drawbacks alike.
    p.knowledge += fx.knowledgeRate * 0.35;
    p.cooperation += fx.cooperationRate * 0.35 - eco.disease * 0.0015;

    // Crowding damages the soil and speeds disease. This is how overshoot becomes a crash.
    if (crowding > 1) {
      foodYield -= (crowding - 1) * 2.2;
      eco.disease += (crowding - 1) * 0.22;
    }

    // Ecology: producers feed grazers, grazers feed predators, recyclers return waste, disease follows crowding.
    eco.producers +=
      (riverFlowing ? 0.18 : -0.1) +
      (eco.recyclers - 45) * 0.004 -
      (eco.grazers - 45) * 0.008 -
      eco.disease * 0.012 -
      (p.ageDirection === 'grow' && directionActive ? 0.025 : 0);
    eco.grazers += (eco.producers - 50) * 0.012 + (p.food - 50) * 0.004 - eco.predators * 0.01;
    eco.predators += (eco.grazers - 45) * 0.008;
    eco.recyclers += (100 - p.food) * 0.002 + (eco.predators - 34) * 0.006 - 0.02;
    eco.disease +=
      (crowding - 0.82) * 0.12 +
      (p.food < 22 ? 0.25 : 0) -
      (p.knowledge > 60 ? 0.055 : 0) -
      0.03;
    eco.producers = clampStat(eco.producers, 0, 96);
    eco.grazers = clampStat(eco.grazers, 0, 96);
    eco.predators = clampStat(eco.predators, 0, 96);
    eco.recyclers = clampStat(eco.recyclers, 0, 96);
    eco.disease = clampStat(eco.disease, 0, 96);

    const foodNeed = Math.max(0.35, (p.population / 200) * 1.35 * fx.foodNeedMult);
    p.food += foodYield - foodNeed;

    // Spoilage, forgetting and quarrels pull high stats down, so no meter sits at 100.
    p.food -= p.food > 80 ? (p.food - 80) * 0.035 : 0.04;
    p.knowledge -= p.knowledge > 85 ? (p.knowledge - 85) * 0.025 : 0.04;
    p.cooperation -= p.cooperation > 88 ? (p.cooperation - 88) * 0.025 : 0.035;

    let popNext = p.population;
    const netFood = foodYield - foodNeed;
    const enoughFood = p.food > 42 && netFood > 0.05;
    const shortage = p.food < 28 || netFood < -0.9;
    if (enoughFood) {
      const throttle = Math.max(0, Math.min(1, 1.32 - crowding));
      const morale = band === 'Devoted' ? 1.1 : band === 'Hostile' ? 0.8 : 1;
      popNext += 1.55 * (0.55 + p.food / 220) * throttle * fx.growthMult * morale;
    }
    if (shortage) {
      const hunger = p.food < 12 ? 2.8 : 1.7;
      const loss = hunger * (1 + Math.max(0, crowding - 1) * 1.6) * fx.crisisLossMult * (p.proxy?.rejected ? 1.15 : 1);
      popNext -= loss;
      p.trust -= 0.06 * fx.trustLossMult * (directionActive ? 1 : 0.5);
      if (p.food < 12) {
        p.lastReactionReason = 'Granaries are nearly empty. Hunger is turning to anger.';
      } else if (p.lastReactionReason.indexOf('Hunger') === -1) {
        p.lastReactionReason = 'Food is short. Families are watching the stores and asking why.';
      }
    }
    popNext = clamp(popNext, GAME_CONFIG.peoplePopMin, GAME_CONFIG.peoplePopMax);

    // Being away protects against losing more than a quarter per Age, starvation included.
    const absent = !protectedLeave && !activeProtected && god.hoursSinceLastAction >= 48;
    if (absent) {
      const ageStart = p.ageStartPopulation || p.population;
      const floor = Math.max(
        GAME_CONFIG.peoplePopMin,
        Math.ceil(ageStart * (1 - GAME_CONFIG.absenceMaxPopLossFractionPerAge)),
      );
      if (popNext < floor) popNext = floor;
      if (popNext < p.population) {
        const cap = Math.floor(ageStart * GAME_CONFIG.absenceMaxPopLossFractionPerAge);
        p.absencePopLostThisAge = Math.min(cap, (p.absencePopLostThisAge ?? 0) + (p.population - popNext));
      }
      // After 7 real days away, the Orb returns to hiding [PLAN v7].
      if (god.hoursSinceLastAction >= GAME_CONFIG.absenceOrbReleaseDays * 24 && god.bondedOrbId) {
        const orb = state.orbs[god.bondedOrbId];
        releaseOrbToHiding(state, god, orb, 'Returned to hiding after 7 days away.', events);
        const used = Object.values(state.orbs).map((o) => o.siteId);
        const available = Object.keys(state.sites).filter((id) => !used.includes(id));
        if (available.length > 0) {
          const spot = pickOne(state.rng, available);
          state.rng = spot.rng;
          state.sites[spot.value].exploredBy = [];
          orb.siteId = spot.value;
          orb.clueSiteIds = [spot.value];
        }
      }
    }
    p.population = popNext;
    p.food = clamp(p.food, 0, 100);
    p.knowledge = clamp(p.knowledge, 0, 100);
    p.cooperation = clamp(p.cooperation, 0, 100);
    p.trust = clamp(p.trust, 0, 100);

    // Progress is held back by whichever need is scarcest.
    const lowest = Math.min(p.food, p.knowledge, p.cooperation);
    p.progress += (lowest > 15 ? lowest / GAME_CONFIG.peopleProgressDivisor : 0) * 0.55;

    p.mood = getMoodFromStats(p);
  }
}

function wardActive(god: GodState, ward: string, day: number): boolean {
  if (!god.wards.includes(ward)) return false;
  const until = god.wardExpiresDay?.[ward];
  return until === undefined || day <= until;
}

function consumeWard(god: GodState, ward: string): void {
  god.wards = god.wards.filter((w) => w !== ward);
  if (god.wardExpiresDay) delete god.wardExpiresDay[ward];
}

function tickDay(state: GameState, events: GameEvent[]): void {
  const clock = getClockParts(state.totalMinutes);

  // Reveal scheduled Orb clues (Days 1, 2, 3, and 15)
  for (const orb of Object.values(state.orbs)) {
    if (!orb.clueRevealed && clock.day >= orb.clueDay) {
      orb.clueRevealed = true;
      addChronicle(state, 'orb', `New star-chart clue surfaced for ${orb.name} (Day ${clock.day}).`);
      events.push({ type: 'ORB_CLUE_REVEALED', message: `A clue for ${orb.name} appeared on the Atlas.` });
    }
    // [PLAN v7] Every Orb recharges 5 Spark per real day up to 100 in any state
    orb.spark = clamp(orb.spark + GAME_CONFIG.sparkRechargePerDay, 0, GAME_CONFIG.sparkMax);
  }

  // Expire pacts
  for (const pact of state.pacts) {
    if (pact.status === 'active' && clock.day >= pact.expiresDay) {
      pact.status = 'expired';
      state.gods[pact.proposerId].pactsKept += 1;
      state.gods[pact.targetId].pactsKept += 1;
      addChronicle(state, 'pact', `Pact (${pact.clause}) expired honored.`);
    }
  }

  for (const war of state.wars) {
    if ((war.tributeUntilDay ?? 0) >= clock.day) {
      const from = state.gods[war.defenderId];
      const paid = Math.min(GAME_CONFIG.warTributePerDay, from.aether);
      from.aether -= paid;
      state.gods[war.attackerId].aether = clamp(state.gods[war.attackerId].aether + paid, 0, GAME_CONFIG.aetherCap);
    }
    const warWinner = state.gods[war.winnerId ?? war.attackerId];
    const warLoser = state.gods[warWinner.id === war.attackerId ? war.defenderId : war.attackerId];
    if ((war.territoryUntilDay ?? 0) >= clock.day) {
      if (warLoser?.people) warLoser.people.food = clamp(warLoser.people.food - 3, 0, 100);
      if (warWinner?.people) warWinner.people.food = clamp(warWinner.people.food + 2, 0, 100);
    }
    if ((war.researchUntilDay ?? 0) >= clock.day) {
      if (warLoser?.people) warLoser.people.knowledge = clamp(warLoser.people.knowledge - 3, 0, 100);
      if (warWinner?.people) warWinner.people.knowledge = clamp(warWinner.people.knowledge + 2, 0, 100);
    }
  }

  // A healed river can flood. Calm a flood blocks it completely; Warn a people halves the loss.
  const riverFlowing = Object.values(state.sites).some((s) => s.riverRefilled);
  const floodRoll = nextInt(state.rng, 0, 99);
  state.rng = floodRoll.rng;
  if (riverFlowing && floodRoll.value < 18) {
    for (const godId of state.godOrder) {
      const god = state.gods[godId];
      const p = god.people;
      if (!p) continue;
      const fx = getTraitEffects(god.species, p.food, clock.age);
      if (wardActive(god, 'w_calm_flood', clock.day)) {
        consumeWard(god, 'w_calm_flood');
        p.food = clamp(p.food - 1 * fx.crisisLossMult, 0, 100);
        p.lastReactionReason = 'The river burst its bank, but your Calm a flood ward held. Only a little food washed away.';
        p.mood = getMoodFromStats(p);
        addChronicle(state, 'people', `${p.name} weathered a flood behind the Calm a flood ward.`, { reason: p.lastReactionReason });
      } else if (wardActive(god, 's_warn', clock.day)) {
        consumeWard(god, 's_warn');
        p.food = clamp(p.food - 4 * fx.crisisLossMult, 0, 100);
        p.cooperation = clamp(p.cooperation - 1, 0, 100);
        p.lastReactionReason = 'Your warning sent families uphill. The flood took some stores, but no lives.';
        p.mood = getMoodFromStats(p);
        addChronicle(state, 'people', `${p.name} escaped a flood because of your warning.`, { reason: p.lastReactionReason });
      } else {
        p.food = clamp(p.food - 8 * fx.crisisLossMult, 0, 100);
        p.trust = clamp(p.trust - 4 * fx.trustLossMult, 0, 100);
        p.cooperation = clamp(p.cooperation - 3, 0, 100);
        if (p.population > GAME_CONFIG.peoplePopMin) p.population -= 1;
        p.lastReactionReason = 'The river flooded the lower huts. Food, trust and cooperation fell because no ward or warning was ready.';
        p.mood = getMoodFromStats(p);
        addChronicle(state, 'people', `Floodwater struck ${p.name}.`, { reason: p.lastReactionReason });
      }
    }
  }

  // Daily god income & upkeep [PLAN v7]
  for (const godId of state.godOrder) {
    const god = state.gods[godId];
    god.aetherReceivedToday = 0;
    god.deedsAetherEarnedToday = 0;

    if (god.isCreator && god.people) {
      const trustBand = getTrustBand(god.people.trust);
      const beliefIncome =
        trustBand === 'Hostile'
          ? 0
          : trustBand === 'Wary'
            ? Math.floor(GAME_CONFIG.aetherCreatorBeliefCapPerDay / 2)
            : GAME_CONFIG.aetherCreatorBeliefCapPerDay;
      const net =
        GAME_CONFIG.aetherCreatorAutoPerDay +
        beliefIncome -
        GAME_CONFIG.aetherCreatorPeopleUpkeepPerDay; // 12 + (0..8) - 5 = 7..15/day
      god.aether = clamp(god.aether + net, 0, GAME_CONFIG.aetherCap);
      god.longestOrbHoldDays += 1;
    } else {
      // Godling gets 6/day automatically (+ up to 4 from deeds/pacts/discoveries)
      const remnant = god.hasRemnantFaith ? GAME_CONFIG.remnantFaithAetherPerDay : 0;
      god.aether = clamp(
        god.aether + GAME_CONFIG.aetherGodlingAutoPerDay + remnant,
        0,
        GAME_CONFIG.aetherCap,
      );
    }

    // Reset absence cap and remember the population at the start of each Age.
    if (god.people && (clock.day - 1) % GAME_CONFIG.daysPerAge === 0) {
      god.people.absencePopLostThisAge = 0;
      god.people.ageStartPopulation = god.people.population;
    }

    // Complete pending species change after 1 Age, and show whether people welcome, fear or split over it.
    if (god.species?.pendingChange && clock.day >= god.species.pendingChange.completesDay) {
      const pc = god.species.pendingChange;
      if (pc.kind === 'small' && pc.softenedDrawback) {
        if (!god.species.softenedDrawbacks.includes(pc.softenedDrawback)) {
          god.species.softenedDrawbacks.push(pc.softenedDrawback);
        }
      } else {
        god.species.habitat = pc.targetHabitat;
        god.species.bodyPlan = pc.targetBodyPlan;
        god.species.traitIds = [...pc.targetTraits];
      }
      god.species.pendingChange = null;
      const p = god.people;
      if (p) {
        const reception =
          p.trust >= 65 || p.cooperation >= 60 ? 'welcomed' : p.trust < 40 || p.cooperation < 45 ? 'split' : 'feared';
        god.species.lastChangeReception = reception;
        if (reception === 'welcomed') {
          p.trust = clamp(p.trust + 4, 0, 100);
          p.cooperation = clamp(p.cooperation + 2, 0, 100);
          p.lastReactionReason = 'The newborns carry the change, and the village welcomes them with lanterns.';
        } else if (reception === 'split') {
          const leaving = Math.max(GAME_CONFIG.peoplePopMin, Math.floor(p.population * 0.15));
          p.population = Math.max(GAME_CONFIG.peoplePopMin, p.population - leaving);
          p.trust = clamp(p.trust - 6, 0, 100);
          p.cooperation = clamp(p.cooperation - 6, 0, 100);
          p.lastReactionReason = `A minority of ${leaving} people rejected the change and split away from ${p.name}.`;
        } else {
          p.trust = clamp(p.trust - 2, 0, 100);
          p.cooperation = clamp(p.cooperation - 2, 0, 100);
          p.lastReactionReason = 'The change is feared. Parents hide the newborns indoors while elders argue.';
        }
        p.mood = getMoodFromStats(p);
      }
      addChronicle(state, 'creator', `${god.species.name} completed its evolutionary shift${p ? `; the people ${god.species.lastChangeReception} it` : ''}.`, {
        reason: p?.lastReactionReason,
      });
    }

    // Proxy daily trust, flaw, rejection and heir succession
    const proxy = god.people?.proxy;
    if (proxy && proxy.alive && !proxy.rejected && god.people) {
      proxy.ageDays += 1;
      if (god.people.trust < GAME_CONFIG.proxyRejectionTrustThreshold) {
        proxy.rejected = true;
        proxy.rejectionReason = `Trust fell below ${GAME_CONFIG.proxyRejectionTrustThreshold} (Hostile), so the people rejected ${proxy.name}.`;
        god.people.lastReactionReason = proxy.rejectionReason;
        addChronicle(state, 'people', `${proxy.name} was rejected by the people.`, { reason: proxy.rejectionReason });
      } else {
        const loyalty = Math.max(1, Math.min(5, proxy.loyalty ?? 3));
        const flawId = proxy.flaw ?? 'proud';
        if (flawId === 'proud') god.people.cooperation = clamp(god.people.cooperation - 1, 0, 100);
        else if (flawId === 'greedy') god.people.food = clamp(god.people.food - 1, 0, 100);
        else if (flawId === 'timid') god.people.knowledge = clamp(god.people.knowledge - 1, 0, 100);
        else if (flawId === 'zealous') {
          god.people.trust = clamp(god.people.trust + 1, 0, 100);
          god.people.cooperation = clamp(god.people.cooperation - 1, 0, 100);
        }
        const trustGain = loyalty >= 4 ? 2 : loyalty <= 2 ? 0 : 1;
        god.people.trust = clamp(god.people.trust + trustGain, 0, 100);
        if (proxy.ageDays >= GAME_CONFIG.proxyMaxLifespanDays) {
          const oldName = proxy.name;
          proxy.name = proxy.heirName;
          proxy.heirName = `Heir of ${proxy.name.split(' ')[0]} · Day ${clock.day + GAME_CONFIG.proxyMaxLifespanDays}`;
          proxy.ageDays = 0;
          proxy.loyalty = clamp(loyalty + (clock.day % 2 === 0 ? 1 : -1), 1, 5);
          god.people.lastReactionReason = `${oldName} passed the office to ${proxy.name}, as named.`;
          addChronicle(state, 'people', `Proxy succession: ${proxy.name} took office from ${oldName}.`);
        }
      }
    }

    // Clear expired ability locks and expired wards
    if (god.lockedAbilityId && clock.day >= god.lockedAbilityUntilDay) {
      god.lockedAbilityId = null;
    }
    if (god.wards.length > 0) {
      god.wards = god.wards.filter((w) => wardActive(god, w, clock.day));
    }

    if (!god.activeDilemmaId) {
      pickNextDilemma(state, god);
    }
  }
}

function advanceTimeInternal(state: GameState, minutes: number, events: GameEvent[], protectedGodId?: string): void {
  const safeMinutes = Math.max(0, Math.floor(minutes));
  if (safeMinutes === 0 || state.seasonEnded) return;

  const endTotalMinutes = GAME_CONFIG.seasonDays * GAME_CONFIG.hoursPerDay * GAME_CONFIG.minutesPerHour;
  let remaining = Math.min(safeMinutes, Math.max(0, endTotalMinutes - state.totalMinutes));

  while (remaining > 0 && !state.seasonEnded) {
    const prevParts = getClockParts(state.totalMinutes);
    const step = Math.min(remaining, 10);
    state.totalMinutes += step;
    remaining -= step;
    const nextParts = getClockParts(state.totalMinutes);

    if (state.activeContest?.active) {
      state.activeContest.minutesLeftInRound -= step;
      if (state.activeContest.minutesLeftInRound <= 0) {
        resolveContestRound(state, events);
      }
    } else if (nextParts.inOrbHour && !prevParts.inOrbHour) {
      const candidate = Object.values(state.orbs).find((o) => o.status === 'hidden' && o.siteFound);
      if (candidate) startContestForOrb(state, candidate.id, events);
    }

    for (const war of state.wars) {
      if (war.active && state.totalMinutes >= war.nextRoundTotalMinutes) resolveWarRound(state, war, events);
    }

    if (Math.floor((state.totalMinutes - step) / 60) !== Math.floor(state.totalMinutes / 60)) {
      tickHour(state, events, protectedGodId);
    }

    if (nextParts.day > prevParts.day) {
      tickDay(state, events);
    }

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
  for (const god of Object.values(state.gods)) normalizeGod(god);

  if (command.type === 'START_GAME') {
    const fresh = createInitialState({
      seed: command.seed ?? prevState.seed,
      humanName: command.name,
      humanDomain: command.domain,
      started: true,
      startAsCreator: command.startAsCreator,
    });
    const human = fresh.gods[fresh.humanGodId];
    if (command.appearance) {
      human.appearance = command.appearance;
    }
    human.progressionStage = command.startAsCreator ? 'early_civilization' : 'godling_explore';
    if (!command.startAsCreator) {
      // Godlings begin with the wild-world hunt; they have no people or civilization dilemma yet.
      human.activeDilemmaId = null;
    }
    return {
      ok: true,
      state: fresh,
      events: [
        {
          type: 'GAME_STARTED',
          message: command.startAsCreator
            ? `You awaken as a ${command.domain} Creator.`
            : `${human.name} enters the solar system as a ${command.domain} Godling. Follow clues to find a Creator Orb.`,
        },
      ],
    };
  }

  if (command.type === 'SET_NAME') {
    const god = state.gods[command.godId];
    if (!god) return { ok: false, error: 'God not found.', state: prevState, events: [] };
    god.name = command.name.trim() || god.name;
    return { ok: true, state, events: [{ type: 'NAME_SET', message: `Name recorded as ${god.name}.` }] };
  }

  if (command.type === 'DISMISS_TUTORIAL') {
    state.tutorialDismissed = true;
    return { ok: true, state, events };
  }

  if (command.type === 'DEV_SET_SEED') {
    state.seed = command.seed;
    state.rng = createRng(command.seed);
    return { ok: true, state, events: [{ type: 'DEV_SEED_CHANGED', message: `Seed updated to ${command.seed}.` }] };
  }

  if (command.type === 'DEV_GRANT_AETHER') {
    const g = state.gods[command.godId];
    if (!g) return { ok: false, error: 'God not found.', state: prevState, events: [] };
    g.aether = clamp(g.aether + command.amount, 0, GAME_CONFIG.aetherCap);
    return { ok: true, state, events: [{ type: 'DEV_GRANT_AETHER', message: `Granted ${command.amount} Aether.` }] };
  }

  if (command.type === 'DEV_MAKE_CREATOR') {
    const g = state.gods[command.godId];
    if (!g || g.isCreator) return { ok: false, error: 'Already a Creator or not found.', state: prevState, events: [] };
    const freeOrb = Object.values(state.orbs).find((o) => !o.holderGodId);
    if (!freeOrb) return { ok: false, error: 'No free Orb available.', state: prevState, events: [] };
    bondOrbToGod(state, freeOrb, g, 'Promoted via developer panel.', events);
    g.activeDilemmaId = 'dc_dry_river';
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
    if (!a || !d || a.id === d.id) return { ok: false, error: 'Select two distinct gods.', state: prevState, events: [] };
    const war: WarState = {
      id: allocId(state, 'war'),
      attackerId: a.id,
      defenderId: d.id,
      attackerAllies: [],
      defenderAllies: [],
      stake: 'tribute',
      noticeEndsTotalMinutes: state.totalMinutes,
      nextRoundTotalMinutes: state.totalMinutes,
      attackerSpent: 0,
      defenderSpent: 0,
      currentRound: 1,
      rounds: [],
      attackerWins: 0,
      defenderWins: 0,
      active: true,
      winnerId: null,
      declaredDay: getClockParts(state.totalMinutes).day,
    };
    state.wars.unshift(war);
    return { ok: true, state, events: [{ type: 'WAR_DECLARED', message: `${a.name} challenged ${d.name} to war.` }] };
  }

  if (command.type === 'ADVANCE_TIME') {
    // When a player advances the clock on purpose (contest or war rounds), that is active play, not absence.
    advanceTimeInternal(state, command.minutes, events, command.active ? state.humanGodId : undefined);
    return { ok: true, state, events };
  }

  if (command.type === 'REST_UNTIL_ORB_HOUR') {
    if (state.activeContest?.active) {
      return { ok: false, error: 'An Orb Hour contest is already open. Place your bid.', state: prevState, events: [] };
    }
    const minuteOfDay = state.totalMinutes % (GAME_CONFIG.hoursPerDay * GAME_CONFIG.minutesPerHour);
    const orbStart = GAME_CONFIG.orbHourStartHourUtc * GAME_CONFIG.minutesPerHour;
    let wait = (orbStart - minuteOfDay + 1440) % 1440;
    if (wait === 0) wait = 1440;
    advanceTimeInternal(state, wait, events, state.humanGodId);
    if (events.length === 0) {
      events.push({ type: 'RESTED', message: `You rested ${Math.floor(wait / 60)}h until the next Orb Hour. Rest does not count as being away.` });
    }
    return { ok: true, state, events };
  }

  if (state.seasonEnded) {
    return { ok: false, error: 'The season has already ended.', state: prevState, events: [] };
  }

  const markActive = (godId: string) => {
    const g = state.gods[godId];
    if (g) g.hoursSinceLastAction = 0;
  };

  switch (command.type) {
    case 'SET_AGE_DIRECTION': {
      const god = state.gods[command.godId];
      if (!god || !god.people) {
        return { ok: false, error: 'Only Creators have a people to guide.', state: prevState, events: [] };
      }
      god.people.ageDirection = command.direction;
      markActive(god.id);
      const band = getTrustBand(god.people.trust);
      god.people.lastReactionReason =
        band === 'Hostile'
          ? `Trust is Hostile (${god.people.trust}), so they ignore the Age direction.`
          : `Set Age direction to ${command.direction}.`;
      return { ok: true, state, events: [{ type: 'AGE_DIRECTION_SET', message: god.people.lastReactionReason }] };
    }

    case 'APPOINT_PROXY': {
      const god = state.gods[command.godId];
      if (!god || !god.people) {
        return { ok: false, error: 'Only Creators can appoint a proxy.', state: prevState, events: [] };
      }
      if (god.aether < GAME_CONFIG.aetherAppointProxyCost) {
        return { ok: false, error: `Appointing a proxy costs ${GAME_CONFIG.aetherAppointProxyCost} Aether.`, state: prevState, events: [] };
      }
      god.aether -= GAME_CONFIG.aetherAppointProxyCost;
      const flaw = PROXY_FLAWS.find((f) => f.id === command.flaw) ?? PROXY_FLAWS[0];
      god.people.proxy = {
        name: command.name.trim() || 'High Scholar',
        heirName: command.heirName.trim() || 'Named Heir',
        ageDays: 0,
        alive: true,
        rejected: false,
        rejectionReason: null,
        loyalty: clamp(Math.floor(command.loyalty ?? 3), 1, 5),
        flaw: flaw.id,
      };
      god.people.lastReactionReason = `${god.people.proxy.name} takes office as proxy. Their ${flaw.label.toLowerCase()} flaw is known to all.`;
      markActive(god.id);
      addChronicle(state, 'people', `${god.name} appointed proxy ${god.people.proxy.name}.`);
      return { ok: true, state, events: [{ type: 'PROXY_APPOINTED', message: `Appointed ${god.people.proxy.name}.` }] };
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
          error: `Exploring costs ${GAME_CONFIG.aetherExploreCost} Aether (have ${god.aether}).`,
          state: prevState,
          events: [],
        };
      }
      god.aether -= GAME_CONFIG.aetherExploreCost;
      site.exploredBy.push(god.id);
      site.lastVisitedDay = getClockParts(state.totalMinutes).day;
      god.sitesExploredCount += 1;
      if (god.people) god.people.knowledge = clamp(god.people.knowledge + 4, 0, 100);
      else grantDeedAether(god, 2); // Godlings earn from discoveries [PLAN v7]
      markActive(god.id);

      let foundOrbMsg = '';
      for (const orb of Object.values(state.orbs)) {
        if (orb.clueSiteIds.includes(site.id) && !god.discoveredClues.includes(orb.id)) {
          god.discoveredClues.push(orb.id);
          // Wisdom can see the clue one hour early without revealing it to everyone.
          if (getClockParts(state.totalMinutes).day >= orb.clueDay) orb.clueRevealed = true;
          foundOrbMsg = ` Clue discovered for ${orb.name}!`;
        }
        if (orb.siteId === site.id && !orb.siteFound && orb.status !== 'bonded' && getClockParts(state.totalMinutes).day >= orb.clueDay) {
          orb.siteFound = true;
          orb.finderGodId = god.isCreator ? null : god.id;
          if (!god.isCreator) god.progressionStage = 'orb_contest';
          orb.clueRevealed = true;
          god.discoveredClues.push(orb.id);
          foundOrbMsg = ` You found ${orb.name}! Its location is revealed to everyone; it awaits the next Orb Hour contest.`;
          addChronicle(state, 'orb', `${god.name} discovered the resting site of ${orb.name}.`);
        }
      }

      events.push({ type: 'SITE_EXPLORED', godId: god.id, message: `Explored ${siteDef.name}.${foundOrbMsg}` });
      return { ok: true, state, events };
    }

    case 'RESOLVE_DILEMMA': {
      const god = state.gods[command.godId];
      const dilemma = DILEMMA_BY_ID[command.dilemmaId];
      if (!god || !dilemma) return { ok: false, error: 'Dilemma not found.', state: prevState, events: [] };
      const choice = dilemma.choices.find((c) => c.id === command.choiceId);
      if (!choice) return { ok: false, error: 'Invalid choice.', state: prevState, events: [] };

      if (choice.effects.aether) {
        if (choice.effects.aether < 0 && god.aether < Math.abs(choice.effects.aether)) {
          return { ok: false, error: 'Not enough Aether for this choice.', state: prevState, events: [] };
        }
        god.aether = clamp(god.aether + choice.effects.aether, 0, GAME_CONFIG.aetherCap);
      }

      if (god.people) {
        const p = god.people;
        if (choice.effects.food) p.food = clamp(p.food + choice.effects.food, 0, 100);
        if (choice.effects.knowledge) p.knowledge = clamp(p.knowledge + choice.effects.knowledge, 0, 100);
        if (choice.effects.cooperation) p.cooperation = clamp(p.cooperation + choice.effects.cooperation, 0, 100);
        if (choice.effects.trust) p.trust = clamp(p.trust + choice.effects.trust, 0, 100);
        if (choice.effects.population) p.population = clamp(p.population + choice.effects.population, GAME_CONFIG.peoplePopMin, GAME_CONFIG.peoplePopMax);
        p.mood = choice.moodIfChosen;
        p.lastReactionReason = choice.reasonText;
        p.crisesSurvived += 1;
      }

      god.dilemmasResolved.push(dilemma.id);
      pickNextDilemma(state, god);
      markActive(god.id);
      addChronicle(state, 'dilemma', `${god.name} resolved "${dilemma.title}": ${choice.label}.`, {
        reason: choice.reasonText,
      });
      events.push({ type: 'DILEMMA_RESOLVED', godId: god.id, message: choice.reasonText });
      return { ok: true, state, events };
    }

    case 'USE_ABILITY': {
      const god = state.gods[command.godId];
      const ability = ABILITY_BY_ID[command.abilityId];
      if (!god || !ability) return { ok: false, error: 'Ability not found.', state: prevState, events: [] };
      if (god.domain !== ability.domain) {
        return { ok: false, error: `Only ${ability.domain} gods can use ${ability.name}.`, state: prevState, events: [] };
      }
      const clock = getClockParts(state.totalMinutes);
      if (god.lockedAbilityId === ability.id && clock.day < god.lockedAbilityUntilDay) {
        return { ok: false, error: `${ability.name} is locked until Day ${god.lockedAbilityUntilDay}.`, state: prevState, events: [] };
      }
      if ((god.abilityCooldowns[ability.id] ?? 0) > clock.day) {
        return { ok: false, error: `${ability.name} is on cooldown until Day ${god.abilityCooldowns[ability.id]}.`, state: prevState, events: [] };
      }
      if (god.aether < ability.cost) {
        return { ok: false, error: `Miracles cost ${ability.cost} Aether (have ${god.aether}).`, state: prevState, events: [] };
      }
      if (ability.id === 'f_burn_barrier') {
        const wardTarget = command.targetGodId ? state.gods[command.targetGodId] : undefined;
        if (!wardTarget) {
          return { ok: false, error: 'Choose a rival with an active ward to burn.', state: prevState, events: [] };
        }
        if (wardTarget.wards.length === 0) {
          return { ok: false, error: `${wardTarget.name} has no active ward to burn.`, state: prevState, events: [] };
        }
      }

      god.aether -= ability.cost;
      god.abilityCooldowns[ability.id] = clock.day + 1;
      god.abilitiesUsed += 1;
      markActive(god.id);
      const pBefore = god.people
        ? {
            food: god.people.food,
            knowledge: god.people.knowledge,
            cooperation: god.people.cooperation,
            trust: god.people.trust,
          }
        : null;

      let outcome = ability.effectText;
      if (ability.id === 'w_rain') {
        for (const s of Object.values(state.sites)) {
          if (SITE_BY_ID[s.id]?.isRiverSite) {
            s.riverRefilled = true;
            s.plantsRecovered = true;
          }
        }
        if (state.sites.reed_village) state.sites.reed_village.emptyHutIndex = null;
        god.rainSceneCompleted = true;
        // The rain miracle directly answers the drought dilemma.
        if (god.activeDilemmaId === 'dc_dry_river') {
          god.dilemmasResolved.push('dc_dry_river');
          pickNextDilemma(state, god);
        }
        if (god.people) {
          god.people.food = clamp(god.people.food + 14, 0, 100);
          god.people.trust = clamp(god.people.trust + 6, 0, 100);
          god.people.knowledge = clamp(god.people.knowledge - 3, 0, 100);
          god.people.mood = 'hopeful';
          god.people.lastReactionReason = 'Rain filled the riverbed and restored the reeds. The High Scholar bows in relief.';
        } else {
          grantDeedAether(god, 2);
        }
        outcome = 'Rain fell in ink strokes. The river filled along its bed and plants recovered.';
      } else if (ability.id === 'w_calm_flood') {
        if (state.sites.reed_village) state.sites.reed_village.emptyHutIndex = null;
        if (!god.wards.includes('w_calm_flood')) god.wards.push('w_calm_flood');
        god.wardExpiresDay = god.wardExpiresDay ?? {};
        god.wardExpiresDay.w_calm_flood = clock.day + 3;
        if (god.people) {
          god.people.cooperation = clamp(god.people.cooperation + 8, 0, 100);
          god.people.knowledge = clamp(god.people.knowledge - 2, 0, 100);
          god.people.lastReactionReason = 'The flood ward is set for 3 days. The next flood will break against it.';
        } else grantDeedAether(god, 2);
        outcome = 'Flood ward set for 3 days. It will block the next flood completely.';
      } else if (ability.id === 'w_raise_current') {
        const hiddenOrb = Object.values(state.orbs).find((o) => o.status === 'hidden' && clock.day >= o.clueDay && !god.discoveredClues.includes(o.id));
        if (hiddenOrb) {
          god.discoveredClues.push(hiddenOrb.id);
        }
        if (god.people) god.people.food = clamp(god.people.food - 3, 0, 100);
        else grantDeedAether(god, 2);
      } else if (ability.id === 'f_warmth') {
        if (god.people) {
          god.people.food = clamp(god.people.food + 10, 0, 100);
          god.people.trust = clamp(god.people.trust + 5, 0, 100);
          god.people.cooperation = clamp(god.people.cooperation - 4, 0, 100);
        } else grantDeedAether(god, 2);
      } else if (ability.id === 'f_shape_metal') {
        if (god.people) {
          god.people.knowledge = clamp(god.people.knowledge + 12, 0, 100);
          god.people.food = clamp(god.people.food - 4, 0, 100);
        } else grantDeedAether(god, 2);
      } else if (ability.id === 'f_burn_barrier') {
        const target = command.targetGodId ? state.gods[command.targetGodId] : undefined;
        if (target) {
          const burned = target.wards.length;
          target.wards = [];
          target.wardExpiresDay = {};
          outcome = `${target.name}'s ${burned} ward(s) burned away. Frightened witnesses lowered their trust in you by 4.`;
        }
        if (god.people) god.people.trust = clamp(god.people.trust - 4, 0, 100);
        else grantDeedAether(god, 2);
      } else if (ability.id === 's_discover') {
        if (god.people) {
          god.people.knowledge = clamp(god.people.knowledge + 14, 0, 100);
          god.people.food = clamp(god.people.food - 3, 0, 100);
        } else grantDeedAether(god, 2);
      } else if (ability.id === 's_read_ruin') {
        const hiddenOrb = Object.values(state.orbs).find((o) => o.status === 'hidden' && clock.day >= o.clueDay && !god.discoveredClues.includes(o.id));
        if (hiddenOrb) {
          god.discoveredClues.push(hiddenOrb.id);
        }
        if (god.people) god.people.cooperation = clamp(god.people.cooperation - 3, 0, 100);
        else grantDeedAether(god, 2);
      } else if (ability.id === 's_warn') {
        if (!god.wards.includes('s_warn')) god.wards.push('s_warn');
        god.wardExpiresDay = god.wardExpiresDay ?? {};
        god.wardExpiresDay.s_warn = clock.day + 3;
        if (god.people) {
          god.people.cooperation = clamp(god.people.cooperation + 10, 0, 100);
          god.people.trust = clamp(god.people.trust + 6, 0, 100);
          god.people.knowledge = clamp(god.people.knowledge - 3, 0, 100);
          god.people.lastReactionReason = 'The warning is set for 3 days. It will halve the next flood loss and steady Cooperation.';
        } else grantDeedAether(god, 2);
        outcome = 'Warning set for 3 days. It will halve the next flood loss and spare the people’s trust.';
      }

      // Hostile people may refuse a kind miracle. The reason is always stated.
      const refusedAbilities = ['w_rain', 'w_calm_flood', 'f_warmth', 'f_shape_metal', 's_discover', 's_read_ruin', 's_warn'];
      if (pBefore && god.people && pBefore.trust < GAME_CONFIG.trustHostileBelow && refusedAbilities.includes(ability.id)) {
        const p = god.people;
        const keep = (now: number, was: number) => (now > was ? was + (now - was) * 0.5 : now);
        p.food = keep(p.food, pBefore.food);
        p.knowledge = keep(p.knowledge, pBefore.knowledge);
        p.cooperation = keep(p.cooperation, pBefore.cooperation);
        p.trust = keep(p.trust, pBefore.trust);
        p.lastReactionReason = `Trust is Hostile (${Math.round(pBefore.trust)}). The people refuse half of your help, yet the drawback still falls on them.`;
        p.mood = getMoodFromStats(p);
        outcome = `${outcome} Your people are Hostile and accept only half of the benefit; they say why: they no longer trust you.`;
      }

      addChronicle(state, 'ability', `${god.name} invoked ${ability.name}.`, { reason: outcome });
      events.push({ type: 'ABILITY_USED', godId: god.id, message: outcome });
      return { ok: true, state, events };
    }

    case 'PLACE_BID': {
      const contest = state.activeContest;
      const god = state.gods[command.godId];
      if (!god) return { ok: false, error: 'God not found.', state: prevState, events: [] };
      if (!contest || !contest.active) return { ok: false, error: 'No Orb Hour contest active.', state: prevState, events: [] };
      if (god.isCreator) {
        return { ok: false, error: 'Creators cannot own a second Orb or fight in contests [Plan v7].', state: prevState, events: [] };
      }
      const clock = getClockParts(state.totalMinutes);
      if (clock.day < god.weakenedUntilDay) {
        return { ok: false, error: 'Weakened gods cannot claim an Orb.', state: prevState, events: [] };
      }
      if (clock.day < god.creatorCooldownUntilDay) {
        return { ok: false, error: `In 7-day wait until Day ${god.creatorCooldownUntilDay}.`, state: prevState, events: [] };
      }
      if (clock.day < (god.lateJoinerWaitUntilDay ?? 0)) {
        return { ok: false, error: `Late joiners cannot back Orb claims until Day ${god.lateJoinerWaitUntilDay}.`, state: prevState, events: [] };
      }
      if (contest.bids.some((b) => b.round === contest.round && b.godId === god.id)) {
        return { ok: false, error: 'Already placed a secret bid this round.', state: prevState, events: [] };
      }
      const amt = Math.floor(command.amount);
      if (amt < GAME_CONFIG.minBidAether) {
        return { ok: false, error: `The smallest bid is ${GAME_CONFIG.minBidAether} Aether.`, state: prevState, events: [] };
      }

      // Allied Godlings: up to two other Godlings may add Aether to this claim.
      const myBids = contest.bids.filter((b) => b.godId === god.id);
      const priorAllies = new Set<string>();
      for (const b of myBids) {
        for (const allyId of b.alliedGodlingIds) priorAllies.add(allyId);
      }
      const requestedAllies = Array.from(new Set(command.alliedGodlingIds ?? [])).filter((id) => id !== god.id).slice(0, GAME_CONFIG.maxAlliedGodlingsPerClaim);
      const alliedAmounts: Record<string, number> = {};
      let allyTotal = 0;
      for (const allyId of requestedAllies) {
        const ally = state.gods[allyId];
        if (!ally) return { ok: false, error: 'Allied Godling not found.', state: prevState, events: [] };
        if (ally.isCreator) return { ok: false, error: `${ally.name} is a Creator and cannot back a claim.`, state: prevState, events: [] };
        if (clock.day < (ally.lateJoinerWaitUntilDay ?? 0)) {
          return { ok: false, error: `${ally.name} joined late and cannot back Orb claims until Day ${ally.lateJoinerWaitUntilDay}.`, state: prevState, events: [] };
        }
        const alreadyBacking =
          contest.bids.some(
            (b) =>
              b.godId === allyId ||
              (b.alliedGodlingIds.includes(allyId) && b.godId !== god.id),
          );
        if (alreadyBacking) return { ok: false, error: `${ally.name} already backs another claim. Each god backs only one claim at a time.`, state: prevState, events: [] };
        const allyAmt = Math.floor(command.alliedAmounts?.[allyId] ?? 0);
        if (allyAmt <= 0) continue;
        if (ally.aether < allyAmt) return { ok: false, error: `${ally.name} does not have ${allyAmt} Aether to add.`, state: prevState, events: [] };
        alliedAmounts[allyId] = allyAmt;
        allyTotal += allyAmt;
      }
      if (priorAllies.size + Object.keys(alliedAmounts).filter((id) => !priorAllies.has(id)).length > GAME_CONFIG.maxAlliedGodlingsPerClaim) {
        return { ok: false, error: `A claim may have at most ${GAME_CONFIG.maxAlliedGodlingsPerClaim} other Godlings behind it.`, state: prevState, events: [] };
      }

      let helperAmount = 0;
      let helperCreatorId: string | null = null;
      if (command.helperCreatorId && (command.helperAmount ?? 0) > 0) {
        const helper = state.gods[command.helperCreatorId];
        if (!helper || !helper.isCreator) {
          return { ok: false, error: 'Helper must be a Creator.', state: prevState, events: [] };
        }
        if (
          contest.bids.some(
            (b) =>
              (b.helperCreatorId === helper.id && b.godId !== god.id) ||
              (b.godId === god.id && b.helperCreatorId && b.helperCreatorId !== helper.id),
          )
        ) {
          return { ok: false, error: 'One Creator helper per claim, and one claim per helper.', state: prevState, events: [] };
        }
        const given = myBids.reduce((n, b) => n + b.helperAmount, 0);
        const hAmt = Math.max(0, Math.min(GAME_CONFIG.maxCreatorHelperAether - given, Math.floor(command.helperAmount ?? 0)));
        if (hAmt > 0) {
          if (helper.aether < hAmt) return { ok: false, error: `${helper.name} does not have ${hAmt} Aether to help.`, state: prevState, events: [] };
          helper.aether -= hAmt;
          helperAmount = hAmt;
          helperCreatorId = helper.id;
          markActive(helper.id);
        }
      }

      const alreadySpent = myBids.reduce(
        (acc, b) => acc + b.amount + Object.values(b.alliedAmounts).reduce((x, y) => x + y, 0) + b.helperAmount,
        0,
      );
      if (alreadySpent + amt + allyTotal + helperAmount > GAME_CONFIG.maxClaimSpendAether) {
        return {
          ok: false,
          error: `Claim can spend at most ${GAME_CONFIG.maxClaimSpendAether} Aether total, including allies and helpers.`,
          state: prevState,
          events: [],
        };
      }
      if (god.aether < amt) return { ok: false, error: `Insufficient Aether (have ${god.aether}).`, state: prevState, events: [] };

      god.aether -= amt;
      for (const [allyId, allyAmt] of Object.entries(alliedAmounts)) {
        state.gods[allyId].aether -= allyAmt;
        markActive(allyId);
      }
      contest.bids.push({
        godId: god.id,
        round: contest.round,
        amount: amt,
        alliedGodlingIds: Object.keys(alliedAmounts),
        alliedAmounts,
        helperCreatorId,
        helperAmount,
      });
      markActive(god.id);
      const extras = [
        allyTotal > 0 ? `${Object.keys(alliedAmounts).length} allied Godling(s) added ${allyTotal}` : '',
        helperAmount > 0 ? `${state.gods[helperCreatorId!].name} added ${helperAmount} as Creator helper` : '',
      ].filter(Boolean);
      return {
        ok: true,
        state,
        events: [
          {
            type: 'BID_PLACED',
            godId: god.id,
            message: `Secret bid of ${amt} Aether sealed for Round ${contest.round}${extras.length ? `; ${extras.join('; ')}` : ''}.`,
          },
        ],
      };
    }

    case 'CREATOR_DRAW_SPARK': {
      const god = state.gods[command.godId];
      const orb = state.orbs[command.orbId];
      if (!god || !god.isCreator || !god.bondedOrbId) {
        return { ok: false, error: 'Only Creators may draw Spark.', state: prevState, events: [] };
      }
      if (!orb || orb.status === 'bonded' || !orb.siteFound || orb.spark <= 0) {
        return { ok: false, error: 'Can only draw Spark from a free/found Orb.', state: prevState, events: [] };
      }
      if (orb.drawnByGodIds.includes(god.id)) {
        return { ok: false, error: 'Already drew Spark from this Orb this season (limit once per Orb).', state: prevState, events: [] };
      }
      const ownOrb = state.orbs[god.bondedOrbId];
      const drawn = Math.min(GAME_CONFIG.creatorDrawMaxSpark, orb.spark, GAME_CONFIG.sparkMax - ownOrb.spark);
      if (orb.peopleSnapshot) orb.peopleSnapshot.population = Math.max(GAME_CONFIG.peoplePopMin, Math.floor(orb.peopleSnapshot.population * 0.9));
      ownOrb.spark = clamp(ownOrb.spark + drawn, 0, GAME_CONFIG.sparkMax);
      orb.spark = Math.max(0, orb.spark - drawn);
      orb.drawnByGodIds.push(god.id);
      addChronicle(state, 'creator', `${god.name} drew ${drawn} Spark from ${orb.name}.`, {
        reason: 'Creator draw limit: 20 Spark once per Orb per season.',
      });
      return { ok: true, state, events: [{ type: 'SPARK_DRAWN', message: `Drew ${drawn} Spark into your Orb.` }] };
    }

    case 'GIVE_UP_ORB': {
      const god = state.gods[command.godId];
      const orb = state.orbs[command.orbId];
      if (!god || !orb || orb.holderGodId !== god.id) return { ok: false, error: 'You do not hold that Orb.', state: prevState, events: [] };
      if (isInActiveWar(state, god.id)) {
        return { ok: false, error: 'Giving up an Orb is not allowed once war is declared [Plan v7].', state: prevState, events: [] };
      }
      const clock = getClockParts(state.totalMinutes);
      releaseOrbToHiding(state, god, orb, 'Relinquished voluntarily (7-day wait).', events);
      orb.siteFound = true;
      god.creatorCooldownUntilDay = clock.day + GAME_CONFIG.creatorCooldownDays;
      return { ok: true, state, events };
    }


    case 'DESIGN_SPECIES': {
      const god = state.gods[command.godId];
      if (!god || !god.isCreator || !god.species) {
        return { ok: false, error: 'Only Creators who hold an Orb may design a species.', state: prevState, events: [] };
      }
      if (command.traitIds.length !== GAME_CONFIG.speciesTraitsInitial) {
        return { ok: false, error: `Pick exactly ${GAME_CONFIG.speciesTraitsInitial} traits.`, state: prevState, events: [] };
      }
      const unique = new Set(command.traitIds);
      if (unique.size !== GAME_CONFIG.speciesTraitsInitial) {
        return { ok: false, error: 'Traits must be distinct.', state: prevState, events: [] };
      }
      // [PLAN v7] Heat lover and Cold lover cannot be combined
      if (unique.has('heat_lover') && unique.has('cold_lover')) {
        return { ok: false, error: 'Heat lover and Cold lover cannot be combined [Plan v7].', state: prevState, events: [] };
      }
      for (const tid of command.traitIds) {
        const trait = TRAIT_BY_ID[tid];
        if (!trait) return { ok: false, error: `Unknown trait: ${tid}.`, state: prevState, events: [] };
        if (trait.allowedHabitats.length > 0 && !trait.allowedHabitats.includes(command.habitat)) {
          return { ok: false, error: `"${trait.name}" is restricted to: ${trait.allowedHabitats.join(', ')}.`, state: prevState, events: [] };
        }
      }
      if (god.progressionStage !== 'species_design') {
        return { ok: false, error: 'This species already lives. Change it with Spark.', state: prevState, events: [] };
      }
      god.species.name = command.name.trim() || god.species.name;
      god.species.habitat = command.habitat;
      god.species.bodyPlan = command.bodyPlan;
      god.species.traitIds = [...command.traitIds];
      if (god.bondedOrbId && state.orbs[god.bondedOrbId]) {
        const orb = state.orbs[god.bondedOrbId];
        orb.carriesSpecies = true;
        orb.speciesSnapshot = structuredClone(god.species);
      }
      const wasDesigning = god.progressionStage === 'species_design';
      god.progressionStage = 'early_civilization';
      if (god.people) {
        god.people.name = god.species.name;
      }
      if (wasDesigning) {
        addChronicle(
          state,
          'creator',
          `${god.name} founded the Early Civilization of the ${god.species.name} (${command.habitat} ${command.bodyPlan}).`,
        );
      }
      return {
        ok: true,
        state,
        events: [
          {
            type: 'SPECIES_DESIGNED',
            message: wasDesigning
              ? `${god.species.name} created! Early Civilization has begun.`
              : `${god.species.name} shaped.`,
          },
        ],
      };
    }

    case 'EVOLVE_SPECIES_SMALL': {
      const god = state.gods[command.godId];
      const orb = god?.bondedOrbId ? state.orbs[god.bondedOrbId] : null;
      if (!god || !god.species || !orb) return { ok: false, error: 'Creator Orb required.', state: prevState, events: [] };
      if (god.species.pendingChange) return { ok: false, error: 'A change is still spreading.', state: prevState, events: [] };
      if (!god.species.traitIds.includes(command.drawbackTraitId)) return { ok: false, error: 'Pick one of your traits.', state: prevState, events: [] };
      if (orb.spark < GAME_CONFIG.sparkSmallChangeCost) {
        return { ok: false, error: `Small change costs ${GAME_CONFIG.sparkSmallChangeCost} Spark (Orb has ${orb.spark}).`, state: prevState, events: [] };
      }
      const clock = getClockParts(state.totalMinutes);
      orb.spark -= GAME_CONFIG.sparkSmallChangeCost;
      god.species.pendingChange = {
        kind: 'small',
        targetHabitat: god.species.habitat,
        targetBodyPlan: god.species.bodyPlan,
        targetTraits: [...god.species.traitIds],
        softenedDrawback: command.drawbackTraitId,
        startedDay: clock.day,
        completesDay: clock.day + GAME_CONFIG.daysPerAge,
      };
      return { ok: true, state, events: [{ type: 'SPECIES_EVOLVE_SMALL', message: `Small change queued (completes Day ${clock.day + GAME_CONFIG.daysPerAge}).` }] };
    }

    case 'EVOLVE_SPECIES_MAJOR': {
      const god = state.gods[command.godId];
      const orb = god?.bondedOrbId ? state.orbs[god.bondedOrbId] : null;
      if (!god || !god.species || !orb) return { ok: false, error: 'Creator Orb required.', state: prevState, events: [] };
      if (god.species.pendingChange) return { ok: false, error: 'A change is still spreading.', state: prevState, events: [] };
      const t = TRAIT_BY_ID[command.newTraitId];
      if (!t || god.species.traitIds.includes(t.id) || (t.allowedHabitats.length > 0 && !t.allowedHabitats.includes(god.species.habitat)))
        return { ok: false, error: 'That trait does not suit this species.', state: prevState, events: [] };
      if (orb.spark < GAME_CONFIG.sparkMajorChangeCost) {
        return { ok: false, error: `Major change costs ${GAME_CONFIG.sparkMajorChangeCost} Spark (Orb has ${orb.spark}).`, state: prevState, events: [] };
      }
      const nextTraits = command.replaceTraitId
        ? god.species.traitIds.map((t) => (t === command.replaceTraitId ? command.newTraitId : t))
        : [...god.species.traitIds, command.newTraitId];
      if (nextTraits.length > GAME_CONFIG.speciesTraitsMax) {
        return { ok: false, error: `Species can have at most ${GAME_CONFIG.speciesTraitsMax} traits total [Plan v7].`, state: prevState, events: [] };
      }
      if (nextTraits.includes('heat_lover') && nextTraits.includes('cold_lover')) {
        return { ok: false, error: 'Heat lover and Cold lover cannot be combined [Plan v7].', state: prevState, events: [] };
      }
      const clock = getClockParts(state.totalMinutes);
      orb.spark -= GAME_CONFIG.sparkMajorChangeCost;
      god.species.pendingChange = {
        kind: 'major',
        targetHabitat: god.species.habitat,
        targetBodyPlan: god.species.bodyPlan,
        targetTraits: nextTraits,
        startedDay: clock.day,
        completesDay: clock.day + GAME_CONFIG.daysPerAge,
      };
      return { ok: true, state, events: [{ type: 'SPECIES_EVOLVE_MAJOR', message: `Major change queued (completes Day ${clock.day + GAME_CONFIG.daysPerAge}).` }] };
    }

    case 'TRANSFER_AETHER': {
      const from = state.gods[command.fromGodId];
      const to = state.gods[command.toGodId];
      if (!from || !to || from.id === to.id) return { ok: false, error: 'Invalid transfer target.', state: prevState, events: [] };
      const amt = Math.floor(command.amount);
      if (amt <= 0) return { ok: false, error: 'Transfer must be positive.', state: prevState, events: [] };
      if (to.aetherReceivedToday + amt > GAME_CONFIG.aetherReceiveMaxPerDay) {
        return { ok: false, error: `A god can receive at most ${GAME_CONFIG.aetherReceiveMaxPerDay} Aether/day [Plan v7].`, state: prevState, events: [] };
      }
      if (from.aether < amt) return { ok: false, error: `Insufficient Aether (have ${from.aether}).`, state: prevState, events: [] };
      from.aether -= amt;
      to.aetherReceivedToday += amt;
      to.aether = clamp(to.aether + amt, 0, GAME_CONFIG.aetherCap);
      return { ok: true, state, events: [{ type: 'AETHER_TRANSFERRED', message: `Sent ${amt} Aether to ${to.name}.` }] };
    }

    case 'PROPOSE_PACT': {
      const proposer = state.gods[command.proposerId];
      const target = state.gods[command.targetId];
      if (!proposer || !target || proposer.id === target.id) return { ok: false, error: 'Invalid pact partner.', state: prevState, events: [] };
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
      return { ok: true, state, events: [{ type: 'PACT_PROPOSED', message: `Pact proposed to ${target.name}.` }] };
    }

    case 'RESPOND_PACT': {
      const pact = state.pacts.find((p) => p.id === command.pactId);
      if (!pact || pact.status !== 'proposed' || pact.targetId !== command.godId) {
        return { ok: false, error: 'Pact cannot be answered.', state: prevState, events: [] };
      }
      pact.status = command.accept ? 'active' : 'declined';
      if (command.accept) {
        grantDeedAether(state.gods[pact.proposerId], 1);
        grantDeedAether(state.gods[pact.targetId], 1);
      }
      return { ok: true, state, events: [{ type: 'PACT_RESPONDED', message: `Pact ${pact.status}.` }] };
    }

    case 'LEAVE_PACT': {
      const pact = state.pacts.find((p) => p.id === command.pactId);
      if (!pact || pact.status !== 'active') return { ok: false, error: 'Pact is not active.', state: prevState, events: [] };
      pact.status = 'left';
      return { ok: true, state, events: [{ type: 'PACT_LEFT', message: 'Left pact cleanly.' }] };
    }

    case 'BREAK_PACT': {
      const pact = state.pacts.find((p) => p.id === command.pactId);
      const god = state.gods[command.godId];
      if (!pact || !god || pact.status !== 'active') return { ok: false, error: 'Pact is not active.', state: prevState, events: [] };
      pact.status = 'broken';
      god.pactsBroken += 1;
      god.aether = clamp(god.aether - GAME_CONFIG.pactBreakAetherPenalty, 0, GAME_CONFIG.aetherCap);
      if (god.people) god.people.trust = clamp(god.people.trust - GAME_CONFIG.pactBreakTrustPenalty, 0, 100);
      addChronicle(state, 'pact', `${god.name} broke the ${pact.clause} pact!`);
      return { ok: true, state, events: [{ type: 'PACT_BROKEN', message: 'Pact broken.' }] };
    }

    case 'SEND_MESSAGE': {
      const text = command.text.trim();
      if (!text) return { ok: false, error: 'Empty message.', state: prevState, events: [] };
      state.messages.unshift({
        id: allocId(state, 'msg'),
        fromGodId: command.fromGodId,
        toGodId: command.toGodId,
        day: getClockParts(state.totalMinutes).day,
        text: text.slice(0, 280),
        read: false,
      });
      return { ok: true, state, events: [{ type: 'MESSAGE_SENT', message: 'Message sent.' }] };
    }

    case 'DECLARE_WAR': {
      const a = state.gods[command.attackerId];
      const d = state.gods[command.defenderId];
      if (!a || !d || a.id === d.id) return { ok: false, error: 'Choose two distinct gods.', state: prevState, events: [] };
      const clock = getClockParts(state.totalMinutes);
      if (isInActiveWar(state, a.id) || isInActiveWar(state, d.id)) {
        return { ok: false, error: 'A god can only be in one war at a time [Plan v7].', state: prevState, events: [] };
      }
      if (clock.day < a.weakenedUntilDay || clock.day < d.weakenedUntilDay) {
        return { ok: false, error: 'Weakened gods cannot attack or be attacked [Plan v7].', state: prevState, events: [] };
      }
      if (d.creatorBondedDay !== null && clock.day < d.creatorBondedDay + GAME_CONFIG.warNewCreatorProtectionDays) {
        return { ok: false, error: 'Newly bonded Creator cannot be attacked for 3 days [Plan v7].', state: prevState, events: [] };
      }
      if (clock.day < d.lastAttackedDay + GAME_CONFIG.warAttackCooldownDays) {
        return { ok: false, error: 'A god can only be attacked once in 7 days [Plan v7].', state: prevState, events: [] };
      }
      if (a.aether < GAME_CONFIG.aetherDeclareWarCost) {
        return { ok: false, error: `Declaring war costs ${GAME_CONFIG.aetherDeclareWarCost} Aether [Plan v7].`, state: prevState, events: [] };
      }
      const truce = state.pacts.find(
        (p) =>
          p.status === 'active' &&
          p.clause === 'non_aggression' &&
          ((p.proposerId === a.id && p.targetId === d.id) || (p.proposerId === d.id && p.targetId === a.id)),
      );
      if (truce) return { ok: false, error: 'Active Truce blocks war.', state: prevState, events: [] };

      const allies = (command.allyIds ?? [])
        .filter((id) => id !== a.id && id !== d.id && state.gods[id] && !isInActiveWar(state, id))
        .slice(0, GAME_CONFIG.warMaxGodsPerSide - 1);
      let beneficiaryId: string | null = null;
      if (command.stake === 'orb') {
        if (!d.isCreator) return { ok: false, error: 'That god holds no Orb.', state: prevState, events: [] };
        const godlingAttackers = [a, ...allies.map((id) => state.gods[id])].filter((g) => !g.isCreator);
        if (godlingAttackers.length === 0) {
          // A lone Creator attacker stakes their own Orb.
        } else if (godlingAttackers.length < GAME_CONFIG.warMinimumGodlingAttackers) {
          return { ok: false, error: 'A Godling Orb war needs at least two Godlings on the attacking side.', state: prevState, events: [] };
        }
        if (!a.isCreator) {
          const named = command.beneficiaryId && (command.beneficiaryId === a.id || allies.includes(command.beneficiaryId))
            ? command.beneficiaryId
            : a.id;
          if (state.gods[named].isCreator) {
            return { ok: false, error: 'A Godling beneficiary must be named for a Godling Orb war.', state: prevState, events: [] };
          }
          beneficiaryId = named;
        }
      }
      let helperCreatorId: string | null = null;
      let helperAmount = 0;
      if (command.helperCreatorId && (command.helperAmount ?? 0) > 0) {
        const helper = state.gods[command.helperCreatorId];
        const hAmt = Math.floor(command.helperAmount ?? 0);
        if (!helper || !helper.isCreator) return { ok: false, error: 'A war helper must be a Creator.', state: prevState, events: [] };
        if (helper.id === a.id || helper.id === d.id || allies.includes(helper.id)) {
          return { ok: false, error: 'A Creator helper must stay outside the fighting sides.', state: prevState, events: [] };
        }
        if (hAmt < 1 || hAmt > GAME_CONFIG.warCreatorHelperMaxAether) return { ok: false, error: `A Creator helper gives 1–${GAME_CONFIG.warCreatorHelperMaxAether} Aether.`, state: prevState, events: [] };
        if (helper.aether < hAmt) return { ok: false, error: `${helper.name} does not have ${hAmt} Aether to give.`, state: prevState, events: [] };
        if (state.wars.some((w) => w.active && (w.attackerHelperId === helper.id || w.defenderHelperId === helper.id))) {
          return { ok: false, error: `${helper.name} already helps another war.`, state: prevState, events: [] };
        }
        helper.aether -= hAmt;
        helperCreatorId = helper.id;
        helperAmount = hAmt;
      }
      a.aether -= GAME_CONFIG.aetherDeclareWarCost;
      d.lastAttackedDay = clock.day;

      const war: WarState = {
        id: allocId(state, 'war'),
        attackerId: a.id,
        defenderId: d.id,
        attackerAllies: allies,
        defenderAllies: [],
        stake: command.stake,
        noticeEndsTotalMinutes: state.totalMinutes + GAME_CONFIG.warNoticeHours * 60,
        nextRoundTotalMinutes: state.totalMinutes + GAME_CONFIG.warNoticeHours * 60,
        attackerSpent: 0,
        defenderSpent: 0,
        currentRound: 1,
        rounds: [],
        attackerWins: 0,
        defenderWins: 0,
        active: true,
        winnerId: null,
        declaredDay: clock.day,
        attackerHelperId: helperCreatorId,
        attackerHelperAmount: helperAmount,
        defenderHelperId: null,
        defenderHelperAmount: 0,
        beneficiaryId,
      };
      state.wars.unshift(war);
      const allyNames = allies.map((id) => state.gods[id].name).join(', ');
      const helperName = helperCreatorId ? ` Helper: ${state.gods[helperCreatorId].name} (+${helperAmount}).` : '';
      const line = getAiTemplate(a.id)?.lines.attack;
      const msg = `${a.name} declared war on ${d.name} (stake: ${command.stake}, 48h notice).${allyNames ? ` Allies: ${allyNames}.` : ''}${helperName}${line ? ` ${line}` : ''}`;
      addChronicle(state, 'war', msg);
      return { ok: true, state, events: [{ type: 'WAR_DECLARED', message: msg }] };
    }

    case 'ASSIGN_WAR_HELPER': {
      const war = state.wars.find((w) => w.id === command.warId);
      if (!war || !war.active) return { ok: false, error: 'War not active.', state: prevState, events: [] };
      const leaderId = command.side === 'attacker' ? war.attackerId : war.defenderId;
      const helper = state.gods[command.helperCreatorId];
      if (command.godId !== leaderId && (!helper || command.godId !== helper.id)) {
        return { ok: false, error: 'Only that side’s leader or the offering Creator can set a helper.', state: prevState, events: [] };
      }
      const amt = Math.floor(command.amount);
      if (!helper || !helper.isCreator) return { ok: false, error: 'Choose a Creator helper.', state: prevState, events: [] };
      if ([war.attackerId, war.defenderId, ...war.attackerAllies, ...war.defenderAllies].includes(helper.id)) {
        return { ok: false, error: 'A helper must stay outside the fighting sides.', state: prevState, events: [] };
      }
      if (war.attackerHelperId || war.defenderHelperId) return { ok: false, error: 'This war already has a Creator helper.', state: prevState, events: [] };
      if (amt < 1 || amt > GAME_CONFIG.warCreatorHelperMaxAether) return { ok: false, error: `A Creator helper gives 1–${GAME_CONFIG.warCreatorHelperMaxAether} Aether.`, state: prevState, events: [] };
      if (helper.aether < amt) return { ok: false, error: `Insufficient Aether (have ${helper.aether}).`, state: prevState, events: [] };
      helper.aether -= amt;
      if (command.side === 'attacker') {
        war.attackerHelperId = helper.id;
        war.attackerHelperAmount = amt;
      } else {
        war.defenderHelperId = helper.id;
        war.defenderHelperAmount = amt;
      }
      addChronicle(state, 'war', `${helper.name} joined the war as a Creator helper for the ${command.side} (+${amt} per bidding round).`);
      return { ok: true, state, events: [{ type: 'WAR_HELPER_SET', message: `${helper.name} will add +${amt} whenever that side bids.` }] };
    }

    case 'DEV_START_DILEMMA': {
      const g = state.gods[command.godId];
      const d = DILEMMA_BY_ID[command.dilemmaId];
      if (!g || !d) return { ok: false, error: 'Dilemma not found.', state: prevState, events: [] };
      g.activeDilemmaId = d.id;
      g.dilemmasResolved = g.dilemmasResolved.filter((id) => id !== d.id);
      return { ok: true, state, events: [{ type: 'DILEMMA_STARTED', message: `Developer: ${d.title} started for ${g.name}.` }] };
    }

    case 'DEV_SKIP': {
      // Skip time without counting the developer as absent.
      const events: GameEvent[] = [];
      let remaining = Math.max(0, Math.floor(command.minutes));
      while (remaining > 0 && !state.seasonEnded) {
        const step = Math.min(1440, remaining);
        advanceTimeInternal(state, step, events, state.humanGodId);
        remaining -= step;
      }
      return { ok: true, state, events };
    }

    case 'DEV_UNLOCK': {
      const me = state.gods[state.humanGodId];
      me.aether = GAME_CONFIG.aetherCap;
      for (const orb of Object.values(state.orbs)) {
        orb.clueDay = 1;
        orb.clueRevealed = true;
        if (!me.discoveredClues.includes(orb.id)) me.discoveredClues.push(orb.id);
        if (orb.holderGodId === me.id) orb.spark = GAME_CONFIG.sparkMax;
      }
      // Finish any species change at once.
      const throughout = Object.values(state.gods);
      for (const g of throughout) {
        if (!g.species?.pendingChange) continue;
        const pc = g.species.pendingChange;
        if (pc.kind === 'small' && pc.softenedDrawback) {
          if (!g.species.softenedDrawbacks.includes(pc.softenedDrawback)) g.species.softenedDrawbacks.push(pc.softenedDrawback);
        } else {
          g.species.habitat = pc.targetHabitat;
          g.species.bodyPlan = pc.targetBodyPlan;
          g.species.traitIds = [...pc.targetTraits];
        }
        g.species.pendingChange = null;
      }
      for (const war of state.wars) if (war.active) war.nextRoundTotalMinutes = Math.min(war.nextRoundTotalMinutes, state.totalMinutes);
      const sparkNote = me.bondedOrbId ? 'Spark filled to 100.' : 'Spark fills only while you hold an Orb.';
      return { ok: true, state, events: [{ type: 'ORB_CLUE_REVEALED', message: `Developer: Aether filled, all clues revealed, species changes finished. ${sparkNote}` }] };
    }

    case 'PLACE_WAR_BID': {
      const war = state.wars.find((w) => w.id === command.warId);
      const god = state.gods[command.godId];
      if (!war || !war.active || !god) return { ok: false, error: 'War not active.', state: prevState, events: [] };
      const isAtt = war.attackerId === god.id || war.attackerAllies.includes(god.id);
      if (!isAtt && war.defenderId !== god.id && !war.defenderAllies.includes(god.id))
        return { ok: false, error: 'You are not part of this war.', state: prevState, events: [] };
      const amt = Math.floor(command.amount);
      const total = isAtt ? war.attackerSpent + (war.pendingA ?? 0) : war.defenderSpent + (war.pendingD ?? 0);
      if (!(amt > 0) || total + amt > GAME_CONFIG.warMaxSpendPerSide || god.aether < amt)
        return { ok: false, error: `Bid what you hold, up to ${GAME_CONFIG.warMaxSpendPerSide} Aether per side.`, state: prevState, events: [] };
      god.aether -= amt;
      if (isAtt) war.pendingA = (war.pendingA ?? 0) + amt;
      else war.pendingD = (war.pendingD ?? 0) + amt;
      markActive(god.id);
      return { ok: true, state, events: [{ type: 'WAR_BID_PLACED', message: `Secret war bid of ${amt} Aether placed.` }] };
    }

    case 'RESOLVE_WAR_ROUND': {
      const war = state.wars.find((w) => w.id === command.warId);
      if (!war || !war.active) return { ok: false, error: 'War not active.', state: prevState, events: [] };
      if (state.totalMinutes < war.nextRoundTotalMinutes)
        return { ok: false, error: 'This round has not ended yet.', state: prevState, events: [] };
      const events: GameEvent[] = [];
      resolveWarRound(state, war, events);
      return { ok: true, state, events };
    }

    case 'SCHEDULE_PROTECTED_LEAVE': {
      const god = state.gods[command.godId];
      if (!god) return { ok: false, error: 'God not found.', state: prevState, events: [] };
      if (god.protectedLeaveUsedThisSeason) {
        return { ok: false, error: 'Protected leave can only be used once per season [Plan v7].', state: prevState, events: [] };
      }
      if (isInActiveWar(state, god.id)) {
        return { ok: false, error: 'Cannot start protected leave during a declared war [Plan v7].', state: prevState, events: [] };
      }
      const clock = getClockParts(state.totalMinutes);
      const days = clamp(Math.floor(command.days), 1, GAME_CONFIG.protectedLeaveMaxDays);
      god.protectedLeaveScheduledDay = clock.day + Math.ceil(GAME_CONFIG.protectedLeaveNoticeHours / 24);
      god.protectedLeaveUntilDay = god.protectedLeaveScheduledDay + days;
      god.protectedLeaveUsedThisSeason = true;
      addChronicle(state, 'world', `${god.name} announced ${days} days of protected leave starting Day ${god.protectedLeaveScheduledDay}.`);
      return { ok: true, state, events: [{ type: 'LEAVE_SCHEDULED', message: `Protected leave scheduled for Day ${god.protectedLeaveScheduledDay}–${god.protectedLeaveUntilDay}.` }] };
    }

    case 'END_PROTECTED_LEAVE': {
      const god = state.gods[command.godId];
      if (!god) return { ok: false, error: 'God not found.', state: prevState, events: [] };
      god.protectedLeaveScheduledDay = null;
      god.protectedLeaveUntilDay = null;
      markActive(god.id);
      return { ok: true, state, events: [{ type: 'LEAVE_ENDED', message: 'Protected leave ended.' }] };
    }
  }
}

export function rollTestCheck(state: GameState): { value: number; state: GameState } {
  const next = nextRandom(state.rng);
  return { value: next.value, state: { ...state, rng: next.rng } };
}

/**
 * Adds a late joiner to an existing season. A late joiner gets 50 Aether, a clue to a
 * hidden Orb, and cannot back claims for 3 days. Pure helper for a future server.
 */
export function admitLateJoiner(
  prevState: GameState,
  joiner: { id: string; name: string; domain: DomainId; homeSiteId?: string },
): { state: GameState; clueOrbId: string | null } {
  const state = structuredClone(prevState);
  if (state.gods[joiner.id]) return { state: prevState, clueOrbId: null };
  const clock = getClockParts(state.totalMinutes);
  const homeSiteId = joiner.homeSiteId ?? 'reed_village';
  state.gods[joiner.id] = makeGodling({
    id: joiner.id,
    name: joiner.name.trim() || 'Late Wayfarer',
    domain: joiner.domain,
    isHuman: false,
    aiStyle: 'cautious',
    homeSiteId,
  });
  state.gods[joiner.id].progressionStage = 'godling_explore';
  state.gods[joiner.id].activeDilemmaId = null;
  state.gods[joiner.id].lateJoinerWaitUntilDay = clock.day + GAME_CONFIG.lateJoinerClaimWaitDays;
  state.gods[joiner.id].sitesExploredCount = 0;
  state.godOrder.push(joiner.id);
  const hiddenOrb = Object.values(state.orbs).find((o) => o.status === 'hidden');
  if (hiddenOrb) {
    hiddenOrb.clueRevealed = true;
    state.gods[joiner.id].discoveredClues.push(hiddenOrb.id);
  }
  addChronicle(state, 'world', `${state.gods[joiner.id].name} joined late with ${GAME_CONFIG.lateJoinerAether} Aether and a clue to ${hiddenOrb?.name ?? 'a hidden Orb'}. They cannot back claims until Day ${state.gods[joiner.id].lateJoinerWaitUntilDay}.`);
  return { state, clueOrbId: hiddenOrb?.id ?? null };
}
