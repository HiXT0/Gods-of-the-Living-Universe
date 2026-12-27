import { GAME_CONFIG } from '../../rules/config';
import type { PlayerView } from '../../rules/types';

interface TopBarProps {
  view: PlayerView;
  onOpenContest: () => void;
}

function formatCountdown(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function TopBar({ view, onOpenContest }: TopBarProps) {
  const aetherCap = view.self.isCreator ? GAME_CONFIG.aetherCreatorCap : GAME_CONFIG.aetherCap;
  const aetherPct = Math.min(100, Math.round((view.self.aether / aetherCap) * 100));
  const sparkPct = Math.min(100, Math.round((view.self.spark / GAME_CONFIG.sparkMax) * 100));

  return (
    <header className="top-bar">
      <div className="top-bar-row">
        <span className="atlas-brand">Gods of the Living Universe</span>
        <button
          type="button"
          className={`orb-timer ${view.inOrbHour || view.activeContest?.active ? 'active' : ''}`}
          style={{ minHeight: '34px', padding: '2px 8px' }}
          onClick={onOpenContest}
          aria-label="Open Orb Contest"
        >
          {view.activeContest?.active
            ? `ORB HOUR R${view.activeContest.round} • ${view.activeContest.minutesLeftInRound}m`
            : `Orb Hour in ${formatCountdown(view.minutesUntilOrbHour)}`}
        </button>
      </div>
      <div className="top-bar-row">
        <span className="muted mono-num" style={{ fontWeight: 600 }}>
          Day {view.day}/{GAME_CONFIG.seasonDays} • Age {view.age} • {String(view.hour).padStart(2, '0')}:
          {String(view.minute).padStart(2, '0')}
        </span>
        <div className="meters">
          <div className="meter" aria-label={`Aether ${view.self.aether} of ${aetherCap}`}>
            <div className="meter-head">
              <span>Aether</span>
              <span>
                {view.self.aether}/{aetherCap}
              </span>
            </div>
            <div className="meter-track">
              <div className="meter-fill aether" style={{ width: `${aetherPct}%` }} />
            </div>
          </div>

          {view.self.isCreator && (
            <div className="meter" aria-label={`Spark ${view.self.spark} of ${GAME_CONFIG.sparkMax}`}>
              <div className="meter-head">
                <span>Spark</span>
                <span>
                  {view.self.spark}/{GAME_CONFIG.sparkMax}
                </span>
              </div>
              <div className="meter-track">
                <div className="meter-fill spark" style={{ width: `${sparkPct}%` }} />
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
