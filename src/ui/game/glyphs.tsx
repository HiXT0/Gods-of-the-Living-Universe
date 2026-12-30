import type { ReactNode } from 'react';

export function PowerIcon({ abilityId }: { abilityId: string }) {
  const common = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  switch (abilityId) {
    case 'w_rain':
      return (
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M9 18.5h13.5a4.5 4.5 0 0 0 .6-8.95A6.6 6.6 0 0 0 10.4 8.2 5.2 5.2 0 0 0 9 18.5Z" {...common} />
          <path d="m11 22-1.2 4M16.5 22l-1.2 4M22 22l-1.2 4" {...common} strokeWidth={1.8} />
        </svg>
      );
    case 'w_calm_flood':
      return (
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M4 19c2.7-2.6 5.3-2.6 8 0s5.3 2.6 8 0 5.3-2.6 8 0M4 25c2.7-2.6 5.3-2.6 8 0s5.3 2.6 8 0 5.3-2.6 8 0" {...common} />
          <path d="M16 5v9m0 0-3.3-3.3M16 14l3.3-3.3" {...common} />
        </svg>
      );
    case 'w_raise_current':
      return (
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M5 12c4-3 8-3 11 0s7 3 11 0M5 20c4-3 8-3 11 0s7 3 11 0" {...common} />
          <path d="m19 5 5 6-6 1" {...common} />
        </svg>
      );
    case 'f_warmth':
      return (
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M16 4c2 5 6 7 6 13a6 6 0 0 1-12 0c0-3 2-5 3-8 1 2 2 3 3 3 0-3 0-5 0-8Z" {...common} />
          <path d="M14 21c0 2 1.5 3.5 3.5 3.5" {...common} />
        </svg>
      );
    case 'f_shape_metal':
      return (
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M5 14h13l7-4v10l-7-4H5v-2ZM10 16v8h5v-8" {...common} />
          <path d="m21 9 4-3M23 13l5-1" {...common} />
        </svg>
      );
    case 'f_burn_barrier':
      return (
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M8 26V7m0 1h14l-3 5 3 5H8M5 26h9" {...common} />
          <path d="M21 19c1.8 2.5 2.7 4 2.7 5.5a2.7 2.7 0 0 1-5.4 0C18.3 23 19.2 21.5 21 19Z" {...common} />
        </svg>
      );
    case 's_discover':
      return (
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M16 5c1.4 5.4 4.6 8.6 10 10-5.4 1.4-8.6 4.6-10 10-1.4-5.4-4.6-8.6-10-10 5.4-1.4 8.6-4.6 10-10Z" {...common} />
          <circle cx="24.5" cy="7" r="1.2" fill="currentColor" />
        </svg>
      );
    case 's_read_ruin':
      return (
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M8 5h13l4 4v18H8V5Zm13 0v5h4M11 14h10M11 18h10M11 22h6" {...common} />
        </svg>
      );
    case 's_warn':
      return (
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M16 4c4.2 4.5 6.2 8 6.2 11.5a6.2 6.2 0 0 1-12.4 0C9.8 12 11.8 8.5 16 4Z" {...common} />
          <path d="M16 12v5M16 20.5v.5" {...common} />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <circle cx="16" cy="16" r="9" {...common} />
        </svg>
      );
  }
}

export function NavGlyph({ id }: { id: string }) {
  const common = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  let shape: ReactNode;
  switch (id) {
    case 'world':
      shape = (
        <>
          <circle cx="12" cy="12" r="8.2" {...common} />
          <path d="M3.8 12h16.4M12 3.8c2.7 2.4 4 5.1 4 8.2s-1.3 5.8-4 8.2c-2.7-2.4-4-5.1-4-8.2s1.3-5.8 4-8.2Z" {...common} />
        </>
      );
      break;
    case 'people':
      shape = (
        <>
          <path d="M4 20.5 6 12l6-2.8L18 12l2 8.5H4Z" {...common} />
          <path d="M9 20.5V16a3 3 0 0 1 6 0v4.5M12 6.2v3" {...common} />
        </>
      );
      break;
    case 'gods':
      shape = (
        <>
          <circle cx="12" cy="12" r="4" {...common} />
          <path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" {...common} />
        </>
      );
      break;
    case 'chronicle':
      shape = (
        <>
          <path d="M5 4.5h11a2.5 2.5 0 0 1 2.5 2.5v12.5H7.5A2.5 2.5 0 0 1 5 17V4.5Z" {...common} />
          <path d="M5 17a2.5 2.5 0 0 1 2.5-2.5h11M8.5 8.5h6M8.5 11.5h6" {...common} />
        </>
      );
      break;
    case 'settings':
      shape = (
        <>
          <circle cx="12" cy="12" r="3" {...common} />
          <path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6 18 18M18 6l-1.4 1.4M7.4 16.6 6 18" {...common} />
          <circle cx="12" cy="12" r="7" {...common} />
        </>
      );
      break;
    case 'contest':
      shape = (
        <>
          <circle cx="12" cy="12" r="7.8" {...common} />
          <circle cx="12" cy="12" r="3.4" {...common} />
          <path d="M12 2.5 13.6 8 12 6.9 10.4 8 12 2.5Z" fill="currentColor" stroke="none" />
        </>
      );
      break;
    case 'war':
      shape = (
        <>
          <path d="m5 5 4.2 1 9.2 9.2M19 5l-4.2 1-9.2 9.2M7 17l-2 2M17 17l2 2" {...common} />
        </>
      );
      break;
    case 'species':
      shape = (
        <>
          <path d="M4.5 19c1.5-6 4-9 7.5-9s6 3 7.5 9c-3.5 1.6-11.5 1.6-15 0Z" {...common} />
          <circle cx="9" cy="9" r="1" fill="currentColor" />
          <path d="M12 6.5c2-2 4.5-2.2 6.5-1.2" {...common} />
        </>
      );
      break;
    default:
      shape = <circle cx="12" cy="12" r="8" {...common} />;
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="g-nav-svg">
      {shape}
    </svg>
  );
}

export function OrbMark({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="g-orb-mark">
      <defs>
        <radialGradient id="orbCore" cx="38%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#fff8d8" />
          <stop offset="38%" stopColor="#ffc46b" />
          <stop offset="74%" stopColor="#d88bb5" />
          <stop offset="100%" stopColor="#5b3d86" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="23" fill="rgba(255,196,107,0.16)" />
      <circle cx="32" cy="32" r="17" fill="url(#orbCore)" stroke="#f5e2b7" strokeWidth="1.4" />
      <path d="M22 27c2.5 5.5 7.5 8.5 13 9M42 25c-3 4.5-7 7-12 8.5" fill="none" stroke="rgba(255,255,255,0.62)" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="26.5" cy="26" r="2.2" fill="rgba(255,255,255,0.72)" />
    </svg>
  );
}

export function ArrowRight() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="g-arrow">
      <path d="M2 8h11m0 0-4-4m4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
