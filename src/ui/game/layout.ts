import { SITES, SITE_BY_ID } from '../../rules/content';
import type { DomainId, SiteDef, SiteState } from '../../rules/types';

/** The painted region plate is 16:9; the old site atlas used a 960x620 grid. */
export const MAP_W = 960;
export const MAP_H = 540;
const OLD_H = 620;

export interface SitePos {
  x: number;
  y: number;
  labelDx: number;
  labelDy: number;
  anchor: 'start' | 'middle' | 'end';
  minZoom: number;
}

const MOON_LAYOUT: Record<string, { x: number; y: number; labelDx: number; labelDy: number; anchor: 'start' | 'middle' | 'end' }> = {
  lunar_mare: { x: 270, y: 245, labelDx: 0, labelDy: -26, anchor: 'middle' },
  lunar_glass: { x: 360, y: 345, labelDx: 18, labelDy: 18, anchor: 'start' },
  lunar_arch: { x: 610, y: 200, labelDx: 0, labelDy: -26, anchor: 'middle' },
  lunar_well: { x: 690, y: 330, labelDx: -18, labelDy: 22, anchor: 'end' },
};

export const SITE_POS: Record<string, SitePos> = Object.fromEntries(
  SITES.map((s) => {
    if (s.body === 'moon') {
      const m = MOON_LAYOUT[s.id] ?? { x: 480, y: 270, labelDx: 0, labelDy: -22, anchor: 'middle' as const };
      return [s.id, { ...m, minZoom: s.minZoomToShow }];
    }
    return [
      s.id,
      {
        x: s.x,
        y: (s.y / OLD_H) * MAP_H,
        labelDx: s.labelDx,
        labelDy: s.labelDy * (MAP_H / OLD_H),
        anchor: s.labelAnchor,
        minZoom: s.minZoomToShow,
      },
    ];
  }),
);

export const BODY_SITES: Record<'planet' | 'moon', SiteDef[]> = {
  planet: SITES.filter((s) => s.body === 'planet'),
  moon: SITES.filter((s) => s.body === 'moon'),
};

export interface SiteLook {
  kind: string;
  label: string;
  explored: boolean;
  hasClue: boolean;
  orb: null | { id: string; name: string; status: string; clueRevealed: boolean; holderGodId: string | null; siteFound: boolean };
  owner: { godId: string; name: string; color: string; isSelf: boolean } | null;
  inWar: boolean;
  objective: boolean;
}

export const HOME_COLORS = ['#FFC46B', '#D88BB5', '#4F9DA6', '#E07A47', '#D9B26A', '#A996C4', '#7BC5CC', '#F2E8D5'];

export const DOMAIN_COLOR: Record<DomainId, string> = {
  water: '#6FC7D0',
  fire: '#F08A5D',
  wisdom: '#E4C17B',
};

export const DOMAIN_GLYPH: Record<DomainId, string> = {
  water: '≈',
  fire: '△',
  wisdom: '◇',
};

