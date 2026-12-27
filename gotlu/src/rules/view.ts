import { GAME_CONFIG } from './config';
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

  const orbStart = GAME_CONFIG.orbHourStartHourUtc * GAME_CONFIG.minutesPerHour;
  const orbEnd = orbStart + GAME_CONFIG.orbHourDurationMinutes;
  const inOrbHour = minuteOfDay >= orbStart && minuteOfDay < orbEnd;
  let minutesUntilOrbHour = 0;
  if (!inOrbHour) {
    minutesUntilOrbHour = minuteOfDay < orbStart ? orbStart - minuteOfDay : minutesPerDay - minuteOfDay + orbStart;
  }
  return { day, hour, minute, age, minutesUntilOrbHour, inOrbHour };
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
  };
}

/**
 * Produces the exact state slice a single player (or AI god) is allowed to see.
 * Stage 2 server enforces this same projection over the wire.
 *
 * Security guarantees:
 * - Secret bids of other gods are NEVER returned (only a count).
 * - Hidden Orb site locations are nulled out unless bonded/contested or viewer knows clue.
 * - Other gods' exact Aether and Spark reserves are hidden (null).
 * - Private messages and private Chronicle entries for other gods are omitted.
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
        aiStyle: null, // hidden from rivals in Stage 2
        isCreator: g.isCreator,
        weakenedUntilDay: g.weakenedUntilDay,
        protectedLeaveUntilDay: g.protectedLeaveUntilDay,
        homeSiteId: g.homeSiteId,
        peopleName: g.people.name,
        population: g.people.population,
        trustBand: getTrustBand(g.people.trust),
        aether: null, // secret
        spark: null, // secret
        warsWon: g.warsWon,
        orbsHeldCount: g.orbsHeldCount,
        pactsKept: g.pactsKept,
        pactsBroken: g.pactsBroken,
        titles: [...g.titles],
      };
    });

  const orbs: PublicOrbView[] = Object.values(state.orbs).map((orb) => {
    const canSeeLocation =
      orb.status !== 'hidden' ||
      orb.holderGodId === self.id ||
      orb.finderGodId === self.id;
    return {
      id: orb.id,
      name: orb.name,
      status: orb.status,
      siteId: canSeeLocation ? orb.siteId : null,
      clueRevealed: orb.clueRevealed || self.discoveredClues.includes(orb.id),
      clueSiteIds: orb.clueRevealed || self.discoveredClues.includes(orb.id) ? [...orb.clueSiteIds] : [],
      holderGodId: orb.holderGodId,
      finderGodId: orb.finderGodId,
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
    minutesUntilOrbHour: clock.minutesUntilOrbHour,
    inOrbHour: clock.inOrbHour,
    self: structuredClone(self),
    others,
    sites: structuredClone(state.sites),
    orbs,
    activeContest: toPublicContest(state.activeContest, self.id),
    lastContestResult: toPublicContest(state.lastContestResult, self.id),
    pacts: structuredClone(state.pacts),
    wars: structuredClone(state.wars),
    messages: structuredClone(messages),
    chronicle: structuredClone(chronicle),
    tutorialDismissed: state.tutorialDismissed,
    seasonTitles: structuredClone(state.seasonTitles),
  };
}
