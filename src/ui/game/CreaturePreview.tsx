import { useId } from 'react';
import { HABITAT_INFO } from './layout';
import type { BodyPlan, Habitat } from '../../rules/types';

interface CreaturePreviewProps {
  name?: string;
  habitat: Habitat;
  bodyPlan: BodyPlan;
  traitIds: string[];
  compact?: boolean;
}

function bodyColors(habitat: Habitat): { main: string; shade: string; light: string; accent: string } {
  switch (habitat) {
    case 'wetland':
      return { main: '#6fa58f', shade: '#2d5a57', light: '#b9dcc8', accent: '#f6c36b' };
    case 'coast':
      return { main: '#74a9bd', shade: '#2b5672', light: '#c5e2e8', accent: '#f5d79c' };
    case 'highland':
      return { main: '#9c98ba', shade: '#46446b', light: '#ddd8ef', accent: '#eac47e' };
    case 'desert':
      return { main: '#d29a68', shade: '#7b4630', light: '#f4d4b0', accent: '#ffd27d' };
    case 'water':
      return { main: '#5d9fb8', shade: '#1e3d65', light: '#b4e0ea', accent: '#8ef0e3' };
    case 'cold':
      return { main: '#aac5dc', shade: '#405b82', light: '#eaf5ff', accent: '#ffd9ec' };
    case 'hot':
      return { main: '#d77a55', shade: '#6b2a24', light: '#ffc39d', accent: '#ffe07c' };
    case 'dark':
    default:
      return { main: '#8073b2', shade: '#2d2556', light: '#c8bcdf', accent: '#ffd27d' };
  }
}

