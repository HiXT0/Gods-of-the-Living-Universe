# RULES_CHECK.md — Plan v7 Compliance Matrix

Every rule below is checked against the supplied `GAME_FLOW.md`, `src/rules/config.ts`, `src/rules/engine.ts`, and `tests/rules.test.ts`.
Items marked **PROVISIONAL** are not specified by Plan v7 or the user prompt and use the simplest explicit default.

| Rule Area | Plan v7 Requirement | Value in Game (`config.ts` / `engine.ts`) | Status | Verifying Test |
|---|---|---|---|---|
| Players per system | 6–12 players | `totalGods: 8` (`min: 6`, `max: 12`) | `[PLAN v7]` | `starts Godlings with NO people, NO species, and 50 Aether` |
| Season length | 6 weeks (42 real days) | `seasonDays: 42`, `daysPerAge: 7`, `agesPerSeason: 6` | `[PLAN v7]` | `computes season end titles from Plan v7 cleanly` |
| Time scale | 100 years per real day | `civilizationYearsPerRealDay: 100` | `[PLAN v7]` | `view.ts` (`year`) |
| Godling start state | Only Creators have a people | `people: null`, `species: null` for Godlings | `[PLAN v7]` | `starts Godlings with NO people, NO species, and 50 Aether` |
| Starting Aether | 50 Aether | `aetherStart: 50` | `[PLAN v7]` | `starts Godlings with NO people, NO species, and 50 Aether` |
| Aether cap | 100 Aether | `aetherCap: 100` | `[PLAN v7]` | `enforces Plan v7 Aether economy...` |
| Receive limit | 20 Aether / day | `aetherReceiveMaxPerDay: 20` | `[PLAN v7]` | `enforces Plan v7 Aether economy...` |
| Godling income | 6/day auto + up to 4/day deeds | `aetherGodlingAutoPerDay: 6`, `aetherGodlingDeedsCapPerDay: 4` | `[PLAN v7]` | `enforces Plan v7 Aether economy...` |
| Creator income | 12/day auto + up to 8/day belief − 5/day upkeep | `12 / 8 / 5` | `[PLAN v7]` | `enforces Plan v7 Aether economy...` |
| Action costs | Explore 10, Miracle 20, Proxy 30, War 50 | `10 / 20 / 30 / 50` | `[PLAN v7]` | `sets all 9 domain abilities to cost 20 Aether...` |
| Domain counters | Water > Fire > Wisdom > Water (+10/round in war) | `DOMAIN_COUNTERS`, `domainCounterWarBonus: 10` | `[PLAN v7]` | `sets all 9 domain abilities to cost 20 Aether...` |
| Domain passives | Water senses deep-water sites; Fire senses volcanic sites; Wisdom sees clues 1 hour early | `getPlayerView` domain-specific location and clue visibility | `[PLAN v7]` | `applies Water and Fire passive sensing...` / Wisdom early-clue test |
| Age directions | `explore`, `grow`, `learn`, `defend` | `AgeDirection` union & `SET_AGE_DIRECTION` | `[PLAN v7]` | `has exactly the 4 Plan v7 Age directions...` |
| Orbs | 4 Orbs; 3 clues days 1–3; 1 surfaces week 3; actual location revealed on discovery | `totalOrbs: 4`, `earlyClueDays: [1,2,3]`, `lateOrbDay: 15`; `siteFound` gates contest | `[PLAN v7]` | `follows the intended loop: Godling -> explore -> Orb Hour contest -> Creator -> species -> civilization` |
| Orb Hour contest | 30 min, 3×10-min secret rounds, tie = random draw | `orbHourDurationMinutes: 30`, `contestRounds: 3` | `[PLAN v7]` | `enforces Orb contest rules...` |
| Contest participants | Only Godlings bid; max 150/claim; 1 Creator helper ≤20 | `maxClaimSpendAether: 150`, `maxCreatorHelperAether: 20` | `[PLAN v7]` | `enforces Orb contest rules...` |
| Contest refunds & finder | Losers 50% back; losing finder gets 20 | `runnerUpRefundRate: 0.5`, `losingFinderShare: 20` | `[PLAN v7]` | `enforces Orb contest rules...` |
| Spark on Orb | Starts empty (0), max 100, +5/day recharge | `sparkStartEmpty: 0`, `sparkMax: 100`, `sparkRechargePerDay: 5` | `[PLAN v7]` | `starts Orbs empty (0 Spark)...` |
| Species changes | Small 40 Spark, Major 80 Spark, up to 4 traits | `40 / 80 / speciesTraitsMax: 4` | `[PLAN v7]` | `starts Orbs empty (0 Spark)...` |
| Species traits | 3 of 20 traits; Heat lover + Cold lover forbidden | `SPECIES_TRAITS` (20), `conflictsWith` | `[PLAN v7]` | `forbids combining Heat lover and Cold lover traits...` |
| Creator's draw | Up to 20 Spark once per Orb per season | `creatorDrawMaxSpark: 20`, `drawnByGodIds` | `[PLAN v7]` | `enforces Creator's draw...` |
| Give up Orb | 7-day wait; blocked during declared war | `creatorCooldownDays: 7` | `[PLAN v7]` | `enforces Creator's draw...` |
| War rules | 48h notice, 3 rounds / 12h, 150/side, 1 war at a time | `warNoticeHours: 48`, `warRoundIntervalHours: 12`, `warMaxSpendPerSide: 150` | `[PLAN v7]` | `enforces war rules...` |
| Defeat & Remnant Faith | 3-day weakened (half Aether, 1 locked); +3/day Remnant Faith | `warDefeatWeakenedDays: 3`, `remnantFaithAetherPerDay: 3` | `[PLAN v7]` | `enforces war rules...` |
| Absence & extinction | Max 25% pop loss/Age; no extinction; 7d away → Orb hides | `absenceMaxPopLossFractionPerAge: 0.25`, `peoplePopMin: 10`, `absenceOrbReleaseDays: 7` | `[PLAN v7]` | `enforces absence cap...` |
| Protected leave | Up to 10 days, once/season, 48h ahead, not in war | `protectedLeaveMaxDays: 10`, `protectedLeaveNoticeHours: 48` | `[PLAN v7]` | `enforces absence cap...` |
| People starting values | 200 pop, 50 food/knowledge/cooperation/trust | `[PROMPT]` values in `config.ts` | `[PROMPT]` | `gives a Creator starting people...` |
| Pact duration & penalties | 10 days, -12 trust / -10 Aether break penalty | `pactDurationDays: 10` | `[PROVISIONAL]` | `engine.ts` |
| Orb Hour UTC start | 18:00 UTC | `orbHourStartHourUtc: 18` | `[PROVISIONAL]` | `config.ts` |
| People hourly growth/fall | +2/hr above 40 food, -3/hr below 25 food | `peopleGrowthPerHour: 2`, `peopleFallPerHour: 3` | `[PROVISIONAL]` | `engine.ts` |

## Gameplay-flow checks added

- Starter-explored sites are excluded from Orb placement, so no Orb can spawn at a location the player cannot explore again.
- A clue alone does not trigger Orb Hour; the actual Orb site must be explored.
- Discovery after today's Orb Hour waits until the next daily Orb Hour.
- Winning an Orb routes the player to species design; completing the three-trait design starts Early Civilization.
- Orb Guardians are not part of the supplied `GAME_FLOW.md` and are not present in the playable rules or UI.
