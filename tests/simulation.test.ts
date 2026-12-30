import { describe, expect, it } from 'vitest';
import { runFullSeasonSimulation } from '../src/rules';

describe('100 Seeded Season Stress Simulation', () => {
  it('runs 100 full 6-week seasons with no crashes, negative values, or stuck Orbs', () => {
    const titleCounts: Record<string, Record<string, number>> = {};

    for (let i = 1; i <= 100; i += 1) {
      const state = runFullSeasonSimulation(1000 + i * 37);
      expect(state.seasonEnded).toBe(true);
      expect(state.activeContest).toBeNull();

      for (const god of Object.values(state.gods)) {
        expect(god.aether).toBeGreaterThanOrEqual(0);
        // Spark lives on the Orb (Plan v7)
        if (god.people) {
          expect(god.people.population).toBeGreaterThanOrEqual(10);
          expect(god.people.food).toBeGreaterThanOrEqual(0);
          expect(god.people.knowledge).toBeGreaterThanOrEqual(0);
          expect(god.people.cooperation).toBeGreaterThanOrEqual(0);
          expect(god.people.trust).toBeGreaterThanOrEqual(0);
        }
      }

      for (const orb of Object.values(state.orbs)) {
        // No Orb stuck in contested state after season close
        expect(orb.status).not.toBe('contested');
        expect(orb.spark).toBeGreaterThanOrEqual(0);
      }

      for (const [title, awards] of Object.entries(state.seasonTitles)) {
        titleCounts[title] = titleCounts[title] ?? {};
        for (const award of awards) {
          titleCounts[title][award.godId] = (titleCounts[title][award.godId] ?? 0) + 1;
        }
      }
    }

    // Emit balance telemetry so test logs show who wins titles
    console.log('100-Season Title Distribution:', JSON.stringify(titleCounts, null, 2));
  }, 60_000);
});
