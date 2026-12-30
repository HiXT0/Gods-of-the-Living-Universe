/**
 * Central rules configuration — AUTHORITY: Gods of the Living Universe: Plan v7 (27 Dec 2026).
 *
 * Every value is tagged:
 *   [PLAN v7]      — exact number or rule stated in Plan v7.
 *   [PROMPT]       — value supplied by the user's Stage 1/2 prompts where Plan v7 was silent.
 *   [PROVISIONAL]  — simplest reading where neither Plan v7 nor the prompt specifies a number.
 */

export const GAME_CONFIG = {
  // --- Season & Time ---
  totalGods: 8, // [PROMPT] 1 human + 7 computer gods (within Plan v7's 6–12 player limit)
  minPlayersPerSystem: 6, // [PLAN v7]
  maxPlayersPerSystem: 12, // [PLAN v7]
  seasonDays: 42, // [PLAN v7] 6 weeks
  minutesPerHour: 60, // [PROMPT] 1 game hour = 1 real hour
  hoursPerDay: 24,
  daysPerAge: 7, // [PLAN v7] 1 Age = 7 real days
  agesPerSeason: 6, // [PLAN v7] 42 / 7 = 6 Ages
  civilizationYearsPerRealDay: 100, // [PLAN v7]

  // --- World & Orbs ---
  totalSites: 20, // [PROMPT] ~20 sites (16 planet + 4 moon)
  totalOrbs: 4, // [PLAN v7] 6–12 players -> 3 or 4 Orbs
  earlyClueDays: [1, 2, 3], // [PLAN v7] 3 of 4 Orbs get clues in first 3 days
  lateOrbDay: 15, // [PLAN v7] last Orb surfaces in week 3 (Day 15)
  wisdomClueEarlyHours: 1, // [PLAN v7] Wisdom gets Orb clues 1 hour early

  // --- Orb Hour Contest ---
  orbHourStartHourUtc: 18, // [PROVISIONAL] daily Orb Hour start
  orbHourDurationMinutes: 30, // [PLAN v7] 30-minute contest window
  contestRounds: 3, // [PLAN v7] three 10-minute rounds
  contestRoundMinutes: 10, // [PLAN v7]
  minBidAether: 1, // [PROVISIONAL]
  maxClaimSpendAether: 150, // [PLAN v7] a claim can spend at most 150 Aether
  maxAlliedGodlingsPerClaim: 2, // [PLAN v7] up to 2 other Godlings may add to a claim
  maxCreatorHelperAether: 20, // [PLAN v7] a Creator may help 1 Godling with up to 20 Aether
  maxCreatorHelpersPerClaim: 1, // [PLAN v7] each claimant may accept help from only 1 Creator
  runnerUpRefundRate: 0.5, // [PLAN v7] winning side pays in full; others get half back
  losingFinderShare: 20, // [PLAN v7] a finder who loses receives 20 of the winner's payment

  // --- Creators & Spark ---
  creatorCooldownDays: 7, // [PLAN v7] 7-day wait after giving up an Orb
  creatorDrawMaxSpark: 20, // [PLAN v7] draw up to 20 Spark once per Orb per season
  sparkStartEmpty: 0, // [PLAN v7] "Orbs start empty, so a season gives about 210 Spark from recharge"
  sparkMax: 100, // [PLAN v7] full Orb = 100 Spark
  sparkRechargePerDay: 5, // [PLAN v7] 5 per real day (20 days from empty to full)
  sparkSmallChangeCost: 40, // [PLAN v7] small change softens one drawback
  sparkMajorChangeCost: 80, // [PLAN v7] major change adds/swaps a trait (up to 4 total)
  sparkRechargeItemAmount: 20, // [PLAN v7] rare recharge item restores 20 Spark
  speciesTraitsInitial: 3, // [PLAN v7] pick 3 from 20 when bonding an empty Orb
  speciesTraitsMax: 4, // [PLAN v7] up to 4 traits total after major Spark change

  // --- Aether Economy ---
  aetherStart: 50, // [PLAN v7] each god starts a season with 50 Aether
  aetherCap: 100, // [PLAN v7] storage cap = 100
  aetherGodlingAutoPerDay: 6, // [PLAN v7]
  aetherGodlingDeedsCapPerDay: 4, // [PLAN v7] up to 4 from domain deeds, pacts, discoveries
  aetherCreatorAutoPerDay: 12, // [PLAN v7]
  aetherCreatorBeliefCapPerDay: 8, // [PLAN v7] up to 8 from belief & achievements (low trust lowers)
  aetherCreatorPeopleUpkeepPerDay: 5, // [PLAN v7] Creators pay 5/day to support their people
  aetherExploreCost: 10, // [PLAN v7] explore a site = 10 Aether
  aetherMiracleCost: 20, // [PLAN v7] each domain ability = 20 Aether
  aetherAppointProxyCost: 30, // [PLAN v7] appoint a proxy = 30 Aether
  aetherDeclareWarCost: 50, // [PLAN v7] declare a war = 50 Aether
  aetherReceiveMaxPerDay: 20, // [PLAN v7] god can receive at most 20/day from others
  aetherTransferFee: 0, // [PROVISIONAL] Plan v7 does not charge a transfer fee
  remnantFaithAetherPerDay: 3, // [PLAN v7] losing an Orb gives +3 extra Aether/day until bonded again

  // --- People Starting Values (Creators only!) ---
  peopleStartPopulation: 200, // [PROMPT]
  peopleStartFood: 50, // [PROMPT]
  peopleStartKnowledge: 50, // [PROMPT]
  peopleStartCooperation: 50, // [PROMPT]
  peopleStatMin: 0, // [PROMPT]
  peopleStatMax: 100, // [PROMPT]
  peoplePopMin: 10, // [PLAN v7] no species can go extinct in version one
  peoplePopMax: 2000, // [PROVISIONAL]
  peopleFoodGrowThreshold: 40, // [PROMPT] grows while food > 40
  peopleFoodFallThreshold: 25, // [PROMPT] falls while food < 25
  peopleGrowthPerHour: 2, // [PROVISIONAL]
  peopleFallPerHour: 3, // [PROVISIONAL]
  peopleProgressDivisor: 25, // [PROVISIONAL] progress depends on lowest of food/knowledge/cooperation
  peopleTrustStart: 50, // [PROMPT]
  peopleTrustMin: 0, // [PROMPT]
  peopleTrustMax: 100, // [PROMPT]
  trustHostileBelow: 35, // [PROMPT] < 35 Hostile
  trustDevotedAtOrAbove: 70, // [PROMPT] >= 70 Devoted
  proxyTrustPerDay: 1, // [PROMPT] proxy adds +1 trust/day
  proxyRejectionTrustThreshold: 25, // [PROVISIONAL]
  proxyMaxLifespanDays: 14, // [PROVISIONAL]

  // --- Domain Counters ---
  domainCounterWarBonus: 10, // [PLAN v7] Water > Fire > Wisdom > Water; +10 per round in which it bids

  // --- Pacts ---
  pactDurationDays: 10, // [PROVISIONAL]
  pactBreakTrustPenalty: 12, // [PROVISIONAL]
  pactBreakAetherPenalty: 10, // [PROVISIONAL]

  // --- War (Placeholder 3-round system) ---
  warRounds: 3, // [PLAN v7]
  warNoticeHours: 48, // [PLAN v7] 48 hours' notice
  warRoundIntervalHours: 12, // [PLAN v7] 1 round every 12 hours
  warMaxSpendPerSide: 150, // [PLAN v7] each side spends at most 150 Aether across 3 rounds
  warMaxGodsPerSide: 3, // [PLAN v7]
  warCreatorHelperMaxAether: 20, // [PLAN v7]
  warTributePerDay: 5, // [PLAN v7] tribute stake of 5 Aether/day
  warNewCreatorProtectionDays: 3, // [PLAN v7] newly bonded Creator cannot be attacked for 3 days
  warAttackCooldownDays: 7, // [PLAN v7] a god can be attacked once in 7 days
  warGodlingLossLockDays: 7, // [PLAN v7] losing Godlings lock 1 ability each for 7 days
  warDefeatWeakenedDays: 3, // [PLAN v7] beaten god is weakened for 3 real days (loses half Aether, 1 ability locked)
  warMinimumGodlingAttackers: 2, // [PLAN v7] Godling attack for an Orb needs at least 2 Godlings

  // --- Absence & Protected Leave ---
  absenceMaxPopLossFractionPerAge: 0.25, // [PLAN v7] at most a quarter of population per Age
  absenceOrbReleaseDays: 7, // [PLAN v7] after 7 days away, bonded Orb returns to hiding
  protectedLeaveMaxDays: 10, // [PLAN v7] up to 10 days once per season
  protectedLeaveNoticeHours: 48, // [PLAN v7] announced 48 hours ahead

  // --- Late Joiners ---
  lateJoinerAether: 50, // [PLAN v7]
  lateJoinerClaimWaitDays: 3, // [PLAN v7] cannot back claims for 3 days
} as const;

export type GameConfig = typeof GAME_CONFIG;
