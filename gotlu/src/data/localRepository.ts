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
      return isValidGameState(parsed) ? parsed : null;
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
      return { ok: true, state: parsed };
    } catch {
      return { ok: false, error: 'Invalid JSON save file.' };
    }
  }
}
