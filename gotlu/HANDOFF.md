# Stage 2 Backend Handoff — Gods of the Living Universe

## 1. Authority & Missing Documents Notice

- **Plan v7** and the **web version plan** were **not attached** to the conversation and were **not found** in Google Drive.
- Every rule value explicitly given in the Stage 1 prompt is tagged `[PROMPT]` in `src/rules/config.ts`.
- Every rule value lacking Plan v7 is tagged `[PROVISIONAL]` in `src/rules/config.ts` and uses the simplest balanced reading. Stage 2 can swap exact Plan v7 values in one file without refactoring logic.

## 2. Folder Layout

```text
gotlu/
├── index.html
├── package.json
├── tsconfig.json               # strict: true
├── vite.config.ts              # Vite + Vitest config
├── public/assets/              # Temporary portraits & reference map
├── src/
│   ├── main.tsx
│   ├── App.tsx                 # Wires repository, rules dispatch, and 12 screens
│   ├── assets/manifest.ts      # Single swappable asset manifest
│   ├── data/
│   │   ├── repository.ts       # GameRepository interface (Stage 2 swap point)
│   │   └── localRepository.ts  # localStorage save/load/reset/export/import
│   ├── rules/
│   │   ├── config.ts           # Single config file ([PROMPT] vs [PROVISIONAL])
│   │   ├── types.ts            # Full data model, commands, events, PlayerView
│   │   ├── rng.ts              # Pure seeded Mulberry32 PRNG
│   │   ├── content.ts          # 20 sites, SVG map geometry, 20 traits, 9 abilities, 18 dilemmas, pacts, AI, titles
│   │   ├── view.ts             # getPlayerView(state, godId) visibility filter
│   │   ├── engine.ts           # Pure dispatch(state, command, ctx) & time/contest/war ticks
│   │   └── ai.ts               # Rule-based AI (cautious, ambitious, loyal) using PlayerView only
│   └── ui/
│       ├── styles.css          # Antique astronomical atlas palette & 44px touch targets
│       ├── components/         # AtlasMap (pure SVG), TopBar, BottomNav, DevPanel
│       └── screens/            # All 12 screens
└── tests/
    ├── rules.test.ts           # 10 unit tests covering caps, ties, refunds, blocks, visibility
    └── simulation.test.ts      # 100 full 6-week seeded season stress test
```

## 3. Typed Command List (`GameCommand`)

Every state change flows through `dispatch(state, command, ctx) -> { ok, error?, state, events }`:

- Setup & guide: `START_GAME`, `DISMISS_TUTORIAL`
- Time: `ADVANCE_TIME`
- People & world: `SET_AGE_DIRECTION`, `EXPLORE_SITE`, `RESOLVE_DILEMMA`
- Domain powers: `USE_ABILITY`
- Orbs & Creators: `PLACE_BID`, `GIVE_UP_ORB`, `DESIGN_SPECIES`
- Diplomacy & economy: `TRANSFER_AETHER`, `PROPOSE_PACT`, `RESPOND_PACT`, `LEAVE_PACT`, `BREAK_PACT`, `SEND_MESSAGE`
- War: `DECLARE_WAR`, `RESOLVE_WAR_ROUND`
- Absence protection: `SET_PROTECTED_LEAVE`, `END_PROTECTED_LEAVE`
- Dev panel (strip/gate behind admin auth in Stage 2): `DEV_GRANT_AETHER`, `DEV_START_CONTEST`, `DEV_START_WAR`, `DEV_SET_SEED`

## 4. Data Model & Per-Player Visibility (`getPlayerView`)

Stage 2 must run `getPlayerView(state, authenticatedGodId)` server-side and **never** send raw `GameState` to clients:

| Field | Visible to Owner | Visible to Other Players |
| --- | --- | --- |
| `self` (Aether, Spark, Food, Knowledge, Cooperation, Trust, Mood, Dilemma) | Full | Hidden (`aether: null`, `spark: null`, only `trustBand` & `population` public) |
| `aiStyle` | Own (null for human) | Hidden (`null`) |
| `activeContest.bids` | Only viewer's own bids (`myBids`) | Only count (`otherBidCount`), never amounts |
| `orbs[i].siteId` | Hidden until clue/discovery/ownership | `null` while `status === 'hidden'` |
| `messages` | Only messages sent or received by viewer | Omitted |
| `chronicle` | Public + entries listing viewer in `visibleToGodIds` | Private entries omitted |

