import { MAP_GEOMETRY, SITES } from '../../rules/content';
import type { PlayerView, SiteDef } from '../../rules/types';

interface AtlasMapProps {
  view: PlayerView;
  selectedSiteId: string | null;
  onSelectSite: (siteId: string) => void;
}

function renderSiteGlyph(site: SiteDef, isExplored: boolean) {
  const stroke = '#393C38';
  const fill = isExplored ? '#68785B' : '#D5D0C3';
  switch (site.icon) {
    case 'mountain':
      return <polygon points="-7,6 0,-7 7,6" fill={fill} stroke={stroke} strokeWidth="1.2" />;
    case 'volcano':
      return (
        <g>
          <polygon points="-8,6 -2,-6 2,-6 8,6" fill="#C27A55" stroke={stroke} strokeWidth="1.2" />
          <path d="M -1 -8 Q 2 -13 5 -10" fill="none" stroke="#89765E" strokeWidth="1.1" />
        </g>
      );
    case 'forest':
      return (
        <g fill={isExplored ? '#68785B' : '#B7BEA9'} stroke={stroke} strokeWidth="1">
          <circle cx="-4" cy="0" r="4.5" />
          <circle cx="4" cy="1" r="4" />
          <circle cx="0" cy="-4" r="4.5" />
        </g>
      );
    case 'temple':
      return (
        <g>
          <rect x="-6" y="-2" width="12" height="8" fill="#D1AC65" stroke={stroke} strokeWidth="1.1" />
          <polygon points="-8,-2 0,-8 8,-2" fill="#F0E9D9" stroke={stroke} strokeWidth="1.1" />
        </g>
      );
    case 'ruins':
      return (
        <g fill="#D5D0C3" stroke={stroke} strokeWidth="1.1">
          <rect x="-6" y="-4" width="4" height="10" />
          <rect x="2" y="-1" width="4" height="7" />
        </g>
      );
    case 'crater':
      return <circle cx="0" cy="0" r="5.5" fill="none" stroke={stroke} strokeWidth="1.2" />;
    case 'wetland':
      return (
        <g stroke="#547D7A" strokeWidth="1.3" fill="none">
          <path d="M -6 3 Q -3 0 0 3 T 6 3" />
          <path d="M -4 -2 L -4 3 M 1 -4 L 1 2 M 4 -1 L 4 3" />
        </g>
      );
    default:
      return <circle cx="0" cy="0" r="5" fill={fill} stroke={stroke} strokeWidth="1.2" />;
  }
}

/**
 * Pure SVG antique astronomical atlas world map.
 * Fixes all prototype issues:
 *  - ZERO baked-in text inside images; every label is code-drawn with parchment halo.
 *  - The refilled river uses the exact same SVG path geometry as the dry riverbed.
 *  - The empty-hut marker is anchored to the exact SVG coordinates of villageHuts[idx].
 *  - Every site is keyboard-accessible and positioned with collision-safe label offsets.
 */
