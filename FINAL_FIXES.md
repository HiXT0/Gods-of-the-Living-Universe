# Final Build — Gameplay Flow Fixes

This build uses `celestial-fixed` as its visual base and aligns the playable loop with `GAME_FLOW.md`.

## Corrected player journey

1. Create a Godling, choose Water / Fire / Wisdom, and begin with 50 Aether, no people and no species.
2. Use the selected domain's abilities on the wild world. Tapping a site on the Region map opens its Site Detail screen, where it can be explored for 10 Aether.
3. Reveal the first Orb clue at season start; reveal the next clues on Days 2 and 3, with the fourth on Day 15. Wisdom sees scheduled clues one hour early, privately. Water senses Orbs at water sites and Fire senses Orbs at volcanic sites.
4. Place Orbs only at sites that are not already marked explored at the start.
5. A clue is not an Orb discovery. Exploring the Orb's actual site reveals that location to everyone.
6. The discovered Orb waits for the next daily Orb Hour. Orb Hour lasts 30 minutes and resolves in three 10-minute secret-bid rounds.
7. Winning an empty Orb automatically moves the winner to Species Design. The player must choose a habitat, body plan and exactly three traits before Early Civilization begins.
8. When a developed Orb is released or transferred, its species and people are retained by the Orb and inherited by the next Creator. The new ruler's trust begins at the standard starting value.
9. Losing or relinquishing an Orb returns its former holder to Godling state; the people and species remain with the Orb.
10. Automatic Orb Hour resolution now triggers the species-design screen, and automatic season completion triggers the results screen.

## Other fixes

- Removed the unsupported Orb Guardian combat gate from the rules, UI and data model.
- Removed the fixed Orb-to-planet mapping. Orb markers now follow their revealed clue site and move to the true site when discovered.
- Added visible states for clue, found, contested and bonded Orbs; multiple Orb signals on one celestial body are listed separately. Orb markers follow the revealed clue site, then move to the true site after discovery.
- Removed the free starting High Scholar proxy. Appointing a proxy remains a 30-Aether action.
- Added save upgrade handling for existing version-2 local saves and exports.
- Added `GAME_FLOW.md` and updated the README, handoff and rules-check documents.

## Follow-up test correction

- Corrected the absence-cap test to use neutral food and advance six days, so it measures the 25% absence-loss cap without triggering starvation or the separate seven-day Orb-release rule. The seven-day transition intentionally returns the player to Godling state and moves the people back onto the Orb.

## Validation performed

- Strict TypeScript check passed for `src/rules/*.ts` and `src/data/*.ts`.
- Runtime smoke tests passed for Godling start, clue-only no-contest, Orb discovery, public location reveal, next-Orb-Hour timing, contest win, empty species design, voluntary release, and civilization inheritance.
- TypeScript / TSX syntax parsing passed for all source and test files.
- Full React/Vite build and Vitest suite were not run because `npm ci` did not complete in the editing environment. Run `npm ci`, then `npm test` and `npm run build` locally before deployment.
