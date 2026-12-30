import { CELESTIAL_BODIES, SITE_BY_ID } from '../../rules/content';
import type { CelestialBodyDef, PlayerView, PublicOrbView } from '../../rules/types';

interface SolarSystemMapProps {
  view: PlayerView;
  selectedBodyId: string;
  onSelectBody: (bodyId: string) => void;
}

const STAR = CELESTIAL_BODIES.find((b) => b.kind === 'star')!;

// Show an Orb at its revealed clue site until its true site is found; after
// discovery, move the marker to the actual site. Unknown Orbs are not guessed.
function getOrbBodyId(orb: PublicOrbView): string | null {
  const locationId = orb.siteId ?? (orb.clueRevealed ? orb.clueSiteIds[0] : null);
  if (!locationId) return null;
  const site = SITE_BY_ID[locationId];
  if (!site) return null;
  return site.body === 'moon' ? 'selene' : 'aurelia';
}

export function SolarSystemMap({ view, selectedBodyId, onSelectBody }: SolarSystemMapProps) {
  const orbsByBody: Record<string, PublicOrbView[]> = {};
  for (const orb of view.orbs) {
    const bodyId = getOrbBodyId(orb);
    if (!bodyId) continue;
    orbsByBody[bodyId] = orbsByBody[bodyId] ?? [];
    orbsByBody[bodyId].push(orb);
  }

  const getBodyOrbs = (body: CelestialBodyDef) => orbsByBody[body.id] ?? [];

  return (
    <div className="celestial-map-shell solar-orrery-shell">
      <svg
        className="celestial-map-svg"
        viewBox="0 0 960 620"
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="Celestial Realms solar system orrery showing Solis Prime star, two planets (Aurelia and Cinder Reach), three moons, and limited Creator Orbs"
      >
        <defs>
          <radialGradient id="orreryBg" cx="28%" cy="50%" r="78%">
            <stop offset="0%" stopColor="#2A2344" />
            <stop offset="48%" stopColor="#1E1A33" />
            <stop offset="100%" stopColor="#141226" />
          </radialGradient>
          <radialGradient id="starGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#F5E1A4" stopOpacity="0.95" />
            <stop offset="42%" stopColor="#FFC46B" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#FFC46B" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="aureliaPlanet" cx="35%" cy="32%" r="70%">
            <stop offset="0%" stopColor="#84ABA6" />
            <stop offset="58%" stopColor="#4F9DA6" />
            <stop offset="100%" stopColor="#2F4A47" />
          </radialGradient>
          <radialGradient id="cinderPlanet" cx="35%" cy="32%" r="70%">
            <stop offset="0%" stopColor="#D99A73" />
            <stop offset="58%" stopColor="#C27A55" />
            <stop offset="100%" stopColor="#6D3E29" />
          </radialGradient>
        </defs>

        {/* Parchment celestial backdrop */}
        <rect x="0" y="0" width="960" height="620" fill="url(#orreryBg)" />

        {/* Subtle starfield & brass astrolabe crosshairs */}
        <g stroke="#D9B26A" strokeWidth="0.6" opacity="0.32">
          <line x1="0" y1={STAR.y} x2="960" y2={STAR.y} strokeDasharray="3 6" />
          <line x1={STAR.x} y1="0" x2={STAR.x} y2="620" strokeDasharray="3 6" />
        </g>
        <g fill="#F2E8D5" opacity="0.72">
          {[
            [68, 72], [142, 118], [320, 68], [492, 54], [648, 86], [842, 74],
            [92, 512], [286, 560], [608, 546], [890, 502], [790, 148], [68, 224],
          ].map(([sx, sy], i) => (
            <circle key={i} cx={sx} cy={sy} r={i % 3 === 0 ? 1.8 : 1.1} />
          ))}
        </g>

        <image href="./assets/sky.jpg" width="960" height="620" />
        {Array.from({ length: 40 }, (_, k) => (
          <circle key={k} cx={(k * 137) % 960} cy={(k * 89) % 620} r={k % 5 ? 0.9 : 1.8} fill="#fff" className="twinkle" style={{ animationDelay: `${k % 7}s` }} />
        ))}
        <circle cx={STAR.x} cy={STAR.y} r="480" fill="none" stroke="#a8917a" strokeWidth="12" strokeDasharray="2 13" opacity="0.6" />
        {/* Planet orbits around Solis Prime */}
        {CELESTIAL_BODIES.filter((b) => b.kind === 'planet').map((pl) => (
          <circle
            key={`orbit-${pl.id}`}
            cx={STAR.x}
            cy={STAR.y}
            r={pl.orbitRadius}
            fill="none"
            stroke="#D9B26A"
            strokeWidth="1.05"
            strokeDasharray="6 6"
            opacity="0.58"
          />
        ))}

        {/* Moon orbits around their parent planets */}
        {CELESTIAL_BODIES.filter((b) => b.kind === 'moon').map((moon) => {
          const parent = CELESTIAL_BODIES.find((p) => p.id === moon.parentId);
          if (!parent) return null;
          return (
            <circle
              key={`morbit-${moon.id}`}
              cx={parent.x}
              cy={parent.y}
              r={moon.orbitRadius}
              fill="none"
              stroke="#4F9DA6"
              strokeWidth="0.8"
              strokeDasharray="3 4"
              opacity="0.48"
            />
          );
        })}

        {/* Central Star (Solis Prime) */}
        <g
          transform={`translate(${STAR.x} ${STAR.y})`}
          role="button"
          tabIndex={0}
          aria-label="Solis Prime star"
          onClick={() => onSelectBody(STAR.id)}
          className="map-site-node"
        >
          <circle cx="0" cy="0" r="108" fill="url(#starGlow)" />
          <circle r={STAR.radius + 16} fill="none" stroke="#ffb347" strokeWidth="14" strokeDasharray="3 9" opacity="0.35" className="spin" />
          <image href="./assets/sun.png" x={-STAR.radius} y={-STAR.radius} width={STAR.radius * 2} height={STAR.radius * 2} />
          <text
            x="0"
            y={STAR.radius + 20}
            textAnchor="middle"
            fontFamily="Georgia, serif"
            fontSize="13"
            fontWeight="700"
            fill="#F2E8D5"
            paintOrder="stroke"
            stroke="#2A2344"
            strokeWidth="4"
          >
            {STAR.name}
          </text>
        </g>

        {/* Planets & Moons */}
        {CELESTIAL_BODIES.filter((b) => b.kind !== 'star').map((body) => {
          const isSelected = selectedBodyId === body.id;
          const bodyOrbs = getBodyOrbs(body);
          const hasUnsealed = bodyOrbs.some((o) => o.status === 'contested');
          const hasFound = bodyOrbs.some((o) => o.status === 'hidden' && o.siteFound && o.siteId !== null);
          const hasSensed = bodyOrbs.some((o) => o.status === 'hidden' && !o.siteFound && o.siteId !== null);
          const hasBonded = bodyOrbs.some((o) => o.status === 'bonded');

          return (
            <g
              key={body.id}
              transform={`translate(${body.x} ${body.y})`}
              role="button"
              tabIndex={0}
              aria-label={`${body.name} (${body.kind})`}
              className={`map-site-node ${isSelected ? 'selected' : ''}`}
              onClick={() => onSelectBody(body.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectBody(body.id);
                }
              }}
            >
              {isSelected && (
                <circle
                  cx="0"
                  cy="0"
                  r={body.radius + 12}
                  fill="none"
                  stroke="#F2E8D5"
                  strokeWidth="1.8"
                  strokeDasharray="4 3"
                />
              )}
              <image href={`./assets/${body.id}.png`} x={-body.radius} y={-body.radius} width={body.radius * 2} height={body.radius * 2} />
              {/* Subtle ring accent on Cinder Reach */}
              {body.id === 'cinder_world' && (
                <ellipse
                  cx="0"
                  cy="0"
                  rx={body.radius + 18}
                  ry={11}
                  fill="none"
                  stroke="#D9B26A"
                  strokeWidth="2.4"
                  opacity="0.48"
                  transform="rotate(-16)"
                  pointerEvents="none"
                />
              )}

              {/* Orb status pip */}
              {bodyOrbs.length > 0 && (
                <g transform={`translate(${body.radius * 0.72} ${-body.radius * 0.72})`}>
                  <circle
                    cx="0"
                    cy="0"
                    r="11"
                    fill={hasUnsealed ? '#C27A55' : hasBonded ? '#68785B' : hasFound ? '#4F9DA6' : hasSensed ? '#D9B26A' : '#FFC46B'}
                    stroke="#F2E8D5"
                    strokeWidth="1.4"
                    className={hasUnsealed || hasFound || hasSensed ? 'orb-pulse' : ''}
                  />
                  <text
                    x="0"
                    y="4"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="700"
                    fill="#2E2745"
                  >
                    {hasUnsealed ? '!' : hasBonded ? '✓' : hasFound ? '•' : hasSensed ? '?' : '◈'}
                  </text>
                </g>
              )}

              <text
                x="0"
                y={body.radius + 17}
                textAnchor="middle"
                fontFamily="Georgia, serif"
                fontSize={body.kind === 'planet' ? 12.8 : 10.6}
                fontWeight={body.kind === 'planet' ? 700 : 600}
                fill="#F2E8D5"
                paintOrder="stroke"
                stroke="#2A2344"
                strokeWidth="3.8"
                strokeLinejoin="round"
              >
                {body.name}
              </text>
            </g>
          );
        })}

        {/* Corner Legend */}
        <g transform="translate(22 572)" fontSize="10.5" fontFamily="Georgia, serif" fill="#F2E8D5">
          <circle cx="8" cy="0" r="6" fill="#FFC46B" stroke="#F2E8D5" strokeWidth="1" />
          <text x="20" y="3.5">Clue / sensed</text>
          <circle cx="100" cy="0" r="6" fill="#4F9DA6" stroke="#F2E8D5" strokeWidth="1" />
          <text x="112" y="3.5">Found</text>
          <circle cx="168" cy="0" r="6" fill="#C27A55" stroke="#F2E8D5" strokeWidth="1" />
          <text x="180" y="3.5">Contested</text>
          <circle cx="258" cy="0" r="6" fill="#68785B" stroke="#F2E8D5" strokeWidth="1" />
          <text x="270" y="3.5">Bonded Creator</text>
        </g>
      </svg>
    </div>
  );
}
