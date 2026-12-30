import { TRAIT_BY_ID } from '../../rules/content';
import type { BodyPlan, Habitat } from '../../rules/types';

interface SpeciesSketchProps {
  name: string;
  habitat: Habitat;
  bodyPlan: BodyPlan;
  traitIds: string[];
}

const HABITAT_WASH: Record<Habitat, { bg: string; accent: string; note: string }> = {
  wetland: { bg: '#E3E6D8', accent: '#68785B', note: 'Marsh & reeds' },
  coast: { bg: '#DCE5E3', accent: '#547D7A', note: 'Tidal shore' },
  highland: { bg: '#E8E2D5', accent: '#89765E', note: 'Windy ridges' },
  desert: { bg: '#EFE3C9', accent: '#D1AC65', note: 'Sun-baked dunes' },
  water: { bg: '#D6E4E2', accent: '#3F6B68', note: 'Open deep' },
  cold: { bg: '#E5EAEB', accent: '#5B747E', note: 'Frost & stone' },
  hot: { bg: '#EFE0D6', accent: '#C27A55', note: 'Ember vents' },
  dark: { bg: '#DCD8CE', accent: '#4C4A43', note: 'Deep caverns' },
};

export function SpeciesSketch({ name, habitat, bodyPlan, traitIds }: SpeciesSketchProps) {
  const wash = HABITAT_WASH[habitat] ?? HABITAT_WASH.wetland;
  const hasWings = bodyPlan === 'winged' || traitIds.some((t) => /wing|glide|fly/i.test(t));
  const hasShell = bodyPlan === 'crustacean' || traitIds.some((t) => /shell|armor|carapace/i.test(t));
  const hasGills = bodyPlan === 'amphibious' || habitat === 'water' || traitIds.some((t) => /gill|swim|amphib/i.test(t));
  const hasHorns = traitIds.some((t) => /horn|fierce|defend|heat/i.test(t));
  const hasClaws = bodyPlan === 'burrower' || traitIds.some((t) => /burrow|dig|claw/i.test(t));

  return (
    <div className="species-sketch-card" style={{ background: wash.bg }}>
      <svg
        viewBox="0 0 360 210"
        className="species-sketch-svg"
        role="img"
        aria-label={`Naturalist ink sketch of ${name || 'your species'}, a ${habitat} ${bodyPlan}`}
      >
        {/* Subtle naturalist notebook grid */}
        <g stroke="#89765E" strokeWidth="0.4" opacity="0.22">
          <line x1="0" y1="52" x2="360" y2="52" />
          <line x1="0" y1="104" x2="360" y2="104" />
          <line x1="0" y1="156" x2="360" y2="156" />
          <line x1="90" y1="0" x2="90" y2="210" />
          <line x1="180" y1="0" x2="180" y2="210" />
          <line x1="270" y1="0" x2="270" y2="210" />
        </g>

        {/* Ground horizon */}
        <path
          d="M 28 164 Q 110 156, 180 162 T 332 160"
          fill="none"
          stroke={wash.accent}
          strokeWidth="2"
          opacity="0.55"
        />

        {/* Anatomical Figure (live updates per body plan + traits!) */}
        <g transform="translate(180 112)" stroke="#393C38" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          {/* Optional Wings */}
          {hasWings && (
            <g fill={wash.accent} fillOpacity="0.22">
              <path d="M -10 -12 C -54 -56, -98 -44, -84 -4 C -60 -12, -32 -2, -10 2 Z" />
              <path d="M 10 -12 C 54 -56, 98 -44, 84 -4 C 60 -12, 32 -2, 10 2 Z" />
            </g>
          )}

          {/* Core Body */}
          {bodyPlan === 'crustacean' ? (
            <ellipse cx="0" cy="4" rx="46" ry="26" fill="#C27A55" fillOpacity="0.28" />
          ) : bodyPlan === 'burrower' ? (
            <ellipse cx="0" cy="14" rx="48" ry="22" fill="#89765E" fillOpacity="0.26" />
          ) : bodyPlan === 'amphibious' ? (
            <path d="M -22 -16 C -16 -38, 16 -38, 22 -16 L 26 24 C 12 42, -12 42, -26 24 Z" fill={wash.accent} fillOpacity="0.25" />
          ) : (
            <ellipse cx="0" cy="2" rx="22" ry="34" fill={wash.accent} fillOpacity="0.2" />
          )}

          {/* Optional Armor / Carapace Ribs */}
          {hasShell && (
            <g fill="none" strokeWidth="1.3" opacity="0.65">
              <path d="M -30 -2 Q 0 -16, 30 -2" />
              <path d="M -34 10 Q 0 -4, 34 10" />
            </g>
          )}

          {/* Head */}
          <circle cx="0" cy={bodyPlan === 'crustacean' ? -18 : -40} r={bodyPlan === 'burrower' ? 16 : 19} fill="#F0E9D9" />
          {/* Eyes */}
          <circle cx="-6" cy={bodyPlan === 'crustacean' ? -20 : -42} r="2.2" fill="#393C38" />
          <circle cx="6" cy={bodyPlan === 'crustacean' ? -20 : -42} r="2.2" fill="#393C38" />

          {/* Optional Gills / Fins */}
          {hasGills && (
            <g fill="none" stroke="#547D7A" strokeWidth="1.6">
              <path d="M -20 -40 L -32 -44 M -20 -35 L -33 -36 M -20 -30 L -30 -28" />
              <path d="M 20 -40 L 32 -44 M 20 -35 L 33 -36 M 20 -30 L 30 -28" />
            </g>
          )}

          {/* Optional Horns */}
          {hasHorns && (
            <g fill="#D1AC65" fillOpacity="0.6">
              <path d="M -11 -56 L -22 -74 L -4 -58 Z" />
              <path d="M 11 -56 L 22 -74 L 4 -58 Z" />
            </g>
          )}

          {/* Limbs */}
          {bodyPlan === 'crustacean' ? (
            <g fill="none">
              <path d="M -42 10 L -64 24 L -56 38" />
              <path d="M -30 22 L -44 46" />
              <path d="M 42 10 L 64 24 L 56 38" />
              <path d="M 30 22 L 44 46" />
            </g>
          ) : (
            <g fill="none">
              <path d={hasClaws ? 'M -22 -4 L -44 12 L -52 24 M -44 12 L -48 28' : 'M -22 -8 L -42 18'} />
              <path d={hasClaws ? 'M 22 -4 L 44 12 L 52 24 M 44 12 L 48 28' : 'M 22 -8 L 42 18'} />
              <path d="M -12 32 L -18 52" />
              <path d="M 12 32 L 18 52" />
            </g>
          )}
        </g>

        {/* Notebook Plate Title & Fig. Number */}
        <text x="14" y="20" fontFamily="Georgia, serif" fontSize="11.5" fontWeight="700" fill="#393C38">
          Fig. I — {name.trim() || 'Unnamed Species'}
        </text>
        <text x="14" y="34" fontFamily="Georgia, serif" fontStyle="italic" fontSize="9.5" fill="#6E6354">
          {habitat} • {bodyPlan} ({wash.note})
        </text>

        {/* Active Trait Callout Tags along bottom */}
        <text x="14" y="196" fontFamily="sans-serif" fontSize="9.5" fill="#393C38" opacity="0.82">
          {traitIds.length > 0
            ? traitIds.map((id) => TRAIT_BY_ID[id]?.name ?? id).join('  •  ')
            : 'Select traits to annotate sketch'}
        </text>
      </svg>
    </div>
  );
}
