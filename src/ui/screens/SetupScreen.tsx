import { useState } from 'react';
import { ASSET_MANIFEST } from '../../assets/manifest';
import { ABILITIES, APPEARANCE_OPTIONS, DOMAIN_META } from '../../rules/content';
import type { DomainId, GodAppearance, GodSigil } from '../../rules/types';

interface SetupScreenProps {
  defaultSeed: number;
  hasSave?: boolean;
  onContinue?: () => void;
  onStart: (opts: { name: string; domain: DomainId; appearance: GodAppearance; seed: number }) => void;
  onPreviewDrought: () => void;
}

const DOMAIN_ORDER: DomainId[] = ['water', 'fire', 'wisdom'];

const DOMAIN_SIGILS: Record<DomainId, { defaultSigil: GodSigil; glyph: string; tagline: string; color: string }> = {
  water: { defaultSigil: 'wave', glyph: '≈', tagline: 'Rain, tides & renewal', color: '#4F9DA6' },
  fire: { defaultSigil: 'flame', glyph: '△', tagline: 'Hearths, forge & resolve', color: '#E07A47' },
  wisdom: { defaultSigil: 'eye', glyph: '◇', tagline: 'Omens, ruins & memory', color: '#D9B26A' },
};

const PETALS = Array.from({ length: 16 }, (_, i) => ({
  id: i,
  left: `${(i * 15 + 4) % 97}%`,
  size: 7 + (i % 4) * 2,
  delay: `${(i * 0.78).toFixed(2)}s`,
  duration: `${(7.5 + (i % 5) * 1.4).toFixed(1)}s`,
}));

