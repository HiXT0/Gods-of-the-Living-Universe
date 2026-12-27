export type ScreenId =
  | 'atlas'
  | 'site'
  | 'god'
  | 'people'
  | 'species'
  | 'contest'
  | 'pantheon'
  | 'war'
  | 'chronicle'
  | 'results'
  | 'settings';

interface BottomNavProps {
  active: ScreenId;
  onNavigate: (screen: ScreenId) => void;
}

const NAV_ITEMS: { id: ScreenId; label: string; glyph: string }[] = [
  { id: 'atlas', label: 'Atlas', glyph: '☉' },
  { id: 'pantheon', label: 'Pantheon', glyph: '◈' },
  { id: 'chronicle', label: 'Chronicle', glyph: '§' },
  { id: 'god', label: 'My God', glyph: '✦' },
  { id: 'people', label: 'My People', glyph: '⌂' },
];

export function BottomNav({ active, onNavigate }: BottomNavProps) {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      {NAV_ITEMS.map((item) => {
        const isCurrent =
          active === item.id ||
          (item.id === 'atlas' && (active === 'site' || active === 'contest')) ||
          (item.id === 'pantheon' && active === 'war') ||
          (item.id === 'god' && active === 'species') ||
          (item.id === 'chronicle' && active === 'results');
        return (
          <button
            key={item.id}
            type="button"
            className={`nav-item ${isCurrent ? 'active' : ''}`}
            aria-current={isCurrent ? 'page' : undefined}
            onClick={() => onNavigate(item.id)}
          >
            <span aria-hidden="true" style={{ fontSize: '1rem' }}>
              {item.glyph}
            </span>
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
