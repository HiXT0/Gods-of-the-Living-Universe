import { GAME_CONFIG } from '../../rules/config';
import type { PlayerView } from '../../rules/types';
import { clockLabel } from './layout';

interface TopBarProps {
  view: PlayerView;
  muted: boolean;
  onToggleMute: () => void;
}

export function TopBar({ view, muted, onToggleMute }: TopBarProps) {
  const isCreator = view.self.isCreator;
  const spark = view.selfOrbSpark ?? 0;
  const orbLabel = view.inOrbHour
    ? view.activeContest?.active
      ? 'LIVE'
      : 'Now'
    : clockLabel(view.minutesUntilOrbHour);

  return (
    <header className="g-top" role="banner">
      <div className="g-top-brand">
        <span className="g-top-mark" aria-hidden="true">✦</span>
        <span className="g-top-name">Gods of the Living Universe</span>
      </div>

      <div className="g-top-stats" aria-label="Season status">
        <div className="g-stat g-stat-aether" aria-label={`Aether ${view.self.aether} of ${GAME_CONFIG.aetherCap}`}>
          <span className="g-stat-glyph" aria-hidden="true">◆</span>
          <span className="g-stat-copy">
            <small>Aether</small>
            <strong>{view.self.aether}<i>/{GAME_CONFIG.aetherCap}</i></strong>
          </span>
        </div>

        {isCreator && (
          <div className="g-stat g-stat-spark" aria-label={`Spark ${spark} of ${GAME_CONFIG.sparkMax}`}>
            <span className="g-stat-glyph" aria-hidden="true">✧</span>
            <span className="g-stat-copy">
              <small>Spark</small>
              <strong>{spark}<i>/{GAME_CONFIG.sparkMax}</i></strong>
            </span>
          </div>
        )}

        <div className="g-stat g-stat-day" aria-label={`Day ${view.day}, Age ${view.age}, hour ${view.hour}`}>
          <span className="g-stat-copy">
            <small>Day {view.day} · Age {view.age}</small>
            <strong>{String(view.hour).padStart(2, '0')}:{String(view.minute).padStart(2, '0')}</strong>
          </span>
        </div>

        <div
          className={`g-stat g-stat-orb ${view.inOrbHour ? 'live' : ''}`}
          aria-label={`Orb Hour ${view.inOrbHour ? 'now' : `in ${clockLabel(view.minutesUntilOrbHour)}`}`}
        >
          <span className="g-stat-glyph" aria-hidden="true">◉</span>
          <span className="g-stat-copy">
            <small>Orb Hour</small>
            <strong>{orbLabel}</strong>
          </span>
        </div>
      </div>

      <button
        type="button"
        className="g-mute"
        onClick={onToggleMute}
        aria-label={muted ? 'Unmute sound' : 'Mute sound'}
        title={muted ? 'Unmute sound' : 'Mute sound'}
      >
        {muted ? '🔇' : '🔊'}
        <span className="g-mute-label">{muted ? 'Off' : 'On'}</span>
      </button>
    </header>
  );
}