export function AtlasMap({ view, selectedSiteId, onSelectSite }: AtlasMapProps) {
  const anyRiverRefilled = Object.values(view.sites).some((s) => s.riverRefilled);
  const villageSite = view.sites.reed_village;
  const emptyHutIdx = villageSite?.emptyHutIndex ?? null;

  // Map clues & bonded/contested orbs by site
  const orbIndicators: Record<string, { type: 'clue' | 'contested' | 'bonded'; label: string }> = {};
  for (const orb of view.orbs) {
    if (orb.siteId && orb.status !== 'hidden') {
      orbIndicators[orb.siteId] = { type: orb.status, label: orb.name };
    } else if (orb.clueRevealed) {
      for (const cid of orb.clueSiteIds) {
        if (!orbIndicators[cid]) {
          orbIndicators[cid] = { type: 'clue', label: `Clue: ${orb.name}` };
        }
      }
    }
  }

  return (
    <div className="atlas-frame">
      <svg
        className="atlas-svg"
        viewBox={`0 0 ${MAP_GEOMETRY.width} ${MAP_GEOMETRY.height}`}
        role="img"
        aria-label="Astronomical atlas map of the planet and moon with 20 explorable sites"
      >
        <defs>
          <pattern id="parchment-grid" width="80" height="80" patternUnits="userSpaceOnUse">
            <path d="M 80 0 L 0 0 0 80" fill="none" stroke="#B8AE97" strokeWidth="0.6" opacity="0.55" />
          </pattern>
        </defs>

        {/* Sea / Sky base */}
        <rect x="0" y="0" width="800" height="520" fill="#E9E1CE" />
        <rect x="0" y="0" width="800" height="520" fill="url(#parchment-grid)" />

        {/* Rhumb lines */}
        <g stroke="#89765E" strokeWidth="0.5" opacity="0.32">
          <line x1="60" y1="60" x2="760" y2="480" />
          <line x1="60" y1="460" x2="620" y2="40" />
          <line x1="400" y1="0" x2="400" y2="520" />
          <line x1="0" y1="260" x2="800" y2="260" />
        </g>

        {/* Teal Coast Sea */}
        <path
          d="M 280 520 C 310 468, 370 438, 430 432 C 488 426, 526 392, 578 358 C 618 332, 650 328, 690 352 L 800 410 L 800 520 Z"
          fill="#C2D0CC"
          stroke="#547D7A"
          strokeWidth="1.5"
        />
        <path
          d="M 294 520 C 322 476, 376 448, 434 442 C 492 436, 532 404, 584 370"
          fill="none"
          stroke="#547D7A"
          strokeWidth="0.7"
          strokeDasharray="4 4"
        />

        {/* Main Continent Landmass */}
        <path
          d="M 28 34 L 560 28 C 608 78, 616 172, 612 246 C 608 308, 646 332, 678 348 C 622 332, 570 364, 518 402 C 468 438, 384 426, 314 470 L 28 492 Z"
          fill="#F0E9D9"
          stroke="#393C38"
          strokeWidth="1.4"
        />

        {/* Reed Basin flat */}
        <ellipse
          cx="192"
          cy="266"
          rx="62"
          ry="40"
          fill={anyRiverRefilled ? '#C6D5D2' : '#E2D8C1'}
          stroke="#89765E"
          strokeWidth="1"
          strokeDasharray={anyRiverRefilled ? 'none' : '4 3'}
        />

        {/* Riverbed (dry cracks OR refilled teal water using the EXACT SAME SVG path!) */}
        <g>
          {/* Bank outline */}
          <path
            d={MAP_GEOMETRY.riverPath}
            fill="none"
            stroke="#89765E"
            strokeWidth="22"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={MAP_GEOMETRY.tributaryPath}
            fill="none"
            stroke="#89765E"
            strokeWidth="11"
            strokeLinecap="round"
          />
          {/* Bed fill: stone dry OR teal refilled */}
          <path
            d={MAP_GEOMETRY.riverPath}
            fill="none"
            stroke={anyRiverRefilled ? '#547D7A' : '#E5DCC6'}
            strokeWidth="18"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={MAP_GEOMETRY.tributaryPath}
            fill="none"
            stroke={anyRiverRefilled ? '#547D7A' : '#E5DCC6'}
            strokeWidth="8"
            strokeLinecap="round"
          />
          {/* Flow dashes when refilled / crack dashes when dry */}
          <path
            d={MAP_GEOMETRY.riverPath}
            fill="none"
            stroke={anyRiverRefilled ? '#D9E5E3' : '#89765E'}
            strokeWidth={anyRiverRefilled ? '1.8' : '1'}
            strokeDasharray={anyRiverRefilled ? '8 10' : '3 9'}
            strokeLinecap="round"
          />
        </g>

        {/* Exact Village Huts & Empty-Hut Marker anchored to hut coordinates */}
        <g aria-label="Reed Folk Village huts">
          {MAP_GEOMETRY.villageHuts.map((hut, idx) => {
            const isEmpty = emptyHutIdx === idx;
            return (
              <g key={idx} transform={`translate(${hut.x}, ${hut.y})`}>
                {/* Hut body */}
                <rect
                  x={-hut.w / 2}
                  y={-hut.h / 2 + 4}
                  width={hut.w}
                  height={hut.h - 4}
                  fill="#E5DCC6"
                  stroke="#393C38"
                  strokeWidth="1.2"
                />
                {/* Thatched roof */}
                <polygon
                  points={`${-hut.w / 2 - 4},${-hut.h / 2 + 6} 0,${-hut.h / 2 - 7} ${hut.w / 2 + 4},${-hut.h / 2 + 6}`}
                  fill="#C2A373"
                  stroke="#393C38"
                  strokeWidth="1.2"
                />
                {/* Door */}
                <rect x="-4" y="1" width="8" height="10" fill="#89765E" stroke="#393C38" strokeWidth="0.9" />
                {/* Empty-hut marker sits squarely ON this exact hut */}
                {isEmpty && (
                  <g aria-label="Empty hut marker">
                    <rect
                      x={-hut.w / 2 - 1}
                      y={-hut.h / 2 + 3}
                      width={hut.w + 2}
                      height={hut.h - 2}
                      fill="none"
                      stroke="#7E452A"
                      strokeWidth="2"
                      strokeDasharray="3 2"
                    />
                    <line x1="-8" y1="-2" x2="8" y2="10" stroke="#7E452A" strokeWidth="2.2" />
                    <line x1="8" y1="-2" x2="-8" y2="10" stroke="#7E452A" strokeWidth="2.2" />
                  </g>
                )}
              </g>
            );
          })}
        </g>

        {/* Compass Rose */}
        <g transform="translate(82, 434)" opacity="0.82">
          <circle r="24" fill="#F0E9D9" stroke="#393C38" strokeWidth="1" />
          <polygon points="0,-20 4,-4 0,0 -4,-4" fill="#393C38" />
          <polygon points="0,20 4,4 0,0 -4,4" fill="#89765E" />
          <polygon points="-20,0 -4,4 0,0 -4,-4" fill="#89765E" />
          <polygon points="20,0 4,4 0,0 4,-4" fill="#393C38" />
          <text y="-26" textAnchor="middle" fontSize="9" fontFamily="Plus Jakarta Sans" fill="#393C38" fontWeight="700">
            N
          </text>
        </g>

        {/* Moon Inset Frame */}
        <g>
          <rect
            x="616"
            y="18"
            width="166"
            height="196"
            fill="#F0E9D9"
            stroke="#393C38"
            strokeWidth="1.2"
          />
          <text
            x="699"
            y="34"
            textAnchor="middle"
            fontSize="10"
            fontFamily="Instrument Serif"
            fill="#393C38"
            letterSpacing="1"
          >
            LUNAR ORBIT • INSET
          </text>
          <circle
            cx={MAP_GEOMETRY.moonCenter.cx}
            cy={MAP_GEOMETRY.moonCenter.cy}
            r={MAP_GEOMETRY.moonCenter.r}
            fill="#DFD9C9"
            stroke="#393C38"
            strokeWidth="1.3"
          />
          <circle cx="678" cy="118" r="14" fill="none" stroke="#89765E" strokeWidth="0.7" opacity="0.6" />
          <circle cx="722" cy="132" r="10" fill="none" stroke="#89765E" strokeWidth="0.7" opacity="0.6" />
        </g>

        {/* Code-drawn Legend */}
        <g transform="translate(18, 12)">
          <rect x="0" y="0" width="212" height="24" fill="#F6F1E4" stroke="#393C38" strokeWidth="0.9" />
          <text x="10" y="15" fontSize="9.5" fontFamily="Plus Jakarta Sans" fill="#393C38" fontWeight="600">
            River: {anyRiverRefilled ? 'REFILLED' : 'DRY'} • Empty Hut: {emptyHutIdx !== null ? 'MARKED' : 'RESETTLED'}
          </text>
        </g>

        {/* Interactive Site Pins + Collision-Safe Labels */}
        {SITES.map((site) => {
          const sState = view.sites[site.id];
          const isExplored = sState?.exploredBy.includes(view.viewerGodId) ?? false;
          const isSelected = selectedSiteId === site.id;
          const orbInd = orbIndicators[site.id];

          return (
            <g
              key={site.id}
              className="map-site-btn"
              transform={`translate(${site.x}, ${site.y})`}
              role="button"
              tabIndex={0}
              aria-label={`${site.name} (${isExplored ? 'Explored' : 'Unexplored'})${orbInd ? ` - ${orbInd.label}` : ''}`}
              onClick={() => onSelectSite(site.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectSite(site.id);
                }
              }}
            >
              {/* Selection ring */}
              <circle
                className="pin-ring"
                r={isSelected ? 17 : 13}
                fill={isSelected ? 'rgba(209, 172, 101, 0.35)' : 'transparent'}
                stroke={isSelected ? '#393C38' : 'transparent'}
                strokeWidth={isSelected ? 1.8 : 0}
              />

              {/* Orb indicator halo */}
              {orbInd && (
                <circle
                  r={15}
                  fill="none"
                  stroke={orbInd.type === 'bonded' ? '#547D7A' : orbInd.type === 'contested' ? '#C27A55' : '#D1AC65'}
                  strokeWidth="2.4"
                  strokeDasharray={orbInd.type === 'clue' ? '4 2' : 'none'}
                />
              )}

              {/* Site glyph (skip extra icon on village center so huts remain crisp) */}
              {!site.isHutVillage && renderSiteGlyph(site, isExplored)}

              {/* Label with crisp parchment halo so text never blends or gets covered */}
              <text
                x={site.labelDx}
                y={site.labelDy}
                textAnchor={site.labelAnchor}
                fontSize={site.body === 'moon' ? '9' : '10'}
                fontFamily="Plus Jakarta Sans"
                fontWeight={isSelected ? '700' : '600'}
                fill="#393C38"
                stroke="#F0E9D9"
                strokeWidth="3.5"
                paintOrder="stroke"
                style={{ pointerEvents: 'none' }}
              >
                {site.name}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
