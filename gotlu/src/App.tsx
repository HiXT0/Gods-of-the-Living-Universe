import { useMemo, useState } from 'react';
import { LocalGameRepository } from './data';
import { createInitialState, dispatch, getPlayerView, runAiTurn } from './rules';
import type { GameCommand, GameState } from './rules/types';
import { BottomNav, type ScreenId } from './ui/components/BottomNav';
import { DevPanel } from './ui/components/DevPanel';
import { TopBar } from './ui/components/TopBar';
import { AtlasScreen } from './ui/screens/AtlasScreen';
import { ChronicleScreen } from './ui/screens/ChronicleScreen';
import { MyGodScreen } from './ui/screens/MyGodScreen';
import { MyPeopleScreen } from './ui/screens/MyPeopleScreen';
import { OrbContestScreen } from './ui/screens/OrbContestScreen';
import { PantheonScreen } from './ui/screens/PantheonScreen';
import { SeasonResultsScreen } from './ui/screens/SeasonResultsScreen';
import { SettingsScreen } from './ui/screens/SettingsScreen';
import { SetupScreen } from './ui/screens/SetupScreen';
import { SiteDetailScreen } from './ui/screens/SiteDetailScreen';
import { SpeciesDesignerScreen } from './ui/screens/SpeciesDesignerScreen';
import { WarScreen } from './ui/screens/WarScreen';

const repo = new LocalGameRepository();

export function App() {
  const [state, setState] = useState<GameState>(() => repo.load() ?? createInitialState());
  const [screen, setScreen] = useState<ScreenId>('atlas');
  const [selectedSiteId, setSelectedSiteId] = useState<string | null>('reed_village');
  const [notice, setNotice] = useState<{ text: string; isError: boolean } | null>(null);
  const [showDevPanel, setShowDevPanel] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const view = useMemo(() => getPlayerView(state, state.humanGodId), [state]);

  const handleDispatch = (cmd: GameCommand) => {
    const res = dispatch(state, cmd);
    if (!res.ok) {
      setNotice({ text: res.error ?? 'Action blocked.', isError: true });
      return;
    }

    let nextState = res.state;
    // Run computer gods deterministically after time advances or game actions
    if (
      cmd.type === 'ADVANCE_TIME' ||
      cmd.type === 'RESOLVE_DILEMMA' ||
      cmd.type === 'EXPLORE_SITE' ||
      cmd.type === 'USE_ABILITY' ||
      cmd.type === 'PLACE_BID'
    ) {
      nextState = runAiTurn(nextState);
    }

    setState(nextState);
    repo.save(nextState);

    if (res.events.length > 0) {
      setNotice({ text: res.events[res.events.length - 1].message, isError: false });
    } else {
      setNotice(null);
    }

    if (cmd.type === 'START_GAME') {
      setScreen('atlas');
    }
    if (nextState.seasonEnded && cmd.type === 'ADVANCE_TIME') {
      setScreen('results');
    }
  };

  const handleReset = () => {
    repo.reset();
    const fresh = createInitialState();
    setState(fresh);
    setScreen('atlas');
    setNotice({ text: 'Season reset.', isError: false });
  };

  const handleImport = (raw: string) => {
    const res = repo.importJson(raw);
    if (!res.ok) return { ok: false, error: res.error };
    setState(res.state);
    repo.save(res.state);
    setScreen('atlas');
    return { ok: true };
  };

  if (!view.started) {
    return (
      <div className={`app-shell ${reducedMotion ? 'reduced-motion' : ''}`}>
        <SetupScreen defaultSeed={view.seed} onDispatch={handleDispatch} />
      </div>
    );
  }

  return (
    <div className={`app-shell ${reducedMotion ? 'reduced-motion' : ''}`}>
      <TopBar view={view} onOpenContest={() => setScreen('contest')} />

      <main className="main-content">
        {notice && (
          <div className={`toast ${notice.isError ? 'error' : ''}`} role="status">
            <span>{notice.text}</span>
            <button
              type="button"
              className="compact"
              style={{ minHeight: '32px', padding: '2px 8px' }}
              onClick={() => setNotice(null)}
              aria-label="Dismiss notification"
            >
              ×
            </button>
          </div>
        )}

        {showDevPanel && <DevPanel view={view} onDispatch={handleDispatch} />}

        {screen === 'atlas' && (
          <AtlasScreen
            view={view}
            selectedSiteId={selectedSiteId}
            onSelectSite={setSelectedSiteId}
            onNavigate={setScreen}
            onDispatch={handleDispatch}
          />
        )}
        {screen === 'site' && (
          <SiteDetailScreen
            view={view}
            siteId={selectedSiteId}
            onNavigate={setScreen}
            onDispatch={handleDispatch}
          />
        )}
        {screen === 'god' && (
          <MyGodScreen view={view} onNavigate={setScreen} onDispatch={handleDispatch} />
        )}
        {screen === 'people' && <MyPeopleScreen view={view} onDispatch={handleDispatch} />}
        {screen === 'species' && (
          <SpeciesDesignerScreen view={view} onNavigate={setScreen} onDispatch={handleDispatch} />
        )}
        {screen === 'contest' && (
          <OrbContestScreen view={view} onNavigate={setScreen} onDispatch={handleDispatch} />
        )}
        {screen === 'pantheon' && (
          <PantheonScreen view={view} onNavigate={setScreen} onDispatch={handleDispatch} />
        )}
        {screen === 'war' && (
          <WarScreen view={view} onNavigate={setScreen} onDispatch={handleDispatch} />
        )}
        {screen === 'chronicle' && <ChronicleScreen view={view} onNavigate={setScreen} />}
        {screen === 'results' && (
          <SeasonResultsScreen view={view} onNavigate={setScreen} onResetGame={handleReset} />
        )}
        {screen === 'settings' && (
          <SettingsScreen
            rawState={state}
            showDevPanel={showDevPanel}
            reducedMotion={reducedMotion}
            onToggleDevPanel={() => setShowDevPanel((v) => !v)}
            onToggleReducedMotion={() => setReducedMotion((v) => !v)}
            onExport={() => repo.exportJson(state)}
            onImport={handleImport}
            onReset={handleReset}
          />
        )}
      </main>

      <BottomNav active={screen} onNavigate={setScreen} />
    </div>
  );
}
