import { useState } from 'react';
import { GAME_CONFIG } from '../../rules/config';
import type { GameCommand, PlayerView } from '../../rules/types';

interface DevPanelProps {
  view: PlayerView;
  onDispatch: (cmd: GameCommand) => void;
}

export function DevPanel({ view, onDispatch }: DevPanelProps) {
  const [seedInput, setSeedInput] = useState(String(view.seed));
  const [targetId, setTargetId] = useState(view.others[0]?.id ?? '');

  return (
    <section className="dev-panel" aria-label="Developer fast-forward panel">
      <div className="spread">
        <strong style={{ fontSize: '0.82rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Developer mode
        </strong>
        <span className="muted mono-num">Seed {view.seed}</span>
      </div>

      <div className="row">
        <button type="button" className="compact primary" onClick={() => onDispatch({ type: 'DEV_UNLOCK' })}>
          Fill Aether and Spark, show all clues
        </button>
        <button type="button" className="compact primary"
          onClick={() => onDispatch({ type: 'DEV_SKIP', minutes: view.activeContest?.active ? view.activeContest.minutesLeftInRound : view.minutesUntilOrbHour || 1440 })}>
          {view.activeContest?.active ? 'Finish this bid round' : 'Jump to Orb Hour'}
        </button>
      </div>

      <div className="row">
        <button type="button" className="compact" onClick={() => onDispatch({ type: 'DEV_SKIP', minutes: 10 })}>
          +10 min
        </button>
        <button type="button" className="compact" onClick={() => onDispatch({ type: 'DEV_SKIP', minutes: 60 })}>
          +1 hour
        </button>
        <button type="button" className="compact" onClick={() => onDispatch({ type: 'DEV_SKIP', minutes: 60 * 24 })}>
          +1 day
        </button>
        <button
          type="button"
          className="compact"
          onClick={() => onDispatch({ type: 'DEV_SKIP', minutes: 60 * 24 * GAME_CONFIG.daysPerAge })}
        >
          +1 Age
        </button>
        <button
          type="button"
          className="compact accent"
          onClick={() =>
            onDispatch({ type: 'DEV_SKIP', minutes: 60 * 24 * GAME_CONFIG.seasonDays })
          }
        >
          Whole Season
        </button>
      </div>

      <div className="row">
        <button
          type="button"
          className="compact primary"
          onClick={() => onDispatch({ type: 'DEV_GRANT_AETHER', godId: view.viewerGodId, amount: 40 })}
        >
          +40 Aether
        </button>
        <button
          type="button"
          className="compact"
          onClick={() => onDispatch({ type: 'DEV_START_CONTEST' })}
        >
          Start Orb Contest
        </button>
        <button
          type="button"
          className="compact danger"
          onClick={() => {
            if (targetId) {
              onDispatch({ type: 'DEV_START_WAR', attackerId: view.viewerGodId, defenderId: targetId });
            }
          }}
        >
          Start War
        </button>
      </div>

      <div className="grid-2">
        <label className="field">
          War Target
          <select value={targetId} onChange={(e) => setTargetId(e.target.value)}>
            {view.others.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          RNG Seed
          <div className="row" style={{ flexWrap: 'nowrap' }}>
            <input
              type="number"
              value={seedInput}
              onChange={(e) => setSeedInput(e.target.value)}
            />
            <button
              type="button"
              className="compact"
              onClick={() => {
                const parsed = Number(seedInput);
                if (Number.isFinite(parsed)) onDispatch({ type: 'DEV_SET_SEED', seed: Math.floor(parsed) });
              }}
            >
              Set
            </button>
          </div>
        </label>
      </div>
    </section>
  );
}