## 5. Scheduled Jobs Stage 2 Must Create

1. **Hourly tick** (every 60 minutes): passive/belief Aether income, Age direction drift (ignored if Hostile), progress gain from `min(food, knowledge, cooperation)`, population growth (`food > 40`) / fall (`food < 25`), absence tracking with population-loss cap & Orb release.
2. **Orb Hour trigger** (daily at `orbHourStartHourUtc`, default 18:00): opens 30-minute contest on the next unbonded Orb with a revealed clue.
3. **Contest round resolver** (every 10 minutes × 3 rounds during Orb Hour): computes effective bids (bid + helper + finder bonus), handles ties (finder tie-break), issues 50% runner-up refunds, bonds winning Orb.
4. **Daily tick** (00:00 game time): resets daily Aether transfer counters, adds Creator Spark income, reveals scheduled Orb clues (Days 1, 2, 3, and 15), expires pacts, runs proxy trust/heir lifecycle, completes pending species evolutions after 1 Age, assigns new dilemmas.
5. **Season-end job** (Day 42 close): finalizes all 6 titles and locks further commands.

## 6. Prototype Issues Fixed

1. **Empty-hut marker**: Anchored directly to `MAP_GEOMETRY.villageHuts[idx]` in SVG — sits squarely on the hut.
2. **Refilled river**: Dry cracks and refilled teal water render from the exact same SVG `<path d={MAP_GEOMETRY.riverPath}>`.
3. **Cut-off / covered labels**: All map text is drawn in code with explicit collision-safe offsets (`labelDx`, `labelDy`, `labelAnchor`) and a parchment `stroke` halo.
4. **Pantheon**: Lists all 7 other gods with domain, population, trust band, Creator status, Orb count, wars won, diplomacy, messaging, Aether transfer, and war declaration.
5. **Spark bar color**: Fixed from the mockup's clay/red bar to **ochre** (`#D1AC65`).

## 7. What Is Mocked / Provisional

- **War system**: Placeholder 3-round deterministic roll with cooperation + ward + mutual-defense bonuses and Aether stakes.
- **No backend / auth / payments / 3D**: All persistence is `localStorage` via `LocalGameRepository`.
- **Temporary art**: Portraits (`public/assets/portrait-*.jpg`) and reference map (`public/assets/map-planet.jpg`) are extracted from the design attachments and referenced solely through `src/assets/manifest.ts`.

## 8. 100-Seeded-Season Simulation Report

Ran 100 full 6-week (42-day) seasons (`tests/simulation.test.ts`). **Result: 100/100 completed with 0 crashes, 0 negative values, and 0 stuck Orbs.**

Title distribution across 100 seasons:

- **Orb Sovereign**: `ai_korra` (ambitious) 78, `ai_vaelor` (ambitious) 22.
- **Shepherd of Folk**: `player` 67, `ai_nerea` (cautious) 31, `ai_vaelor` 2.
- **Keeper of Accord**: `ai_solon` (cautious) 38, `ai_nerea` (cautious) 31, `ai_thalos` (loyal) 21, `ai_cinder` (cautious) 10.
- **Star Conqueror**: `player` 100 *(tie-break artifact: when all gods have 0 wars won, array order favored index 0)*.
- **Grand Archivist**: `ai_lyra` (loyal) 30, `ai_solon` (cautious) 28, `ai_cinder` (cautious) 23, `player` 19.
- **Aether Steward**: `ai_korra` (ambitious) 61, `ai_vaelor` (ambitious) 20, `player` 19.

### Balance Findings & Dominant Strategies

1. **Ambitious AI dominates Orb bidding & Aether Steward**: Aggressive bidding (45% of Aether, low reserve floor) wins Orbs early, raising the Aether cap from 100 to 120 and compounding into an Aether Steward lead.
2. **Star Conqueror tie-breaking**: Stage 2 should leave titles unclaimed when `max === 0` or award them only when a god meets the minimum threshold.
3. **Simulation speed**: Because `dispatch` uses `structuredClone` for strict immutability, 100 full seasons took ~350s in Vitest. Replacing `structuredClone` with targeted shallow copies (or Immer) will drop that to a few seconds if Stage 2 runs large balance sweeps.
