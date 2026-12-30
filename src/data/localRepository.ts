import { createEcology } from '../rules/effects';
import type { GameState } from '../rules/types';
import type { GameRepository } from './repository';

const STORAGE_KEY = 'gotlu_stage1_save_v1';

function isValidGameState(value: unknown): value is GameState {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<GameState>;
  return (
    typeof v.version === 'number' &&
    typeof v.seed === 'number' &&
    typeof v.totalMinutes === 'number' &&
    typeof v.humanGodId === 'string' &&
    typeof v.gods === 'object' &&
    v.gods !== null &&
    Array.isArray(v.godOrder) &&
    typeof v.orbs === 'object' &&
    v.orbs !== null &&
    typeof v.sites === 'object' &&
    v.sites !== null
  );
}

/** Upgrade saves made by the earlier prototype without discarding a running season. */
function upgradeGameState(state: GameState): GameState {
  for (const orb of Object.values(state.orbs)) {
    const legacyOrb = orb as typeof orb & { siteFound?: boolean };
    legacyOrb.siteFound = legacyOrb.siteFound ?? (orb.status !== 'hidden' || orb.finderGodId !== null);
    orb.speciesSnapshot = orb.speciesSnapshot ?? null;
    orb.peopleSnapshot = orb.peopleSnapshot ?? null;

    // Earlier saves kept the former ruler's civilization on that god after release.
    if (orb.carriesSpecies && !orb.speciesSnapshot && !orb.holderGodId) {
      const formerHolder = [...orb.pastHolders].reverse().find((holder) => holder.toDay !== null);
      const formerGod = formerHolder ? state.gods[formerHolder.godId] : null;
      if (formerGod?.species) orb.speciesSnapshot = structuredClone(formerGod.species);
      if (formerGod?.people) orb.peopleSnapshot = structuredClone(formerGod.people);
    }
  }

  for (const god of Object.values(state.gods)) {
    god.wardExpiresDay = god.wardExpiresDay ?? {};
    god.lateJoinerWaitUntilDay = god.lateJoinerWaitUntilDay ?? 0;
    if (god.people) {
      god.people.ageStartPopulation = god.people.ageStartPopulation ?? god.people.population;
      god.people.ecology = god.people.ecology ?? createEcology(false);
      if (god.people.proxy) {
        god.people.proxy.loyalty = god.people.proxy.loyalty ?? 3;
        god.people.proxy.flaw = god.people.proxy.flaw ?? 'proud';
      }
    }
    if (!god.progressionStage) {
      god.progressionStage = god.isCreator
        ? 'early_civilization'
        : state.activeContest?.finderGodId === god.id
          ? 'orb_contest'
          : 'godling_explore';
    }
  }
  state.version = 3;
  return state;
}

export class LocalGameRepository implements GameRepository {
  private readonly key: string;

  constructor(key = STORAGE_KEY) {
    this.key = key;
  }

  load(): GameState | null {
    try {
      const raw = window.localStorage.getItem(this.key);
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      return isValidGameState(parsed) ? upgradeGameState(parsed) : null;
    } catch {
      return null;
    }
  }

  save(state: GameState): void {
    try {
      window.localStorage.setItem(this.key, JSON.stringify(state));
    } catch {
      // Storage quota or private browsing; caller still keeps in-memory state.
    }
  }

  reset(): void {
    try {
      window.localStorage.removeItem(this.key);
    } catch {
      // Ignore storage removal errors.
    }
  }

  exportJson(state: GameState): string {
    return JSON.stringify(state, null, 2);
  }

  importJson(raw: string): { ok: true; state: GameState } | { ok: false; error: string } {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!isValidGameState(parsed)) {
        return { ok: false, error: 'Save file is missing required Gods of the Living Universe fields.' };
      }
      return { ok: true, state: upgradeGameState(parsed) };
    } catch {
      return { ok: false, error: 'Invalid JSON save file.' };
    }
  }
}
