# Gods of the Living Universe — Stage 1

A complete, server-less browser game built with **TypeScript (strict mode)**, **React**, **Vite**, **SVG**, and **Vitest**. Designed phone-first (`360px+`) and desktop-ready in an antique astronomical atlas aesthetic.

## Quick Start

```bash
npm install
npm run dev       # Start local dev server
npm test          # Run unit tests + 100-seeded-season stress simulation
npm run typecheck # Run strict TypeScript check (tsc --noEmit)
npm run build     # Typecheck + production build into dist/
npm run preview   # Preview the production build locally
```

To run only the fast rules unit tests without the 100-season simulation:

```bash
npx vitest run tests/rules.test.ts
```

## Playing a Full Season Quickly (Phone or Desktop)

1. Enter your divine name, choose **Water**, **Fire**, or **Wisdom**, and keep or change the deterministic season seed.
2. On the **Atlas**, tap any site to explore for Orb clues, open **My People** to answer dilemmas, or open **My God** to cast domain abilities.
3. Open **Settings → Developer Panel: SHOWN** to fast-forward time (`+10 min`, `+1 hour`, `+1 day`, `+1 Age`, `Whole Season`), grant Aether, trigger an Orb contest or war, or change the RNG seed.

## Architecture

Three strictly separated layers:

- `src/rules/` — Pure deterministic functions (no React, DOM, `localStorage`, `Date.now()`, or `Math.random()`).
- `src/data/` — Single `GameRepository` interface with `LocalGameRepository` (`localStorage`, save/export/import/reset).
- `src/ui/` — Phone-first React UI reading only `PlayerView` (filtered per-player visibility).
- `src/assets/manifest.ts` — Single manifest for all temporary art assets (`public/assets/`).

See `HANDOFF.md` for the full Stage 2 backend handoff guide, visibility rules, scheduled jobs, rule conflicts, and 100-season balance findings.
