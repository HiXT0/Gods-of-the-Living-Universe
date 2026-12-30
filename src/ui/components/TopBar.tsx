import { GAME_CONFIG } from '../../rules/config';
import type { PlayerView } from '../../rules/types';
import type { ScreenId } from './BottomNav';

interface TopBarProps {
  view: PlayerView;
  activeScreen: ScreenId;
  muted: boolean;
  onNavigate: (screen: ScreenId) => void;
  onToggleMute: () => void;
  onOpenSettings: () => void;
}

const DESKTOP_NAV: { id: ScreenId; label: string; glyph: string }[] = [
  { id: 'atlas', label: 'Atlas', glyph: '☉' },
  { id: 'pantheon', label: 'Pantheon', glyph: '◈' },
  { id: 'chronicle', label: 'Chronicle', glyph: '§' },
  { id: 'god', label: 'My God', glyph: '✦' },
  { id: 'people', label: 'My People', glyph: '⌂' },
];

function formatCountdown(minutes: number): string {
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs > 0) return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  return `${mins}m`;
}

export function TopBar({
  view,
  activeScreen,
  muted,
  onNavigate,
  onToggleMute,
  onOpenSettings,
}: TopBarProps) {
  const aetherPct = Math.min(100, Math.round((view.self.aether / GAME_CONFIG.aetherCap) * 100));
  const orbSpark = view.selfOrbSpark ?? 0;
  const sparkPct = Math.min(100, Math.round((orbSpark / GAME_CONFIG.sparkMax) * 100));

  return (
    <header className="celestial-top-bar" role="banner">
      <div className="celestial-top-stats">
        <div className="top-pill orb-pill">
          <span className="pill-label">Orb Hour</span>
          <span className="pill-value mono-num">
            {view.inOrbHour ? 'LIVE' : formatCountdown(view.minutesUntilOrbHour)}
          </span>
        </div>

        <div className="top-meter" aria-label={`Aether ${view.self.aether} of ${GAME_CONFIG.aetherCap}`}>
          <div className="top-meter-head">
            <span>Aether</span>
            <span className="mono-num">{view.self.aether}</span>
          </div>
          <div className="top-meter-track">
            <div className="top-meter-fill aether" style={{ width: `${aetherPct}%` }} />
          </div>
        </div>

        {view.self.isCreator && (
          <div className="top-meter" aria-label={`Spark ${orbSpark} of ${GAME_CONFIG.sparkMax}`}>
            <div className="top-meter-head">
              <span>Spark</span>
              <span className="mono-num">{orbSpark}</span>
            </div>
            <div className="top-meter-track">
              <div className="top-meter-fill spark" style={{ width: `${sparkPct}%` }} />
            </div>
          </div>
        )}
      </div>

      {/* Desktop-only inline celestial navigation bar */}
      <nav className="desktop-top-nav" aria-label="Primary navigation">
        {DESKTOP_NAV.map((item) => {
          const isCurrent =
            activeScreen === item.id ||
            (item.id === 'atlas' && (activeScreen === 'site' || activeScreen === 'contest')) ||
            (item.id === 'pantheon' && activeScreen === 'war') ||
            (item.id === 'god' && activeScreen === 'species') ||
            (item.id === 'chronicle' && activeScreen === 'results');
          return (
            <button
              key={item.id}
              type="button"
              className={`desktop-nav-btn ${isCurrent ? 'active' : ''}`}
              aria-current={isCurrent ? 'page' : undefined}
              onClick={() => onNavigate(item.id)}
            >
              <span aria-hidden="true">{item.glyph}</span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="celestial-top-actions">
        <button
          type="button"
          className="top-icon-btn"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
          title={muted ? 'Unmute sound' : 'Mute sound'}
        >
          {muted ? '♪×' : '♪'}
        </button>
        <button
          type="button"
          className="top-icon-btn"
          onClick={onOpenSettings}
          aria-label="Open menu and settings"
        >
          ☰
        </button>
      </div>
    </header>
  );
}
