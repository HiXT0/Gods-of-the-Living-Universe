import { useMemo, useState } from 'react';
import { GAME_CONFIG } from '../../rules/config';
import { DILEMMAS } from '../../rules/content';
import type { GameCommand, PlayerView } from '../../rules/types';
import { atlasSound } from '../sound';
import { clockLabel } from './layout';

interface SettingsScreenProps {
  view: PlayerView;
  muted: boolean;
  reducedMotion: boolean;
  onToggleMute: () => void;
  onToggleReducedMotion: () => void;
  onExport: () => string;
  onImport: (raw: string) => { ok: boolean; error?: string };
  onReset: () => void;
  onDispatch: (cmd: GameCommand) => void;
}

export function SettingsScreen({
  view,
  muted,
  reducedMotion,
  onToggleMute,
  onToggleReducedMotion,
  onExport,
  onImport,
  onReset,
  onDispatch,
}: SettingsScreenProps) {
  const self = view.self;
  const [devMode, setDevMode] = useState(() => {
    try {
      return localStorage.getItem('gotlu_dev') === '1';
    } catch {
      return false;
    }
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [dilemmaId, setDilemmaId] = useState('dc_dry_river');
  const [warTarget, setWarTarget] = useState(view.others[0]?.id ?? '');
  const [seedText, setSeedText] = useState(String(view.seed));
  const [exportText, setExportText] = useState('');
  const [importText, setImportText] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const activeWar = view.wars.find((w) => w.active && (w.attackerId === self.id || w.defenderId === self.id || w.attackerAllies.includes(self.id) || w.defenderAllies.includes(self.id))) ?? view.wars.find((w) => w.active) ?? null;
  const minutesPerDay = GAME_CONFIG.hoursPerDay * GAME_CONFIG.minutesPerHour;
  const waitForOrbHour = useMemo(() => {
    const minuteOfDay = view.totalMinutes % minutesPerDay;
    const orbStart = GAME_CONFIG.orbHourStartHourUtc * GAME_CONFIG.minutesPerHour;
    const wait = (orbStart - minuteOfDay + minutesPerDay) % minutesPerDay;
    return wait === 0 ? minutesPerDay : wait;
  }, [view.totalMinutes, minutesPerDay]);

  const toggleDevMode = () => {
    setDevMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('gotlu_dev', next ? '1' : '0');
      } catch {
        // ignore storage failures
      }
      if (!next) setDrawerOpen(false);
      return next;
    });
  };

  const run = (cmd: GameCommand, note?: string) => {
    atlasSound.playClick();
    onDispatch(cmd);
    if (note) setMessage({ ok: true, text: note });
  };

  const devSkip = (minutes: number, label: string) => {
    if (minutes <= 0) return;
    run({ type: 'DEV_SKIP', minutes }, `Developer skipped ${label}. Skipped time never counts as away.`);
  };

  const doExport = () => {
    try {
      const json = onExport();
      setExportText(json);
      setMessage({ ok: true, text: 'Save exported below. You can copy it or download it as a file.' });
    } catch {
      setMessage({ ok: false, text: 'Could not export the save.' });
    }
  };

  const downloadExport = () => {
    if (!exportText) return;
    const blob = new Blob([exportText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gods-of-the-living-universe-day-${view.day}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyExport = async () => {
    if (!exportText) return;
    try {
      await navigator.clipboard.writeText(exportText);
      setMessage({ ok: true, text: 'Save copied to the clipboard.' });
    } catch {
      setMessage({ ok: false, text: 'Clipboard blocked. Select the text and copy it manually.' });
    }
  };

  const doImport = () => {
    const res = onImport(importText);
    if (!res.ok) setMessage({ ok: false, text: res.error ?? 'That is not a valid save.' });
    else setMessage({ ok: true, text: 'Save imported. The season continues from the imported day.' });
  };

  const seasonEndWait = Math.max(0, GAME_CONFIG.seasonDays * minutesPerDay - view.totalMinutes);

  return (
    <div className="g-screen g-scroll g-settings-screen">
      <div className="g-settings-wrap">
        <header className="g-screen-head">
          <div>
            <span className="g-eyebrow">Settings · Day {view.day} · Age {view.age}</span>
            <h1>Settings</h1>
            <p className="g-lead">Sound, motion, saves and a closed-by-default developer drawer. The world keeps moving while the tab is open or closed.</p>
          </div>
        </header>

        {message && (
          <div className={`g-settings-message ${message.ok ? 'ok' : 'bad'}`} role="status">
            {message.text}
          </div>
        )}

        <div className="g-settings-grid">
          <section className="g-card-block" aria-label="Audio and motion">
            <span className="g-small-label">Sound & motion</span>
            <div className="g-setting-row">
              <div>
                <strong>Ambient sound & action cues</strong>
                <small>Low synthesized celestial pad, rain, river ripple, drums for choices, war and Orb Hour. No external audio files.</small>
              </div>
              <button type="button" className={`g-toggle ${!muted ? 'on' : ''}`} aria-pressed={!muted} onClick={() => { onToggleMute(); }}>
                {muted ? 'Off' : 'On'}
              </button>
            </div>
            <div className="g-setting-row">
              <div>
                <strong>Reduce motion</strong>
                <small>Turns off drifting petals, map pulse rings, rain streaks, creature idle motion and scene transitions.</small>
              </div>
              <button type="button" className={`g-toggle ${reducedMotion ? 'on' : ''}`} aria-pressed={reducedMotion} onClick={onToggleReducedMotion}>
                {reducedMotion ? 'On' : 'Off'}
              </button>
            </div>
            <p className="g-note">Audio starts after your first click or key press; browsers block sound before a gesture. The preference is remembered on this device.</p>
          </section>

          <section className="g-card-block" aria-label="Saves">
            <span className="g-small-label">Saves</span>
            <p className="g-note">Your season is saved in this browser after every action. Export a file to keep a copy or move it to another browser.</p>
            <div className="g-save-actions">
              <button type="button" className="g-btn primary" onClick={doExport}>Prepare export</button>
              <button type="button" className="g-btn ghost" disabled={!exportText} onClick={downloadExport}>Download .json</button>
              <button type="button" className="g-btn ghost" disabled={!exportText} onClick={copyExport}>Copy</button>
            </div>
            {exportText && (
              <label className="g-field">
                <span>Export JSON</span>
                <textarea value={exportText} readOnly rows={4} onFocus={(e) => e.currentTarget.select()} />
              </label>
            )}
            <label className="g-field">
              <span>Import JSON</span>
              <textarea value={importText} onChange={(e) => setImportText(e.target.value)} rows={4} placeholder="Paste a previously exported save here…" />
            </label>
            <button type="button" className="g-btn ghost" disabled={!importText.trim()} onClick={doImport}>Import save</button>
          </section>

          <section className="g-card-block danger-zone" aria-label="Reset season">
            <span className="g-small-label">Reset</span>
            <p className="g-note">Reset erases this browser’s saved season and returns to the opening screen. Export first if you want to keep it.</p>
            {!confirmReset ? (
              <button type="button" className="g-btn ghost danger" onClick={() => setConfirmReset(true)}>
                Reset season…
              </button>
            ) : (
              <div className="g-confirm-reset">
                <strong>Erase the saved season and start over?</strong>
                <div className="g-save-actions">
                  <button type="button" className="g-btn war" onClick={() => { setConfirmReset(false); onReset(); }}>Yes, reset everything</button>
                  <button type="button" className="g-btn ghost" onClick={() => setConfirmReset(false)}>Keep my season</button>
                </div>
              </div>
            )}
          </section>

          <section className="g-card-block dev-zone" aria-label="Developer mode">
            <div className="g-setting-row">
              <div>
                <strong>Developer mode</strong>
                <small>Adds a collapsible drawer for testing. Closed by default. Skipped time never counts as absence, hunger or Orb loss.</small>
              </div>
              <button type="button" className={`g-toggle ${devMode ? 'on' : ''}`} aria-pressed={devMode} onClick={toggleDevMode}>
                {devMode ? 'On' : 'Off'}
              </button>
            </div>
            {devMode && (
              <button
                type="button"
                className="g-dev-toggle"
                aria-expanded={drawerOpen}
                onClick={() => setDrawerOpen((v) => !v)}
              >
                <span>{drawerOpen ? '▾' : '▸'} Developer tools</span>
                <small>{drawerOpen ? 'Collapse' : 'Open dev drawer'}</small>
              </button>
            )}
            {devMode && drawerOpen && (
              <div className="g-dev-drawer">
                <p className="g-note">Seed: {view.seed}. Developer skips restore your prior absence timer exactly, so away penalties never trigger.</p>

                <div className="g-dev-group">
                  <span className="g-small-label">Time</span>
                  <div className="g-dev-grid">
                    <button type="button" className="g-btn ghost small" onClick={() => devSkip(60, '1 hour')}>+1 hour</button>
                    <button type="button" className="g-btn ghost small" onClick={() => devSkip(minutesPerDay, '1 day')}>+1 day</button>
                    <button type="button" className="g-btn ghost small" onClick={() => devSkip(GAME_CONFIG.daysPerAge * minutesPerDay, '1 Age (7 days)')}>+1 Age (7 days)</button>
                    <button type="button" className="g-btn ghost small" onClick={() => devSkip(Math.min(waitForOrbHour, seasonEndWait), `to Orb Hour (${clockLabel(waitForOrbHour)})`)} disabled={Boolean(view.activeContest?.active) || seasonEndWait <= 0}>
                      Jump to Orb Hour{view.activeContest?.active ? ' (live)' : ''}
                    </button>
                    <button
                      type="button"
                      className="g-btn ghost small"
                      disabled={!activeWar}
                      onClick={() => {
                        if (!activeWar) return;
                        const diff = activeWar.nextRoundTotalMinutes - view.totalMinutes;
                        if (diff > 0) devSkip(diff, 'to the next war round');
                        else run({ type: 'RESOLVE_WAR_ROUND', godId: self.id, warId: activeWar.id }, 'Developer resolved the war round now.');
                      }}
                    >
                      Jump to war round
                    </button>
                    <button type="button" className="g-btn ghost small" onClick={() => devSkip(seasonEndWait, 'to season end')} disabled={view.seasonEnded || seasonEndWait <= 0}>Jump to season end</button>
                  </div>
                </div>

                <div className="g-dev-group">
                  <span className="g-small-label">Grants & state</span>
                  <div className="g-dev-grid">
                    <button type="button" className="g-btn ghost small" onClick={() => run({ type: 'DEV_UNLOCK' }, 'Developer filled Aether, revealed every clue and finished species changes.')}>Fill Aether & Spark · reveal clues · finish changes</button>
                    <button type="button" className="g-btn ghost small" onClick={() => run({ type: 'DEV_GRANT_AETHER', godId: self.id, amount: 100 }, 'Developer granted 100 Aether.')}>Grant +100 Aether</button>
                    <button type="button" className="g-btn ghost small" onClick={() => run({ type: 'DEV_MAKE_CREATOR', godId: self.id }, 'Developer granted an Orb to you.')}>Grant an Orb to me</button>
                    <button type="button" className="g-btn ghost small" onClick={() => run({ type: 'DEV_START_CONTEST' }, 'Developer opened an Orb Hour contest.')} disabled={Boolean(view.activeContest?.active)}>Start Orb Hour contest</button>
                  </div>
                </div>

                <div className="g-dev-group">
                  <span className="g-small-label">Start a dilemma</span>
                  <div className="g-helper-line">
                    <select value={dilemmaId} onChange={(e) => setDilemmaId(e.target.value)} aria-label="Dilemma to start">
                      {DILEMMAS.map((d) => (
                        <option key={d.id} value={d.id}>{d.title} · {d.role}</option>
                      ))}
                    </select>
                    <button type="button" className="g-btn ghost small" onClick={() => run({ type: 'DEV_START_DILEMMA', godId: self.id, dilemmaId }, 'Developer started the chosen dilemma.')}>Start dilemma</button>
                  </div>
                </div>

                <div className="g-dev-group">
                  <span className="g-small-label">Start a war</span>
                  <div className="g-helper-line">
                    <select value={warTarget} onChange={(e) => setWarTarget(e.target.value)} aria-label="War target">
                      {view.others.map((o) => (
                        <option key={o.id} value={o.id}>{o.name}</option>
                      ))}
                    </select>
                    <button type="button" className="g-btn ghost small" disabled={!warTarget} onClick={() => run({ type: 'DEV_START_WAR', attackerId: self.id, defenderId: warTarget }, 'Developer started a tribute war with no wait.')}>Start war</button>
                  </div>
                </div>

                <div className="g-dev-group">
                  <span className="g-small-label">Seed (advanced)</span>
                  <div className="g-helper-line">
                    <input type="number" value={seedText} onChange={(e) => setSeedText(e.target.value)} aria-label="Seed" />
                    <button type="button" className="g-btn ghost small" disabled={!Number.isFinite(Number(seedText))} onClick={() => run({ type: 'DEV_SET_SEED', seed: Number(seedText) }, 'Developer changed the random seed.')}>Set seed</button>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>

        <div className="g-settings-foot">
          <p className="g-note">
            Gods of the Living Universe · single-player static build. All rules are pure functions in <code>src/rules</code>, ready to sit behind a multiplayer server later.
          </p>
        </div>
      </div>
    </div>
  );
}
