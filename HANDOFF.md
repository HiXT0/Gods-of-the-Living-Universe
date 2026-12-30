# Stage 2 Backend Handoff — Gods of the Living Universe

## 1. Authority & Gameplay Flow

- `GAME_FLOW.md` is the supplied detailed gameplay-flow document and is the authority for the player journey and rules represented in this prototype.
- The intended loop is Godling → wild-world action and exploration → Orb discovery → next Orb Hour contest → Creator → species design (for an empty Orb) → civilization → diplomacy, evolution and war → season end.
- Orb Guardians are not part of the supplied rules and have been removed from the playable flow. Orbs are found by exploring their actual sites; discovery reveals the location to everyone and queues the Orb for the next daily Orb Hour.
- Every rule value lacking an explicit value in `GAME_FLOW.md` remains tagged `[PROVISIONAL]` in `src/rules/config.ts`.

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
    ├── rules.test.ts           # 18 rules tests covering economy, contests, visibility, discovery, progression and inheritance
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
2. **Orb Hour trigger** (daily at `orbHourStartHourUtc`, default 18:00): opens a 30-minute contest on the next unbonded Orb whose actual site has been found (`siteFound`); a clue alone is not enough.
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

## 8. Gameplay Flow Corrections in the Final Prototype

1. All four Orb locations are selected from sites that are not pre-marked as explored at the start. Tapping a Region-map site opens Site Detail, where exploration is performed.
2. The Day 1 clue is visible when the season opens; the next clues surface on Days 2 and 3, and the fourth on Day 15. Wisdom receives a scheduled clue one hour early, privately; Water senses Orbs at water sites and Fire senses Orbs at volcanic sites.
3. A clue by itself does not open a contest. A player must explore the Orb's actual site. The location is then revealed publicly.
4. A discovered Orb waits for the next daily Orb Hour. The contest lasts 30 minutes and resolves in three 10-minute secret-bidding rounds.
5. The contest winner is moved to `species_design` for an empty Orb, and the App navigates directly to the species designer. Completing design moves the player to `early_civilization`.
6. A previously developed civilization is stored on its Orb when released and is inherited by the next Creator; the new ruler starts with trust reset to the normal starting value.
7. Losing or relinquishing an Orb returns its former holder to Godling state, with the civilization retained by the Orb.
8. The initial Creator people do not receive a free proxy; appointing one remains a 30-Aether action.

## 9. Validation Status

- The final gameplay-flow path was smoke-tested: Godling start, public Day 1 clue, Orb discovery, delayed Orb Hour, three-round contest, empty-Orb species design, and civilization inheritance after Orb transfer.
- The pure rules and data modules pass strict TypeScript checking.
- The full React/Vite build and Vitest suite should be run after installing dependencies with `npm ci`; they were not run in this editing environment because dependency installation did not complete.
- The 100-season balance figures from the earlier prototype are intentionally not presented as current results. Re-run `npm test` before using those figures for balance decisions.
