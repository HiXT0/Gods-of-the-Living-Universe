import { GAME_CONFIG } from '../../rules/config';
import { SITE_BY_ID } from '../../rules/content';
import type { GameCommand, PlayerView } from '../../rules/types';
import type { ScreenId } from '../components/BottomNav';

interface SiteDetailScreenProps {
  view: PlayerView;
  siteId: string | null;
  onNavigate: (screen: ScreenId) => void;
  onDispatch: (cmd: GameCommand) => void;
}

export function SiteDetailScreen({ view, siteId, onNavigate, onDispatch }: SiteDetailScreenProps) {
  const site = (siteId && SITE_BY_ID[siteId]) || SITE_BY_ID.reed_village;
  const sState = view.sites[site.id];
  const isExplored = sState?.exploredBy.includes(view.viewerGodId) ?? false;
  const clueOrbs = view.orbs.filter((o) => o.clueRevealed && o.clueSiteIds.includes(site.id));
  const locatedOrbs = view.orbs.filter((o) => o.siteId === site.id);

  return (
    <div className="stack">
      <div className="spread">
        <h2>{site.name}</h2>
        <button type="button" className="compact" onClick={() => onNavigate('atlas')}>
          ← Back to Atlas
        </button>
      </div>

      <section className="card">
        <div className="row">
          <span className="badge">{site.body === 'moon' ? 'Moon' : 'Planet'}</span>
          <span className="badge moss">{site.biome}</span>
          <span className={`badge ${isExplored ? 'teal' : ''}`}>
            {isExplored ? 'Explored' : 'Unexplored'}
          </span>
        </div>

        <p style={{ margin: '4px 0' }}>{site.description}</p>
        <p className="muted" style={{ margin: 0 }}>
          <strong>Wild Life:</strong> {site.wildLife}
        </p>

        {site.isRiverSite && (
          <p className="muted" style={{ margin: 0 }}>
            <strong>Hydrology:</strong> {sState?.riverRefilled ? 'River refilled and flowing.' : 'Riverbed is currently dry.'}
          </p>
        )}

        {site.isHutVillage && (
          <p className="muted" style={{ margin: 0 }}>
            <strong>Village Huts:</strong>{' '}
            {sState?.emptyHutIndex !== null
              ? `Hut #${(sState?.emptyHutIndex ?? 0) + 1} stands empty (marked directly on the hut).`
              : 'All village huts are occupied.'}
          </p>
        )}

        {clueOrbs.length > 0 && (
          <div className="card-subtle">
            <strong>Orb Clue Present:</strong> {clueOrbs.map((o) => o.name).join(', ')}
          </div>
        )}

        {locatedOrbs.length > 0 && (
          <div className="card-subtle">
            <strong>Orb Here:</strong>{' '}
            {locatedOrbs.map((o) => `${o.name} (${o.status !== 'hidden' ? o.status : o.siteFound ? 'found; awaiting Orb Hour' : 'sensed by your domain'})`).join(', ')}
          </div>
        )}

        <div className="row">
          <button
            type="button"
            className="primary"
            disabled={isExplored || view.self.aether < GAME_CONFIG.aetherExploreCost}
            onClick={() => onDispatch({ type: 'EXPLORE_SITE', godId: view.viewerGodId, siteId: site.id })}
          >
            {isExplored ? 'Already Explored' : `Explore Site (-${GAME_CONFIG.aetherExploreCost} Aether)`}
          </button>
        </div>
      </section>
    </div>
  );
}
