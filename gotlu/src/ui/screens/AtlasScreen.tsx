import { ASSET_MANIFEST } from '../../assets/manifest';
import { SITE_BY_ID } from '../../rules/content';
import type { GameCommand, PlayerView } from '../../rules/types';
import { getTrustBand } from '../../rules/view';
import { AtlasMap } from '../components/AtlasMap';
import type { ScreenId } from '../components/BottomNav';

interface AtlasScreenProps {
  view: PlayerView;
  selectedSiteId: string | null;
  onSelectSite: (siteId: string) => void;
  onNavigate: (screen: ScreenId) => void;
  onDispatch: (cmd: GameCommand) => void;
}

export function AtlasScreen({ view, selectedSiteId, onSelectSite, onNavigate, onDispatch }: AtlasScreenProps) {
  const trustBand = getTrustBand(view.self.people.trust);
  const portrait = ASSET_MANIFEST.portraits[view.self.people.mood];
  const activeSite = selectedSiteId ? SITE_BY_ID[selectedSiteId] : null;
  const activeWars = view.wars.filter((w) => w.active);

  return (
    <div className="stack">
      {/* First-time guide to reach a meaningful choice within 2 minutes */}
      {!view.tutorialDismissed && (
        <section className="card" style={{ borderLeft: '4px solid var(--ochre)' }} aria-label="First-time guide">
          <div className="spread">
            <h3>First Steps in the Atlas</h3>
            <button
              type="button"
              className="compact"
              onClick={() => onDispatch({ type: 'DISMISS_TUTORIAL' })}
            >
              Dismiss
            </button>
          </div>
          <p className="muted" style={{ margin: 0 }}>
            1. Tap a site on the map below to explore for Orb clues, or open <strong>My People</strong> to answer your first dilemma.
            2. Cast a domain ability in <strong>My God</strong> (try <em>Call the Rain</em> for Water to refill the dry riverbed!).
          </p>
          <div className="row">
            <button type="button" className="primary compact" onClick={() => onNavigate('people')}>
              Answer First Dilemma
            </button>
            <button type="button" className="compact" onClick={() => onNavigate('god')}>
              Cast Domain Ability
            </button>
          </div>
        </section>
      )}

      {/* Main SVG Astronomical Atlas Map */}
      <AtlasMap
        view={view}
        selectedSiteId={selectedSiteId}
        onSelectSite={(id) => {
          onSelectSite(id);
          onNavigate('site');
        }}
      />

      {/* Quick status card matching prototype spirit */}
      <section className="card">
        <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'center' }}>
          <div className="portrait-box">
            <img src={portrait} alt={`${view.self.people.name} mood: ${view.self.people.mood}`} />
          </div>
          <div className="stack" style={{ gap: '4px', flex: 1 }}>
            <div className="spread">
              <strong style={{ fontFamily: 'var(--font-title)', fontSize: '1.25rem' }}>
                {view.self.people.proxy.name}
              </strong>
              <span className={`badge ${trustBand === 'Devoted' ? 'moss' : trustBand === 'Hostile' ? 'clay' : 'ochre'}`}>
                Trust: {trustBand} ({view.self.people.trust})
              </span>
            </div>
            <p className="speech" style={{ margin: 0 }}>
              “{view.self.people.lastReactionReason}”
            </p>
            <div className="row">
              <button type="button" className="compact" onClick={() => onNavigate('people')}>
                My People ({view.self.people.population})
              </button>
              <button type="button" className="compact" onClick={() => onNavigate('contest')}>
                Orb Contest
              </button>
              {activeWars.length > 0 && (
                <button type="button" className="compact danger" onClick={() => onNavigate('war')}>
                  Active War ({activeWars.length})
                </button>
              )}
              <button type="button" className="compact" onClick={() => onNavigate('settings')}>
                Settings
              </button>
            </div>
          </div>
        </div>
      </section>

      {activeSite && (
        <section className="card-subtle spread">
          <div>
            <strong>{activeSite.name}</strong>
            <div className="muted">{activeSite.wildLife}</div>
          </div>
          <button type="button" className="compact primary" onClick={() => onNavigate('site')}>
            Inspect Site
          </button>
        </section>
      )}
    </div>
  );
}
