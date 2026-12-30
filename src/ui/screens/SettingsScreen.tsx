import { useState } from 'react';
import type { GameState } from '../../rules/types';

interface SettingsScreenProps {
  rawState: GameState;
  showDevPanel: boolean;
  reducedMotion: boolean;
  onToggleDevPanel: () => void;
  onToggleReducedMotion: () => void;
  onExport: () => string;
  onImport: (raw: string) => { ok: boolean; error?: string };
  onReset: () => void;
}

export function SettingsScreen({
  showDevPanel,
  reducedMotion,
  onToggleDevPanel,
  onToggleReducedMotion,
  onExport,
  onImport,
  onReset,
}: SettingsScreenProps) {
  const [jsonBox, setJsonBox] = useState('');
  const [status, setStatus] = useState<string | null>(null);

  return (
    <div className="stack">
      <h2>Settings & Storage</h2>

      <section className="card">
        <h3>Accessibility & Tools</h3>
        <div className="row">
          <button type="button" onClick={onToggleReducedMotion}>
            Reduced Motion: {reducedMotion ? 'ON' : 'OFF'}
          </button>
          <button type="button" onClick={onToggleDevPanel}>
            Developer mode (skip waiting): {showDevPanel ? 'On' : 'Off'}
          </button>
        </div>
      </section>

      <section className="card">
        <h3>Save, Export, Import & Reset</h3>
        <p className="muted" style={{ margin: 0 }}>
          Your game saves automatically in browser local storage after every action.
        </p>
        <div className="row">
          <button
            type="button"
            className="primary"
            onClick={() => {
              const exported = onExport();
              setJsonBox(exported);
              setStatus('Save exported below. Copy or save this JSON to back up your season.');
            }}
          >
            Export Save JSON
          </button>
          <button
            type="button"
            onClick={() => {
              const res = onImport(jsonBox);
              setStatus(res.ok ? 'Save imported cleanly!' : res.error ?? 'Import failed.');
            }}
          >
            Import Save JSON
          </button>
          <button type="button" className="danger" onClick={onReset}>
            Reset Game
          </button>
        </div>

        <label className="field">
          Save JSON Buffer
          <textarea
            value={jsonBox}
            onChange={(e) => setJsonBox(e.target.value)}
            placeholder="Paste exported JSON save here to import..."
          />
        </label>

        {status && <div className="toast">{status}</div>}
      </section>
    </div>
  );
}