export function clockLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h <= 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${String(m).padStart(2, '0')}m`;
}

export function signed(n: number, digits = 0): string {
  const rounded = digits > 0 ? Number(n.toFixed(digits)) : Math.round(n);
  return `${rounded > 0 ? '+' : ''}${rounded}`;
}

export function siteName(id: string | null | undefined): string {
  if (!id) return 'Unknown';
  return SITE_BY_ID[id]?.name ?? id;
}

export function siteStateLabel(site: SiteState | undefined): string {
  const exploredByAny = (site?.exploredBy.length ?? 0) > 0;
  if (exploredByAny) return `Explored on Day ${site?.lastVisitedDay ?? '—'} by ${site?.exploredBy.length ?? 0} god(s)`;
  return 'Unexplored wild land';
}

export function siteLook(
  site: SiteDef,
  sites: Record<string, SiteState>,
  orbs: { id: string; name: string; status: string; siteId: string | null; siteFound: boolean; clueRevealed: boolean; clueSiteIds: string[]; holderGodId: string | null }[],
  owners: { godId: string; name: string; homeSiteId: string | null; isSelf: boolean }[],
  warSiteIds: string[],
  objectiveSiteId: string | null,
  homeColors: Map<string, string>,
): SiteLook {
  const st = sites[site.id];
  const explored = (st?.exploredBy.length ?? 0) > 0;
  const orb = orbs.find(
    (o) =>
      o.siteId === site.id ||
      (o.status === 'hidden' && o.siteFound && o.siteId === site.id) ||
      (o.status === 'hidden' && o.clueRevealed && o.clueSiteIds.includes(site.id)),
  );
  const clue = Boolean(orbs.some((o) => o.status === 'hidden' && o.clueRevealed && o.clueSiteIds.includes(site.id)));
  const owner = owners.find((g) => g.homeSiteId === site.id) ?? null;
  return {
    kind: site.icon,
    label: site.name,
    explored,
    hasClue: clue,
    orb: orb
      ? {
          id: orb.id,
          name: orb.name,
          status: orb.status,
          clueRevealed: orb.clueRevealed,
          holderGodId: orb.holderGodId,
          siteFound: orb.siteFound,
        }
      : null,
    owner: owner
      ? {
          godId: owner.godId,
          name: owner.name,
          color: owner.isSelf ? '#FFC46B' : homeColors.get(owner.godId) ?? '#D88BB5',
          isSelf: owner.isSelf,
        }
      : null,
    inWar: warSiteIds.includes(site.id),
    objective: objectiveSiteId === site.id,
  };
}

export const WAR_STAKE_INFO: Record<string, { title: string; risk: string; effect: string }> = {
  orb: {
    title: 'Orb',
    risk: 'Loser gives up the Orb; it returns to hiding or passes to the named Godling beneficiary.',
    effect: 'A Godling attack on an Orb needs at least two Godlings on the attacking side.',
  },
  territory: {
    title: 'Territory',
    risk: 'For 7 days the winner’s people gain +2 Food/day and the loser’s people lose 3 Food/day.',
    effect: 'Land and hunting grounds change hands without killing the people.',
  },
  research: {
    title: 'Research',
    risk: 'For 7 days the winner’s people gain +2 Knowledge/day and the loser’s people lose 3 Knowledge/day.',
    effect: 'Archives and tools are carried away as spoils.',
  },
  tribute: {
    title: 'Tribute',
    risk: 'The loser pays 5 Aether/day to the winner for 7 days.',
    effect: 'A steady flow of Aether, no land or Orb changes hands.',
  },
};

export const STAGE_LABEL: Record<string, string> = {
  godling_explore: 'Godling · exploring',
  orb_contest: 'Godling · claiming an Orb',
  species_design: 'Creator · designing a species',
  early_civilization: 'Creator · Early Civilization',
};

export const DIRECTION_INFO: Record<string, { title: string; desc: string; effect: string }> = {
  explore: { title: 'Explore', desc: 'Send scouts and map new ground.', effect: '+40% Food yield, +2 Knowledge/day, +1 exploration pace.' },
  grow: { title: 'Grow', desc: 'Clear fields and raise more children.', effect: '+40% Food yield and faster population growth.' },
  learn: { title: 'Learn', desc: 'Keep scholars and copy the archives.', effect: '+2 Knowledge and +1 Cooperation/day.' },
  defend: { title: 'Defend', desc: 'Build dikes and watch the borders.', effect: '+0.35 growth safety, less shortage loss; ignores expansion.' },
};

export const HABITAT_INFO: Record<string, { name: string; blurb: string; palette: [string, string] }> = {
  wetland: { name: 'Wetland', blurb: 'Marsh, reed and shallow water', palette: ['#233a3b', '#4f8a83'] },
  coast: { name: 'Coast', blurb: 'Salt air, tides and dunes', palette: ['#1e3147', '#4f9da6'] },
  highland: { name: 'Highland', blurb: 'Cold peaks and cloud terraces', palette: ['#28304e', '#8f86b8'] },
  desert: { name: 'Desert', blurb: 'Amber heat and hidden wells', palette: ['#4a2c24', '#d88b5c'] },
  water: { name: 'Water', blurb: 'Deep currents and vents', palette: ['#122342', '#2f7f9c'] },
  cold: { name: 'Cold', blurb: 'Frost, snow and long nights', palette: ['#253352', '#a7c4de'] },
  hot: { name: 'Hot', blurb: 'Vents, embers and warm stone', palette: ['#4b201a', '#d86a3a'] },
  dark: { name: 'Dark', blurb: 'Caves and moon-shadow', palette: ['#1b1636', '#6e5a9e'] },
};

export const BODY_PLAN_INFO: Record<string, { name: string; blurb: string }> = {
  amphibious: { name: 'Amphibious', blurb: 'Sleek reed-cloaked swimmers with finned crests' },
  biped: { name: 'Biped', blurb: 'Tall walkers with clever hands and woven mantles' },
  winged: { name: 'Winged', blurb: 'Light-boned gliders with bright shoulder feathers' },
  burrower: { name: 'Burrower', blurb: 'Low sturdy diggers with stone-plated backs' },
  crustacean: { name: 'Crustacean', blurb: 'Shelled tide-kin with many jointed arms' },
};
