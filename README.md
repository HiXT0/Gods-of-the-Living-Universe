# Gods of the Living Universe

A complete, server-less browser game built with **TypeScript (strict mode)**, **React**, **Vite**, **SVG**, and **Vitest**. Phone-first (360 px and up) and desktop-ready (full-width with side panels). Painted celestial-atlas look, synthesized sound, and a pure deterministic rules engine separate from the screens.

Single player against computer gods. It is a static site: no server, no database, no account. Save data stays in the browser (`localStorage`), with export/import in Settings.

## Requirements
- Node.js 18 or newer (Node 20 LTS is a good choice)
- npm

## Install and run

```bash
npm ci            # Install exact versions from package-lock.json
npm run dev       # Start the dev server (check the URL it prints, usually http://localhost:5173)
npm run typecheck # Strict TypeScript check (tsc --noEmit)
npm run build     # Typecheck + production build into dist/
npm run preview   # Serve the production build locally
```

Open the printed local URL in Chrome, Edge, or Firefox. Use a narrow window (360×740) to see the phone layout and 1920×1080 for the desktop layout.

## Tests

```bash
npm test          # All tests: rules, war, new rules, and a 100-seeded-season stress simulation (about 4 minutes)
npx vitest run tests/rules.test.ts tests/war.test.ts tests/new-rules.test.ts   # Fast suite (about 2 seconds)
```

`tests/new-rules.test.ts` covers the later rules: 30 dilemmas, 20 traits, 9 domain powers, 7 rival gods, 20 riddles, food and ecology, the absence cap, proxy flaws, pact permissions, late joiners, protected leave, species reception and splitting, contest allies and Creator helpers, war stakes, Godling Orb wars, war helpers, and flood wards and warnings.

## Deploy as a static site

`npm run build` writes the whole game to `dist/`. Upload the **contents of `dist/`** to any static host. The game has no server code and no environment variables.

- **Netlify / Cloudflare Pages / Vercel:** build command `npm run build`, output directory `dist`.
- **GitHub Pages:** build, then publish `dist/` (for example with the `gh-pages` package or a Pages workflow). The app uses relative asset paths, so it also works from a subfolder.
- **Any web server or folder:** copy `dist/` to the host and open `index.html` over HTTP or HTTPS. Do not open `index.html` directly from `file://`; browsers block saved data and audio there.

Re-run `npm run build` after any change. Do not edit `dist/` by hand; it is generated and is not part of the source zip.

## How to play
1. On the title screen, enter your divine name and choose **Water**, **Fire**, or **Wisdom**. You start as a Godling with 50 Aether and no people.
2. Use the **three domain power buttons** at the bottom of the play screen. Tap a site on the Region map to open its details, then explore it for 10 Aether. Clues point to the four Creator Orbs.
3. A found Orb is announced to all gods. The next daily **Orb Hour** opens a 30-minute contest with three secret 10-minute bidding rounds. Bid and wait for the rounds to resolve.
4. Win an empty Orb to become a Creator, then design your species: pick a habitat, a body plan, and exactly three traits.
5. Guide your people: answer dilemmas, set work, build and store food, appoint a proxy, make pacts with rival gods, and fight wars when talks fail.
6. The season lasts 42 days (six Ages). The Chronicle keeps the history, and the Results screen shows season titles.

Open a **menu** at the top: World, People, Gods, Chronicle, Settings. Contest and War appear when they matter and show a badge. On a phone, details open in a bottom sheet you can close; on desktop they open in a side panel. Only one panel is open at a time.

Top bar: Aether, Spark (Creators only), the day, and the Orb Hour countdown. Objective card on the play screen can be minimized with × and reopened from the **Objective** pill.

## First-session guide
A short guided tour runs at the start: explore, find an Orb, bid, design a species, and answer a first dilemma. You can skip it at any step. It does not depend on computer gods bidding gently.

## Settings
- **Sound:** mute/unmute the synthesized effects and ambient pad.
- **Reduced motion:** turns off drifting, pulse, and transition animation.
- **Save:** export your save as text, import a saved text, or reset the game.
- **Developer mode:** a drawer that is closed by default. When opened, it lets you fast-forward days, add Aether, trigger a test contest or war, reveal Orbs, change the RNG seed, and more. Time skipped in developer mode never counts as time away.

## Controls
- Mouse, touch, or keyboard: all buttons are real buttons; panels close with their × button or Escape where shown.
- Region map: tap/click a site, or drag to pan when a panel covers part of the map.
- Bidding: enter a whole number of Aether, then confirm. You can change a bid before the round resolves.

## Project files
- `src/rules/` — pure deterministic rules engine (no React, DOM, storage, clock, or `Math.random()`), content, config, and effect helpers.
- `src/ui/game/` — current game screens (World, People, Gods, Contest, War, Chronicle, Results, Settings, Species) and shared parts.
- `src/ui/` — sound, styles, and older screens that are still kept for the title and drought scenes.
- `src/assets/manifest.ts` — single manifest for every picture; see `ART_NEEDED.md` for what is final and what is placeholder.
- `src/data/` — save repository (`localStorage`, export/import/reset).
- `tests/` — Vitest rules tests and the stress simulation.
- `scripts/` — optional Chrome screenshot/playtest helpers for local checking.
- `screenshots/` — latest desktop (`desk-*`) and phone (`phone-*`) play-through captures.
- `GAME_FLOW.md` — player-facing rules and timing. `HANDOFF.md` — notes for a future server or multiplayer stage.
- `ART_NEEDED.md` — each missing or placeholder art asset with size and description.

## Known limits
- There is no online multiplayer yet. The rules layer is kept separate so a server can be added later.
- Some pictures are painted placeholders, and the species preview is a procedural SVG. See `ART_NEEDED.md`.
- A human Creator who watches a contest cannot yet pledge a Creator helper; a bidding Godling can name one. Creator helper assignment for wars is available.
