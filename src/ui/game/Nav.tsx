import type { PlayerView } from '../../rules/types';
import { NavGlyph } from './glyphs';

export type GameScreen =
  | 'world'
  | 'people'
  | 'gods'
  | 'chronicle'
  | 'settings'
  | 'contest'
  | 'war'
  | 'species'
  | 'results';

interface NavProps {
  view: PlayerView;
  active: GameScreen;
  onNavigate: (screen: GameScreen) => void;
}

interface NavItem {
  id: GameScreen;
  label: string;
  glyph: string;
  badge?: string;
  live?: boolean;
}

export function Nav({ view, active, onNavigate }: NavProps) {
  const selfId = view.viewerGodId;
  const myActiveWar = view.wars.find(
    (w) => w.active && (w.attackerId === selfId || w.defenderId === selfId || w.attackerAllies.includes(selfId) || w.defenderAllies.includes(selfId)),
  );
  const anyActiveWar = view.wars.some((w) => w.active);
  const contest = view.activeContest;
  const items: NavItem[] = [
    { id: 'world', label: 'World', glyph: 'world' },
    { id: 'people', label: 'People', glyph: 'people' },
    { id: 'gods', label: 'Gods', glyph: 'gods' },
    { id: 'chronicle', label: 'Chronicle', glyph: 'chronicle' },
  ];
  if (contest) {
    items.push({
      id: 'contest',
      label: 'Contest',
      glyph: 'contest',
      badge: contest.active ? 'LIVE' : 'REVEAL',
      live: true,
    });
  }
  if (anyActiveWar) {
    items.push({
      id: 'war',
      label: 'War',
      glyph: 'war',
      badge: myActiveWar ? (myActiveWar.rounds.length >= 3 ? 'RESULT' : `R${myActiveWar.currentRound}`) : 'WAR',
      live: Boolean(myActiveWar),
    });
  }
  items.push({ id: 'settings', label: 'Settings', glyph: 'settings' });

  const activeAlias = active === 'species' ? 'people' : active === 'results' ? 'chronicle' : active;

  return (
    <nav className={`g-nav ${items.length > 5 ? 'crowded' : ''}`} aria-label="Main menu">
      {items.map((item) => {
        const isActive = activeAlias === item.id;
        return (
          <button
            key={item.id}
            type="button"
            className={`g-nav-btn ${isActive ? 'active' : ''} ${item.live ? 'live' : ''}`}
            aria-current={isActive ? 'page' : undefined}
            onClick={() => onNavigate(item.id)}
          >
            <span className="g-nav-icon" aria-hidden="true">
              <NavGlyph id={item.glyph} />
              {item.badge && <span className="g-nav-badge">{item.badge}</span>}
            </span>
            <span className="g-nav-label">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
