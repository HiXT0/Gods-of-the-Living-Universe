import type { GameState } from '../rules/types';

/**
 * Repository interface separating persistence from rules and UI.
 * Stage 2 replaces LocalGameRepository with an HTTP/WebSocket implementation
 * behind this exact contract.
 */
export interface GameRepository {
  load(): GameState | null;
  save(state: GameState): void;
  reset(): void;
  exportJson(state: GameState): string;
  importJson(raw: string): { ok: true; state: GameState } | { ok: false; error: string };
}
