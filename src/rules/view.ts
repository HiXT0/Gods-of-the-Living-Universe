import { GAME_CONFIG } from './config';
import { SITE_BY_ID } from './content';
import type {
  GameState,
  PlayerView,
  PublicContestView,
  PublicGodView,
  PublicOrbView,
  TrustBand,
} from './types';

export function getTrustBand(trust: number): TrustBand {
  if (trust < GAME_CONFIG.trustHostileBelow) return 'Hostile';
  if (trust >= GAME_CONFIG.trustDevotedAtOrAbove) return 'Devoted';
  return 'Wary';
}

export function getClockParts(totalMinutes: number): {
  day: number;
  hour: number;
  minute: number;
  age: number;
  year: number;
  minutesUntilOrbHour: number;
  inOrbHour: boolean;
} {
  const safeMin = Math.max(0, Math.floor(totalMinutes));
  const minutesPerDay = GAME_CONFIG.hoursPerDay * GAME_CONFIG.minutesPerHour;
  const day = Math.floor(safeMin / minutesPerDay) + 1;
  const minuteOfDay = safeMin % minutesPerDay;
  const hour = Math.floor(minuteOfDay / GAME_CONFIG.minutesPerHour);
  const minute = minuteOfDay % GAME_CONFIG.minutesPerHour;
  const age = Math.min(GAME_CONFIG.agesPerSeason, Math.floor((day - 1) / GAME_CONFIG.daysPerAge) + 1);
  const year = 1 + Math.floor((safeMin / minutesPerDay) * GAME_CONFIG.civilizationYearsPerRealDay);

  const orbStart = GAME_CONFIG.orbHourStartHourUtc * GAME_CONFIG.minutesPerHour;
  const orbEnd = orbStart + GAME_CONFIG.orbHourDurationMinutes;
  const inOrbHour = minuteOfDay >= orbStart && minuteOfDay < orbEnd;
  let minutesUntilOrbHour = 0;
  if (!inOrbHour) {
    minutesUntilOrbHour =
      minuteOfDay < orbStart ? orbStart - minuteOfDay : minutesPerDay - minuteOfDay + orbStart;
  }
  return { day, hour, minute, age, year, minutesUntilOrbHour, inOrbHour };
}

function toPublicContest(
  contest: GameState['activeContest'],
  viewerGodId: string,
): PublicContestView | null {
  if (!contest) return null;
  const myBids = contest.bids.filter((b) => b.godId === viewerGodId);
  const otherBidCount = contest.bids.filter((b) => b.godId !== viewerGodId).length;
  return {
    id: contest.id,
    orbId: contest.orbId,
    day: contest.day,
    round: contest.round,
    minutesLeftInRound: contest.minutesLeftInRound,
    active: contest.active,
    myBids,
    otherBidCount,
    roundResults: contest.roundResults,
    winnerGodId: contest.winnerGodId,
    finderGodId: contest.finderGodId,
    finderPayout: contest.finderPayout,
  };
}

/**
 * Produces the exact state slice a single player (or AI god) is allowed to see.
 * Secret bids, hidden Orb site locations, and other gods' Aether/Spark never leak.
 */
export function getPlayerView(state: GameState, viewerGodId: string): PlayerView {
  const self = state.gods[viewerGodId] ?? state.gods[state.humanGodId];
  const clock = getClockParts(state.totalMinutes);

  const others: PublicGodView[] = state.godOrder
    .filter((id) => id !== self.id)
    .map((id) => {
      const g = state.gods[id];
      return {
        id: g.id,
        name: g.name,
        domain: g.domain,
        isHuman: g.isHuman,
        aiStyle: null,
        isCreator: g.isCreator,
        weakenedUntilDay: g.weakenedUntilDay,
        protectedLeaveUntilDay: g.protectedLeaveUntilDay,
        homeSiteId: g.homeSiteId,
        peopleName: g.people ? g.people.name : null,
        population: g.people ? g.people.population : null,
        trustBand: g.people ? getTrustBand(g.people.trust) : null,
        aether: null,
        spark: null,
        wards: [...g.wards],
        warsWon: g.warsWon,
        orbsHeldCount: g.orbsHeldCount,
        pactsKept: g.pactsKept,
        pactsBroken: g.pactsBroken,
        titles: [...g.titles],
      };
    });

  const orbs: PublicOrbView[] = Object.values(state.orbs).map((orb) => {
    const actualSite = SITE_BY_ID[orb.siteId];
    const domainSensesSite =
      (self.domain === 'water' && actualSite?.biome === 'water') ||
      (self.domain === 'fire' && actualSite?.icon === 'volcano');
    const canSeeLocation =
      orb.status !== 'hidden' ||
      orb.siteFound ||
      domainSensesSite ||
      orb.holderGodId === self.id ||
      orb.finderGodId === self.id;
    const wisdomEarlyClue =
      self.domain === 'wisdom' &&
      orb.clueDay > 1 &&
      clock.day === orb.clueDay - 1 &&
      clock.hour === 23;
    const clueVisible = orb.clueRevealed || self.discoveredClues.includes(orb.id) || wisdomEarlyClue;
    return {
      id: orb.id,
      name: orb.name,
      status: orb.status,
      siteId: canSeeLocation ? orb.siteId : null,
      siteFound: orb.siteFound,
      clueRevealed: clueVisible,
      clueSiteIds: clueVisible ? [...orb.clueSiteIds] : [],
      holderGodId: orb.holderGodId, // [PLAN v7] "everyone can see who holds each Orb"
      finderGodId: orb.finderGodId,
      spark: orb.holderGodId === self.id ? orb.spark : null,
      pastHolders: orb.pastHolders.map((h) => ({ ...h })),
    };
  });

  const messages = state.messages.filter(
    (m) => m.fromGodId === self.id || m.toGodId === self.id,
  );

  const chronicle = state.chronicle.filter(
    (c) =>
      c.visibility === 'public' ||
      (c.visibleToGodIds !== undefined && c.visibleToGodIds.includes(self.id)),
  );

  const selfOrbSpark =
    self.bondedOrbId && state.orbs[self.bondedOrbId]
      ? state.orbs[self.bondedOrbId].spark
      : null;

  return {
    viewerGodId: self.id,
    started: state.started,
    seasonEnded: state.seasonEnded,
    seed: state.seed,
    totalMinutes: state.totalMinutes,
    day: clock.day,
    hour: clock.hour,
    minute: clock.minute,
    age: clock.age,
    year: clock.year,
    minutesUntilOrbHour: clock.minutesUntilOrbHour,
    inOrbHour: clock.inOrbHour,
    self: structuredClone(self),
    selfOrbSpark,
    others,
    sites: structuredClone(state.sites),
    orbs,
    activeContest: toPublicContest(state.activeContest, self.id),
    lastContestResult: toPublicContest(state.lastContestResult, self.id),
    pacts: structuredClone(state.pacts),
    wars: state.wars.map((w) => {
      const mine = w.attackerId === self.id || w.attackerAllies.includes(self.id);
      const theirs = w.defenderId === self.id || w.defenderAllies.includes(self.id);
      return { ...structuredClone(w), pendingA: mine ? w.pendingA : undefined, pendingD: theirs ? w.pendingD : undefined };
    }),
    messages: structuredClone(messages),
    chronicle: structuredClone(chronicle),
    tutorialDismissed: state.tutorialDismissed,
    seasonTitles: structuredClone(state.seasonTitles),
  };
}