export function CreaturePreview({ name, habitat, bodyPlan, traitIds, compact = false }: CreaturePreviewProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9]/g, '');
  const palette = HABITAT_INFO[habitat]?.palette ?? ['#1b1930', '#4f9da6'];
  const c = bodyColors(habitat);
  const has = (id: string) => traitIds.includes(id);
  const scale = has('great_size') ? 1.13 : has('small_size') ? 0.86 : 1;
  const hasWings = has('wings');
  const glow = has('glow_speech') || has('vent_feeder') || has('electric_sense');
  const eyeColor = has('night_vision') ? '#ffe88c' : '#231b3f';
  const eyesClosed = has('deep_sleep');

  const wing = (x: number, y: number, dir: 1 | -1, opacity = 0.95) => (
    <g transform={`translate(${x} ${y}) scale(${dir} 1)`}>
      <path d="M0 0 C24 -30 52 -38 78 -26 C58 -22 48 -14 42 -4 C56 -2 66 4 72 14 C52 10 36 12 24 20 C14 16 6 10 0 0 Z" fill={c.light} opacity={opacity} stroke={c.shade} strokeWidth="2" strokeLinejoin="round" />
      <path d="M12 2 C28 -12 46 -20 66 -22 M10 8 C28 0 44 0 60 8" fill="none" stroke={c.shade} strokeWidth="1.4" opacity="0.55" strokeLinecap="round" />
    </g>
  );

  const head = (cx: number, cy: number, r: number, crest = true) => (
    <g>
      {crest && (
        <path d={`M${cx - r * 0.45} ${cy - r * 0.72} q${r * 0.2} -${r * 1.05} ${r * 0.95} -${r * 0.55} q-${r * 0.2} ${r * 0.55} -${r * 0.3} ${r * 0.95}`} fill={c.accent} stroke={c.shade} strokeWidth="1.8" strokeLinejoin="round" />
      )}
      <ellipse cx={cx} cy={cy} rx={r * 1.12} ry={r} fill={c.main} stroke={c.shade} strokeWidth="2.4" />
      <ellipse cx={cx - r * 0.25} cy={cy - r * 0.25} rx={r * 0.55} ry={r * 0.42} fill={c.light} opacity="0.42" />
    </g>
  );

  const eyes = (cx: number, cy: number, gap: number, r = 5.2) => (
    <g>
      {eyesClosed ? (
        <>
          <path d={`M${cx - gap - r} ${cy} q${r} ${r * 0.8} ${r * 2} 0`} fill="none" stroke={c.shade} strokeWidth="2.2" strokeLinecap="round" />
          <path d={`M${cx + gap - r} ${cy} q${r} ${r * 0.8} ${r * 2} 0`} fill="none" stroke={c.shade} strokeWidth="2.2" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx={cx - gap} cy={cy} r={r} fill={eyeColor} />
          <circle cx={cx + gap} cy={cy} r={r} fill={eyeColor} />
          <circle cx={cx - gap + r * 0.32} cy={cy - r * 0.32} r={r * 0.35} fill="#fffbe9" />
          <circle cx={cx + gap + r * 0.32} cy={cy - r * 0.32} r={r * 0.35} fill="#fffbe9" />
          {glow && (
            <>
              <circle cx={cx - gap} cy={cy} r={r * 1.9} fill="#ffe88c" opacity="0.22" />
              <circle cx={cx + gap} cy={cy} r={r * 1.9} fill="#ffe88c" opacity="0.22" />
            </>
          )}
        </>
      )}
    </g>
  );

  const creature = () => {
    if (bodyPlan === 'amphibious') {
      return (
        <g>
          <path d="M168 212 C115 214 86 190 58 196 C82 176 112 164 152 170 C166 172 176 188 168 212 Z" fill={c.shade} stroke={c.shade} strokeWidth="2" />
          <path d="M146 206 C120 202 102 196 84 198" fill="none" stroke={c.light} strokeWidth="2.4" opacity="0.5" strokeLinecap="round" />
          <ellipse cx="208" cy="186" rx="46" ry="33" fill={c.main} stroke={c.shade} strokeWidth="2.8" />
          <ellipse cx="198" cy="182" rx="28" ry="21" fill={c.light} opacity="0.36" />
          <path d="M180 164 q18 -24 42 -16 q-10 8 -16 22" fill={c.accent} stroke={c.shade} strokeWidth="2" strokeLinejoin="round" />
          {hasWings && wing(192, 170, 1, 0.9)}
          {head(247, 158, 21)}
          {eyes(252, 155, 8, 4.8)}
          <path d="M264 166 q10 4 14 0" fill="none" stroke={c.shade} strokeWidth="2" strokeLinecap="round" />
          <path d="M186 212 q-6 20 4 26 M218 214 q10 16 2 25" fill="none" stroke={c.shade} strokeWidth="4" strokeLinecap="round" />
          <path d="M184 238 q10 5 18 0 M216 239 q10 4 16 -1" fill="none" stroke={c.main} strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    }
    if (bodyPlan === 'biped') {
      return (
        <g>
          {hasWings && wing(198, 168, -1, 0.9)}
          <path d="M196 214 l-6 30 q9 4 16 0 l4 -26 M224 214 l6 30 q-9 4 -16 0 l-2 -26" fill={c.shade} stroke={c.shade} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M184 232 h28 v10 h-30 q-6 -6 2 -10Z M218 232 h28 q8 4 2 10 h-30Z" fill={c.accent} stroke={c.shade} strokeWidth="2" />
          <path d="M180 158 q30 -18 60 0 l10 58 q-40 10 -80 0 Z" fill={c.main} stroke={c.shade} strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M192 160 l-26 34 M230 160 l26 34" fill="none" stroke={c.shade} strokeWidth="7" strokeLinecap="round" />
          <path d="M192 160 l-26 34 M230 160 l26 34" fill="none" stroke={c.main} strokeWidth="4" strokeLinecap="round" />
          <path d="M184 164 q26 14 52 0 l-4 28 q-22 10 -44 0 Z" fill={c.light} opacity="0.5" />
          <path d="M210 170 l-8 36 l8 8 l8 -8 Z" fill={c.accent} opacity="0.9" />
          {has('fine_hands') && (
            <path d="M258 194 l8 -26 M266 168 l-6 -2 M266 168 l4 -8" fill="none" stroke={c.accent} strokeWidth="3" strokeLinecap="round" />
          )}
          {head(210, 132, 22)}
          {eyes(214, 130, 8, 4.8)}
          <path d="M204 146 q8 4 16 0" fill="none" stroke={c.shade} strokeWidth="2" strokeLinecap="round" />
          {has('long_life') && (
            <path d="M194 142 q-14 14 -10 34 M226 142 q14 14 10 34" fill="none" stroke={c.light} strokeWidth="2.6" strokeLinecap="round" />
          )}
        </g>
      );
    }
    if (bodyPlan === 'winged') {
      return (
        <g>
          {wing(206, 166, -1)}
          {wing(214, 166, 1)}
          <path d="M208 188 q-26 8 -44 30 q26 2 42 -8 M212 188 q26 8 44 30 q-26 2 -42 -8" fill={c.shade} opacity="0.9" />
          <path d="M190 214 l-4 20 M226 214 l4 20" fill="none" stroke={c.shade} strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="210" cy="192" rx="26" ry="32" fill={c.main} stroke={c.shade} strokeWidth="2.8" />
          <ellipse cx="204" cy="186" rx="13" ry="20" fill={c.light} opacity="0.4" />
          <path d="M208 224 q0 22 -14 34 M212 224 q2 22 14 30" fill="none" stroke={c.accent} strokeWidth="5" strokeLinecap="round" />
          <path d="M190 222 l20 4 l20 -4" fill="none" stroke={c.accent} strokeWidth="3" />
          {head(210, 148, 19)}
          {eyes(214, 147, 7, 4.4)}
          <path d="M222 156 l12 5 l-12 3Z" fill={c.accent} stroke={c.shade} strokeWidth="1.6" />
        </g>
      );
    }
    if (bodyPlan === 'burrower') {
      return (
        <g>
          <path d="M142 222 q-14 -12 -2 -20 q14 -8 24 6Z" fill={c.shade} stroke={c.shade} strokeWidth="2" />
          <ellipse cx="205" cy="206" rx="60" ry="34" fill={c.main} stroke={c.shade} strokeWidth="2.8" />
          <path d="M156 198 q26 -22 62 -16 q22 4 34 18 l-18 10 q-20 -12 -42 -10 q-20 2 -30 12Z" fill={c.light} opacity="0.5" stroke={c.shade} strokeWidth="2" />
          <path d="M168 186 l8 0 M186 178 l8 0 M205 176 l8 0 M224 180 l7 2" fill="none" stroke={c.shade} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M164 224 l10 10 l8 -8 M194 232 l10 6 l8 -8 M224 228 l10 6 l8 -10" fill={c.main} stroke={c.shade} strokeWidth="2.4" strokeLinejoin="round" />
          {head(258, 206, 20, false)}
          {eyes(258, 202, 8, 4.4)}
          <path d="M250 214 q10 5 20 0" fill="none" stroke={c.shade} strokeWidth="2" strokeLinecap="round" />
          <path d="M270 214 q12 2 16 -4 M270 218 q12 6 16 0" fill="none" stroke={c.light} strokeWidth="2.4" strokeLinecap="round" />
          {hasWings && wing(206, 182, 1, 0.85)}
        </g>
      );
    }
    // crustacean
    return (
      <g>
        <g fill="none" stroke={c.shade} strokeWidth="4" strokeLinecap="round">
          <path d="M168 196 l-28 -10 l-14 12 M164 208 l-32 4 l-12 14 M170 222 l-26 16 l-8 16" />
          <path d="M252 196 l28 -10 l14 12 M256 208 l32 4 l12 14 M250 222 l26 16 l8 16" />
        </g>
        <g fill="none" stroke={c.main} strokeWidth="2" strokeLinecap="round">
          <path d="M168 196 l-28 -10 l-14 12 M164 208 l-32 4 l-12 14 M170 222 l-26 16 l-8 16" />
          <path d="M252 196 l28 -10 l14 12 M256 208 l32 4 l12 14 M250 222 l26 16 l8 16" />
        </g>
        <ellipse cx="210" cy="204" rx="48" ry="34" fill={c.main} stroke={c.shade} strokeWidth="2.8" />
        <path d="M176 188 q34 -22 68 0 M170 204 q40 -16 80 0 M176 220 q34 16 68 0" fill="none" stroke={c.shade} strokeWidth="2.6" opacity="0.7" strokeLinecap="round" />
        <ellipse cx="204" cy="194" rx="22" ry="14" fill={c.light} opacity="0.4" />
        <path d="M210 238 q0 14 10 22 M232 186 l18 -18 l4 8 q8 -10 16 -4 q-2 10 -14 12" fill="none" stroke={c.shade} strokeWidth="4" strokeLinecap="round" />
        <path d="M188 186 l-18 -18 l-4 8 q-8 -10 -16 -4 q2 10 14 12" fill="none" stroke={c.shade} strokeWidth="4" strokeLinecap="round" />
        <path d="M201 166 v-16 M221 166 v-16" fill="none" stroke={c.shade} strokeWidth="3" strokeLinecap="round" />
        <circle cx="198" cy="146" r="7" fill={c.light} stroke={c.shade} strokeWidth="2" />
        <circle cx="224" cy="146" r="7" fill={c.light} stroke={c.shade} strokeWidth="2" />
        {!eyesClosed && (
          <>
            <circle cx="198" cy="146" r="3.4" fill={eyeColor} />
            <circle cx="224" cy="146" r="3.4" fill={eyeColor} />
          </>
        )}
        {has('electric_sense') && (
          <>
            <path d="M286 152 l8 -8 l-4 10 l8 -4 M134 152 l-8 -8 l4 10 l-8 -4" fill="none" stroke="#ffe88c" strokeWidth="2" strokeLinecap="round" />
          </>
        )}
      </g>
    );
  };

  return (
    <svg
      viewBox="0 0 420 280"
      className={`g-creature-svg ${compact ? 'compact' : ''}`}
      role="img"
      aria-label={`${name || 'Your species'}: a ${bodyPlan} creature adapted to ${habitat}${traitIds.length ? ` with ${traitIds.join(', ')}` : ''}`}
    >
      <defs>
        <linearGradient id={`sky${uid}`} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0%" stopColor={palette[0]} />
          <stop offset="62%" stopColor={palette[1]} />
          <stop offset="100%" stopColor="#17142b" />
        </linearGradient>
        <radialGradient id={`halo${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={c.accent} stopOpacity="0.55" />
          <stop offset="100%" stopColor={c.accent} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`ground${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2a2445" />
          <stop offset="100%" stopColor="#120f26" />
        </linearGradient>
      </defs>

      <rect width="420" height="280" rx="18" fill={`url(#sky${uid})`} />
      <circle cx="318" cy="66" r="54" fill={`url(#halo${uid})`} />
      <circle cx="318" cy="66" r="24" fill={c.accent} opacity="0.8" />
      <circle cx="310" cy="60" r="18" fill={palette[1]} opacity="0.55" />

      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <circle key={i} cx={34 + ((i * 57) % 360)} cy={22 + ((i * 31) % 84)} r={i % 3 === 0 ? 1.8 : 1.1} fill="#fff6dd" opacity={0.45 + (i % 3) * 0.15} />
      ))}

      <path d="M0 172 C60 130 118 144 176 164 C236 120 318 140 420 170 L420 280 L0 280 Z" fill={palette[0]} opacity="0.8" />
      <path d="M0 200 C84 174 156 188 228 196 C304 174 360 186 420 200 L420 280 L0 280 Z" fill={palette[1]} opacity="0.52" />
      <ellipse cx="112" cy="150" rx="96" ry="22" fill="#f2e8d5" opacity="0.1" />
      <ellipse cx="332" cy="160" rx="78" ry="18" fill="#f2e8d5" opacity="0.08" />

      <path d="M0 226 C92 208 186 232 270 222 C332 214 380 220 420 228 L420 280 L0 280 Z" fill={`url(#ground${uid})`} />
      <path d="M0 226 C92 208 186 232 270 222 C332 214 380 220 420 228" fill="none" stroke={c.accent} strokeWidth="1.4" opacity="0.35" />

      {habitat === 'wetland' || habitat === 'coast' ? (
        <g stroke={c.light} strokeWidth="2" opacity="0.4" fill="none">
          <path d="M46 248 q12 -22 22 0 M58 248 l2 -30 M344 244 q10 -20 20 0 M356 244 l2 -26 M382 252 q8 -16 16 0" />
          <ellipse cx="210" cy="256" rx="104" ry="7" fill={c.main} opacity="0.22" stroke="none" />
        </g>
      ) : (
        <g fill={c.shade} opacity="0.6">
          <path d="M42 262 l22 -24 l16 24 Z M334 264 l26 -30 l20 30 Z M66 264 l10 -12 l8 12 Z" />
        </g>
      )}

      {(has('heat_lover') || has('vent_feeder')) && (
        <g opacity="0.65">
          <ellipse cx="210" cy="244" rx="98" ry="12" fill="#ff9a55" opacity="0.2" />
          {[0, 1, 2, 3].map((i) => (
            <circle key={i} cx={120 + i * 60} cy={250 - (i % 2) * 8} r={3 + (i % 2)} fill="#ffd27d" opacity="0.75" />
          ))}
        </g>
      )}
      {(has('cold_lover') || has('regeneration')) && (
        <g opacity="0.55" fill="none" stroke={has('cold_lover') ? '#cdeeff' : '#a3f0c2'} strokeWidth="1.6">
          <path d="M70 118 l0 -12 M64 112 l12 0 M350 190 l0 -10 M345 185 l10 0 M102 96 l0 -8 M98 92 l8 0" />
        </g>
      )}

      <ellipse cx="210" cy="242" rx={74 * scale} ry={11 * scale} fill="#080614" opacity="0.5" />

      <g transform={`translate(210 214) scale(${scale}) translate(-210 -214)`}>
        {has('hive_bond') && (
          <g fill="none" stroke={c.accent} strokeWidth="1.4" opacity="0.55">
            <circle cx="120" cy="150" r="12" />
            <circle cx="138" cy="170" r="8" />
            <circle cx="286" cy="128" r="10" />
            <circle cx="300" cy="152" r="7" />
          </g>
        )}
        {has('echolocation') && (
          <g fill="none" stroke={c.light} strokeWidth="1.8" opacity="0.55" strokeLinecap="round">
            <path d="M286 148 q16 8 0 20 M300 138 q26 18 0 40" />
          </g>
        )}
        {has('curious_mind') && (
          <g fill="none" stroke={c.accent} strokeWidth="2" opacity="0.8" strokeLinecap="round">
            <circle cx="306" cy="114" r="7" />
            <path d="M306 104 v-4 M306 128 v4 M296 114 h-4 M320 114 h-4" />
          </g>
        )}
        {has('inherited_memory') && (
          <g fill="none" stroke={c.accent} strokeWidth="1.5" opacity="0.6">
            <ellipse cx="118" cy="122" rx="16" ry="9" transform="rotate(-18 118 122)" />
            <circle cx="112" cy="118" r="3" fill={c.accent} opacity="0.7" stroke="none" />
          </g>
        )}
        {has('thick_hide') && (
          <g fill={c.shade} opacity="0.75" stroke={c.shade} strokeWidth="2">
            <path d="M164 180 q12 -14 28 -8 l-4 14 q-12 -6 -20 2Z" />
            <path d="M226 172 q14 -4 26 8 l-10 10 q-6 -10 -18 -8Z" />
          </g>
        )}

        {creature()}

        {has('fast_breeding') && (
          <g transform="translate(104 206) scale(0.46) translate(-210 -206)">
            {creature()}
          </g>
        )}
        {has('deep_sleep') && (
          <g fill="none" stroke={c.light} strokeWidth="2" opacity="0.7" strokeLinecap="round">
            <path d="M300 128 q8 -6 0 -12 q-8 -6 0 -12 M318 112 q6 -5 0 -10 q-6 -5 0 -10" />
          </g>
        )}
        {has('glow_speech') && (
          <g opacity="0.8">
            <circle cx="282" cy="146" r="3.4" fill="#ffe88c" />
            <circle cx="294" cy="138" r="2.2" fill="#ffe88c" />
            <circle cx="290" cy="154" r="1.8" fill="#ffe88c" />
          </g>
        )}
      </g>

      {name && (
        <g>
          <rect x="14" y="238" width={Math.min(250, 26 + name.length * 8.4)} height="28" rx="14" fill="rgba(15,12,32,0.78)" stroke="rgba(217,178,106,0.42)" />
          <text x="28" y="257" fill="#F2E8D5" fontSize="14" fontFamily="'Cormorant Garamond', Georgia, serif" fontWeight="600">
            {name}
          </text>
        </g>
      )}
    </svg>
  );
}
