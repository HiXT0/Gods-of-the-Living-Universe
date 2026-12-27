import { useState } from 'react';
import { DOMAIN_META } from '../../rules/content';
import type { DomainId, GameCommand } from '../../rules/types';

interface SetupScreenProps {
  defaultSeed: number;
  onDispatch: (cmd: GameCommand) => void;
}

export function SetupScreen({ defaultSeed, onDispatch }: SetupScreenProps) {
  const [name, setName] = useState('Aurelia of the Reed');
  const [domain, setDomain] = useState<DomainId>('water');
  const [seedText, setSeedText] = useState(String(defaultSeed));

  const submit = () => {
    const parsedSeed = Number(seedText);
    const seed = Number.isFinite(parsedSeed) && parsedSeed > 0 ? Math.floor(parsedSeed) : defaultSeed;
    onDispatch({ type: 'START_GAME', name: name.trim() || 'Nameless Deity', domain, seed });
  };

  return (
    <main className="main-content" style={{ paddingBottom: '28px', maxWidth: '640px', margin: '0 auto', width: '100%' }}>
      <div className="card">
        <div className="card-header">
          <div>
            <h1>Gods of the Living Universe</h1>
            <p className="muted" style={{ margin: '2px 0 0' }}>
              Stage 1 Atlas Edition • 8 Gods • 6 Weeks • Local Replayable Simulation
            </p>
          </div>
          <span className="badge ochre">Tabula I</span>
        </div>

        <p className="speech" style={{ margin: '4px 0' }}>
          “The riverbed sits dry, three Orbs murmur beneath old stone, and seven rival gods stir across the globe.”
        </p>

        <label className="field">
          Your Divine Name
          <input
            type="text"
            value={name}
            maxLength={36}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter a name"
          />
        </label>

        <div className="stack">
          <span className="muted" style={{ fontWeight: 600, textTransform: 'uppercase', fontSize: '0.78rem' }}>
            Choose Your Domain
          </span>
          <div className="grid-3">
            {(['water', 'fire', 'wisdom'] as DomainId[]).map((d) => {
              const meta = DOMAIN_META[d];
              return (
                <button
                  key={d}
                  type="button"
                  className={`domain-choice ${domain === d ? 'selected' : ''}`}
                  aria-pressed={domain === d}
                  onClick={() => setDomain(d)}
                >
                  <strong style={{ color: meta.color, fontFamily: 'var(--font-title)', fontSize: '1.25rem' }}>
                    {meta.label}
                  </strong>
                  <span className="muted" style={{ fontSize: '0.78rem' }}>
                    {meta.motto}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <label className="field">
          Season Seed (for exact replay)
          <input
            type="number"
            value={seedText}
            onChange={(e) => setSeedText(e.target.value)}
          />
        </label>

        <button type="button" className="primary" onClick={submit}>
          Begin the Six-Week Season
        </button>
      </div>
    </main>
  );
}
