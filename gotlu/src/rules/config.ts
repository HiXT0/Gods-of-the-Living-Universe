/**
 * Central rules configuration for Stage 1.
 *
 * Authority note:
 *   - Values marked [PROMPT] come directly from the user's Stage 1 prompt.
 *   - Values marked [PROVISIONAL] were NOT supplied because Plan v7 and the
 *     web version plan were not attached or found in Drive. They represent
 *     the simplest balanced readings and are recorded in HANDOFF.md.
 */

export const GAME_CONFIG = {
  // --- Season & Time ---
  totalGods: 8, // [PROMPT] 1 player + 7 computer gods
  seasonDays: 42, // [PROMPT] 6 weeks
  minutesPerHour: 60, // [PROMPT] 1 game hour = 1 real hour
  hoursPerDay: 24,
  daysPerAge: 7, // [PROVISIONAL] 6 Ages of 7 days each in a 42-day season
  agesPerSeason: 6, // [PROVISIONAL]

  // --- World & Orbs ---
  totalSites: 20, // [PROMPT] ~20 sites (16 planet + 4 moon)
  totalOrbs: 4, // [PROMPT] 4 Orbs total
  earlyClueDays: [1, 2, 3], // [PROMPT] 3 Orbs get clues in the first 3 days
  lateOrbDay: 15, // [PROMPT] 1 Orb surfaces in week 3 (Day 15)

  // --- Orb Hour Contest ---
  orbHourStartHourUtc: 18, // [PROVISIONAL] daily Orb Hour start (18:00 game time)
  orbHourDurationMinutes: 30, // [PROMPT] 30 minutes
  contestRounds: 3, // [PROMPT] three 10-minute rounds
  contestRoundMinutes: 10, // [PROMPT]
  minBidAether: 5, // [PROVISIONAL]
  maxBidPerRound: 60, // [PROVISIONAL] limit per single bid
  maxHelperBonusPerRound: 20, // [PROVISIONAL] cap on helper contribution per round
  runnerUpRefundRate: 0.5, // [PROVISIONAL] 50% refund to losing bidders
  winnerRefundRate: 0.0, // [PROVISIONAL] winner pays winning bid
  finderBonusAether: 5, // [PROVISIONAL] finder gets +5 bid weight advantage
  finderTieBreaker: true, // [PROVISIONAL] finder wins ties among equal top bids

  // --- Creators & Inheritance ---
  creatorCooldownDays: 7, // [PROMPT] 7-day wait after giving up an Orb or inheriting
  sparkStart: 35, // [PROVISIONAL] initial Spark when becoming a Creator
  sparkMax: 100, // [PROVISIONAL]
  sparkIncomePerDay: 12, // [PROVISIONAL]
  sparkSpeciesChangeCost: 25, // [PROVISIONAL] cost to evolve species over 1 Age

  // --- Aether Economy ---
  aetherStart: 64, // [PROVISIONAL] matches UI mockup starting reserve
  aetherCap: 100, // [PROVISIONAL] base cap
  aetherCreatorCap: 120, // [PROVISIONAL] Creators hold slightly more
  aetherBaseIncomePerHour: 1, // [PROVISIONAL] passive shrine income
  aetherBeliefIncomePerHour: 1, // [PROVISIONAL] added if people are not Hostile
  aetherDevotedBonusPerHour: 1, // [PROVISIONAL] extra if people are Devoted (>=70)
  aetherExploreCost: 8, // [PROVISIONAL]
  aetherDilemmaCostMinor: 6, // [PROVISIONAL]
  aetherTransferMaxPerDay: 20, // [PROVISIONAL] daily transfer limit between gods
  aetherTransferFee: 2, // [PROVISIONAL] flat fee burned on transfers
  remnantFaithAetherPerHour: 1, // [PROVISIONAL] reduced income while weakened

  // --- People Starting Values & Rules ---
  peopleStartPopulation: 200, // [PROMPT]
  peopleStartFood: 50, // [PROMPT]
  peopleStartKnowledge: 50, // [PROMPT]
  peopleStartCooperation: 50, // [PROMPT]
  peopleStatMin: 0, // [PROMPT]
  peopleStatMax: 100, // [PROMPT]
  peoplePopMin: 10, // [PROVISIONAL] floor so people never vanish mid-season
  peoplePopMax: 2000, // [PROVISIONAL]
  peopleFoodGrowThreshold: 40, // [PROMPT] grows while food > 40
  peopleFoodFallThreshold: 25, // [PROMPT] falls while food < 25
  peopleGrowthPerHour: 2, // [PROVISIONAL]
  peopleFallPerHour: 3, // [PROVISIONAL]
  peopleProgressDivisor: 25, // [PROVISIONAL] progress gain = floor(lowestStat / 25)
  peopleTrustStart: 50, // [PROMPT]
  peopleTrustMin: 0, // [PROMPT]
  peopleTrustMax: 100, // [PROMPT]
  trustHostileBelow: 35, // [PROMPT] < 35 Hostile
  trustDevotedAtOrAbove: 70, // [PROMPT] >= 70 Devoted
  proxyTrustPerDay: 1, // [PROMPT] proxy adds +1 trust/day
  proxyRejectionTrustThreshold: 25, // [PROVISIONAL] below this trust, proxy may be rejected
  proxyMaxLifespanDays: 14, // [PROVISIONAL]

  // --- Species Designer ---
  speciesTraitsRequired: 3, // [PROMPT] pick 3 of 20 traits

  // --- Pacts ---
  pactDurationDays: 10, // [PROVISIONAL]
  pactBreakTrustPenalty: 12, // [PROVISIONAL]
  pactBreakAetherPenalty: 10, // [PROVISIONAL]

  // --- War (Placeholder 3-round system) ---
  warRounds: 3, // [PROMPT]
  warStakeAether: 18, // [PROVISIONAL] Aether staked per side
  warMinAetherToDeclare: 20, // [PROVISIONAL]
  warCooldownDays: 3, // [PROVISIONAL]
  warNewGodProtectionDays: 3, // [PROVISIONAL] cannot be attacked on days 1-3
  warDefeatWeakenedDays: 3, // [PROVISIONAL] weakened period after defeat
  warWeakenedIncomeMultiplier: 0.5, // [PROVISIONAL]

  // --- Absence & Protected Leave ---
  absenceStartHours: 48, // [PROVISIONAL] hours without action before absence effects
  absenceMaxPopLossFraction: 0.25, // [PROVISIONAL] max 25% population loss cap during absence
  absenceOrbReleaseHours: 120, // [PROVISIONAL] 5 days inactive -> Orb returns to hiding
  protectedLeaveMaxDays: 7, // [PROVISIONAL]
} as const;

export type GameConfig = typeof GAME_CONFIG;