export function SetupScreen({ defaultSeed, hasSave = false, onContinue, onStart, onPreviewDrought }: SetupScreenProps) {
  const [name, setName] = useState('Aureon');
  const [domain, setDomain] = useState<DomainId>('water');
  const [sigil, setSigil] = useState<GodSigil>('wave');
  const [color, setColor] = useState<string>(DOMAIN_SIGILS.water.color);
  const [formTitle, setFormTitle] = useState<string>(APPEARANCE_OPTIONS.forms[0]);
  const [showAppearance, setShowAppearance] = useState(false);

  const selectedSigil = APPEARANCE_OPTIONS.sigils.find((s) => s.id === sigil) ?? APPEARANCE_OPTIONS.sigils[0];
  const domainPowers = ABILITIES.filter((a) => a.domain === domain);

  const handleDomainSelect = (d: DomainId) => {
    setDomain(d);
    setSigil(DOMAIN_SIGILS[d].defaultSigil);
    setColor(DOMAIN_SIGILS[d].color);
  };

  const handleEnter = () => {
    onStart({
      name: name.trim() || 'Aureon',
      domain,
      appearance: { sigil, color, formTitle },
      seed: defaultSeed,
    });
  };

  return (
    <div className="celestial-opening" role="main">
      {/* Responsive Moonlit Bridge Backgrounds */}
      <div
        className="opening-bg-layer opening-bg-mobile"
        style={{ backgroundImage: `url(${ASSET_MANIFEST.celestial.bridgeBg})` }}
        aria-hidden="true"
      />
      <div
        className="opening-bg-layer opening-bg-desktop"
        style={{ backgroundImage: `url(${ASSET_MANIFEST.celestial.bridgeWideBg})` }}
        aria-hidden="true"
      />

      {/* Lantern ambient glows */}
      <div className="opening-lantern-glow glow-a" aria-hidden="true" />
      <div className="opening-lantern-glow glow-b" aria-hidden="true" />
      <div className="opening-lantern-glow glow-c" aria-hidden="true" />

      <div className="opening-mist-layer" aria-hidden="true" />

      {/* Falling blossom petals */}
      <div className="opening-petals-layer" aria-hidden="true">
        {PETALS.map((p) => (
          <span
            key={p.id}
            className="falling-petal"
            style={{
              left: p.left,
              width: `${p.size}px`,
              height: `${p.size * 0.65}px`,
              animationDelay: p.delay,
              animationDuration: p.duration,
            }}
          />
        ))}
      </div>

      <div className="opening-layout">
        <header className="opening-header">
          <span className="celestial-eyebrow">Act I • Spawn as a Godling</span>
          <h1 className="celestial-title">Gods of the Living Universe</h1>
          <p className="opening-subtitle">
            Shape your Godling beneath the lanterns, then enter the solar system to hunt a Creator Orb.
          </p>
        </header>

        <section className="celestial-panel opening-sheet" aria-label="Create your Godling">
          <span className="corner-ornament tl" aria-hidden="true" />
          <span className="corner-ornament tr" aria-hidden="true" />
          <span className="corner-ornament bl" aria-hidden="true" />
          <span className="corner-ornament br" aria-hidden="true" />

          {hasSave && onContinue && (
            <button type="button" className="celestial-cta opening-continue" onClick={onContinue}>
              Continue your saved season →
            </button>
          )}

          {/* Live Godling emblem badge */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                flex: '0 0 44px',
                borderRadius: '50%',
                border: `2px solid ${color}`,
                color,
                background: 'rgba(27, 25, 48, 0.9)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.35rem',
              }}
            >
              {selectedSigil.glyph}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <strong style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: '1.08rem', color: '#F2E8D5' }}>
                {name.trim() || 'Unnamed Godling'}
              </strong>
              <div style={{ fontSize: '0.7rem', color: '#A996C4' }}>
                {formTitle} • {DOMAIN_META[domain].label} • {DOMAIN_META[domain].counters}
              </div>
            </div>
            <button
              type="button"
              className="compact"
              style={{
                minHeight: '36px',
                padding: '4px 10px',
                borderRadius: '6px',
                background: 'rgba(27, 25, 48, 0.85)',
                border: '1px solid rgba(217, 178, 106, 0.4)',
                color: '#FFC46B',
                fontSize: '0.72rem',
              }}
              onClick={() => setShowAppearance((v) => !v)}
            >
              {showAppearance ? 'Done' : 'Customize'}
            </button>
          </div>

          <div className="opening-domain-row" role="radiogroup" aria-label="Divine domain">
            {DOMAIN_ORDER.map((d) => {
              const meta = DOMAIN_META[d];
              const info = DOMAIN_SIGILS[d];
              const selected = domain === d;
              return (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`celestial-domain-btn ${selected ? 'selected' : ''}`}
                  style={{ '--domain-accent': info.color } as React.CSSProperties}
                  onClick={() => handleDomainSelect(d)}
                >
                  <span className="domain-glyph" aria-hidden="true">{info.glyph}</span>
                  <strong className="domain-label">{meta.label}</strong>
                  <span className="domain-hint">{info.tagline}</span>
                </button>
              );
            })}
          </div>

          {/* Powers preview */}
          <div
            style={{
              padding: '6px 8px',
              borderRadius: '6px',
              background: 'rgba(27, 25, 48, 0.72)',
              border: '1px solid rgba(217, 178, 106, 0.22)',
              fontSize: '0.7rem',
              color: '#A996C4',
            }}
          >
            <strong style={{ color: '#D9B26A' }}>Powers (20 Aether):</strong>{' '}
            {domainPowers.map((p) => p.name).join(' • ')}
          </div>
          <p style={{ margin: 0, fontSize: '0.7rem', lineHeight: 1.45, color: '#A996C4' }}>
            <strong style={{ color: '#D9B26A' }}>Always on:</strong> {DOMAIN_META[domain].passive}{' '}
            <strong style={{ color: '#D9B26A' }}>Weakness:</strong> {DOMAIN_META[domain].weakness}{' '}
            <strong style={{ color: '#D9B26A' }}>Earn Aether:</strong> {DOMAIN_META[domain].earnsBy}
          </p>

          {/* Collapsible Appearance customization */}
          {showAppearance && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {APPEARANCE_OPTIONS.sigils.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`Sigil ${s.label}`}
                    onClick={() => setSigil(s.id)}
                    style={{
                      minWidth: '42px',
                      minHeight: '38px',
                      borderRadius: '6px',
                      fontSize: '1rem',
                      background: sigil === s.id ? '#2E2745' : '#1B1930',
                      border: sigil === s.id ? '1.5px solid #FFC46B' : '1px solid rgba(217,178,106,0.3)',
                      color: '#F2E8D5',
                    }}
                  >
                    {s.glyph}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {APPEARANCE_OPTIONS.colors.map((col) => (
                  <button
                    key={col.id}
                    type="button"
                    aria-label={`Pigment ${col.label}`}
                    onClick={() => setColor(col.hex)}
                    style={{
                      width: '34px',
                      height: '34px',
                      borderRadius: '50%',
                      background: col.hex,
                      border: color === col.hex ? '2.5px solid #FFC46B' : '1px solid rgba(242,232,213,0.35)',
                    }}
                  />
                ))}
              </div>
              <label className="celestial-field">
                <span>Form Title</span>
                <select
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  style={{
                    minHeight: '40px',
                    padding: '6px 10px',
                    borderRadius: '6px',
                    background: '#1B1930',
                    border: '1px solid rgba(217,178,106,0.35)',
                    color: '#F2E8D5',
                  }}
                >
                  {APPEARANCE_OPTIONS.forms.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          <label className="celestial-field">
            <span>Your Godling Name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Aureon"
              maxLength={28}
              aria-label="Godling name"
            />
          </label>

          <button type="button" className={`celestial-cta ${hasSave ? 'opening-new' : ''}`} onClick={handleEnter}>
            {hasSave ? 'Start a new season →' : 'Enter the Solar System →'}
          </button>

          <button type="button" className="drought-preview-btn" onClick={onPreviewDrought}>
            <span>Preview the first scene</span>
            <small>Answer the High Scholar · bring rain · see the valley change</small>
          </button>

          <p className="opening-rule-note">
            50 starting Aether • Find an Orb, then win its Orb Hour contest to become a Creator
          </p>
        </section>
      </div>
    </div>
  );
}
