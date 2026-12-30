import { useEffect, useMemo, useRef, useState } from 'react';
import { LocalGameRepository } from './data';
import { createInitialState, dispatch, getPlayerView, runAiTurn } from './rules';
import type { GameCommand, GameState, PublicContestView } from './rules/types';
import { DroughtSceneScreen } from './ui/screens/DroughtSceneScreen';
import { SetupScreen } from './ui/screens/SetupScreen';
import { ChronicleScreen } from './ui/game/ChronicleScreen';
import { ContestScreen } from './ui/game/ContestScreen';
import { GodsScreen } from './ui/game/GodsScreen';
import { Nav, type GameScreen } from './ui/game/Nav';
import { PeopleScreen } from './ui/game/PeopleScreen';
import { PowerDock } from './ui/game/PowerDock';
import { ResultsScreen } from './ui/game/ResultsScreen';
import { SettingsScreen } from './ui/game/SettingsScreen';
import { SpeciesScreen } from './ui/game/SpeciesScreen';
import { TopBar } from './ui/game/TopBar';
import { WarScreen } from './ui/game/WarScreen';
import { WorldScreen } from './ui/game/WorldScreen';
import { getTourStep } from './ui/game/tour';
import { atlasSound } from './ui/sound';

const repo = new LocalGameRepository();

function readMuted(): boolean {
  try {
    return localStorage.getItem('gotlu_muted') === '1';
  } catch {
    return false;
  }
}

function readReduced(): boolean {
  try {
    const stored = localStorage.getItem('gotlu_reduced');
    if (stored !== null) return stored === '1';
  } catch {
    // fall through to system preference
  }
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function flowSnapshot(state: GameState) {
  const human = state.gods[state.humanGodId];
  return {
    isCreator: Boolean(human?.isCreator),
    stage: human?.progressionStage,
    seasonEnded: state.seasonEnded,
    contestActive: Boolean(state.activeContest?.active),
  };
}

export function App() {
  const [boot] = useState(() => {
    const saved = repo.load();
    return {
      saved,
      state: saved ?? createInitialState(),
      showTitle: Boolean(saved?.started),
    };
  });
  const [state, setState] = useState<GameState>(boot.state);
  const [showTitle, setShowTitle] = useState<boolean>(boot.showTitle);
  const [screen, setScreen] = useState<GameScreen>('world');
  const [mapMode, setMapMode] = useState<'system' | 'region'>(() => (boot.state.gods[boot.state.humanGodId]?.isCreator ? 'region' : 'system'));
  const [focusSiteId, setFocusSiteId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; isError: boolean } | null>(null);
  const [muted, setMuted] = useState<boolean>(readMuted);
  const [reducedMotion, setReducedMotion] = useState<boolean>(readReduced);
  const [demoScene, setDemoScene] = useState(false);
  const [presetWarTarget, setPresetWarTarget] = useState<string | null>(null);
  const [seenContestResultId, setSeenContestResultId] = useState<string | null>(null);

  const demoRef = useRef(false);
  const savedBeforeDemo = useRef<GameState | null>(null);
  const savedShowTitleBeforeDemo = useRef(false);
  const flowRef = useRef(flowSnapshot(boot.state));
  const seenResultRef = useRef<string | null>(null);

  const view = useMemo(() => getPlayerView(state, state.humanGodId), [state]);
  const tour = useMemo(() => getTourStep(view), [view]);

  // Persist sound & motion preferences and keep the sound engine in sync.
  useEffect(() => {
    atlasSound.setMuted(muted);
    try {
      localStorage.setItem('gotlu_muted', muted ? '1' : '0');
    } catch {
      // storage unavailable
    }
  }, [muted]);

  useEffect(() => {
    try {
      localStorage.setItem('gotlu_reduced', reducedMotion ? '1' : '0');
    } catch {
      // storage unavailable
    }
  }, [reducedMotion]);

  // Automatic transitions: contests open, Orb wins go to species design, season end goes to results.
  useEffect(() => {
    if (demoRef.current || showTitle) return;
    const human = state.gods[state.humanGodId];
    const prev = flowRef.current;
    if (!human) return;

    if (!prev.seasonEnded && state.seasonEnded) {
      setScreen('results');
    } else if (!prev.isCreator && human.isCreator && human.progressionStage === 'species_design') {
      // Winning an Orb always opens species design first, never the contest board.
      setScreen('species');
    } else if (prev.stage === 'species_design' && human.progressionStage === 'early_civilization') {
      setScreen('world');
      setMapMode('region');
      setFocusSiteId(null);
    } else if (prev.isCreator && !human.isCreator) {
      setScreen('world');
      setMapMode('system');
      setFocusSiteId(null);
    } else if (state.activeContest?.active && !prev.contestActive && !human.isCreator) {
      // Open Orb Hour once when it starts for a Godling. Creators see a LIVE badge and may watch.
      setScreen('contest');
    } else if (
      prev.contestActive &&
      !state.activeContest?.active &&
      state.lastContestResult &&
      !human.isCreator &&
      human.progressionStage !== 'species_design'
    ) {
      const result: PublicContestView = getPlayerView(state, state.humanGodId).lastContestResult!;
      const tookPart = result.myBids.length > 0 || result.finderGodId === state.humanGodId;
      const resultKey = `${result.id}-${result.day}`;
      if (tookPart && seenResultRef.current !== resultKey) {
        seenResultRef.current = resultKey;
        setSeenContestResultId(resultKey);
        setScreen('contest');
      }
    }
    flowRef.current = {
      isCreator: Boolean(human.isCreator),
      stage: human.progressionStage,
      seasonEnded: state.seasonEnded,
      contestActive: Boolean(state.activeContest?.active),
    };
  }, [state, showTitle]);

  // The world keeps moving while the tab is closed or the title screen waits.
  useEffect(() => {
    if (demoScene || demoRef.current || showTitle || !view.started) return undefined;
    const catchUp = () => {
      if (demoRef.current) return;
      let left = 0;
      try {
        const last = Number(localStorage.getItem('gotlu_seen'));
        const now = Date.now();
        left = last ? Math.floor((now - last) / 60_000) : 0;
        localStorage.setItem('gotlu_seen', String(last && left < 1 ? last : now));
      } catch {
        left = 0;
      }
      if (left < 1) return;
      setState((prev) => {
        if (!prev.started || prev.seasonEnded) return prev;
        let next = prev;
        let rest = left;
        while (rest > 0 && next.started && !next.seasonEnded) {
          const res = dispatch(next, { type: 'ADVANCE_TIME', minutes: Math.min(60, rest) });
          if (!res.ok) break;
          next = runAiTurn(res.state);
          rest -= 60;
        }
        if (!demoRef.current) repo.save(next);
        return next;
      });
    };
    catchUp();
    const id = window.setInterval(catchUp, 30_000);
    return () => window.clearInterval(id);
  }, [showTitle, demoScene, view.started]);

  const handleDispatch = (cmd: GameCommand) => {
    const isDemo = demoRef.current;
    const prevState = state;
    const res = dispatch(state, cmd);
    if (!res.ok) {
      setNotice({ text: res.error ?? 'Action blocked.', isError: true });
      return;
    }

    let nextState = res.state;
    const noAi = [
      'START_GAME',
      'SET_NAME',
      'DISMISS_TUTORIAL',
      'DEV_START_DILEMMA',
      'DEV_SET_SEED',
      'DEV_GRANT_AETHER',
      'DEV_MAKE_CREATOR',
      'DEV_START_WAR',
      'DEV_START_CONTEST',
    ];
    if (!isDemo && !noAi.includes(cmd.type)) {
      nextState = runAiTurn(nextState);
    }

    // Complete the guided first session as soon as the first dilemma or rain answer lands.
    if (!nextState.tutorialDismissed) {
      const prevHuman = prevState.gods[prevState.humanGodId];
      const nextHuman = nextState.gods[nextState.humanGodId];
      if (nextHuman?.isCreator && nextHuman.progressionStage === 'early_civilization' && prevHuman?.isCreator) {
        const before = prevHuman.activeDilemmaId;
        const resolvedDilemma =
          cmd.type === 'RESOLVE_DILEMMA' && before !== null && nextHuman.activeDilemmaId !== before;
        const rainResolved = cmd.type === 'USE_ABILITY' && cmd.abilityId === 'w_rain' && nextHuman.activeDilemmaId !== 'dc_dry_river';
        if (resolvedDilemma || rainResolved) {
          const dismissed = dispatch(nextState, { type: 'DISMISS_TUTORIAL' });
          if (dismissed.ok) nextState = dismissed.state;
        }
      }
    }

    setState(nextState);
    if (!isDemo) {
      repo.save(nextState);
      try {
        localStorage.setItem('gotlu_seen', String(Date.now()));
      } catch {
        // ignore
      }
      atlasSound.playAmbient();
    }

    if (res.events.length > 0) {
      const lastEvent = res.events[res.events.length - 1];
      setNotice({ text: `${lastEvent.message}${lastEvent.reason ? ` — ${lastEvent.reason}` : ''}`, isError: false });
    } else {
      setNotice(null);
    }

    if (cmd.type === 'START_GAME') {
      setShowTitle(false);
      setScreen('world');
      setMapMode('system');
      setFocusSiteId(null);
      setPresetWarTarget(null);
      flowRef.current = flowSnapshot(nextState);
      atlasSound.playChime();
      atlasSound.playAmbient();
    }
    if (cmd.type === 'DESIGN_SPECIES') {
      setScreen('world');
      setMapMode('region');
      setFocusSiteId(null);
    }
    if (cmd.type === 'REST_UNTIL_ORB_HOUR') {
      atlasSound.playClick();
    }
    if (cmd.type === 'DECLARE_WAR') {
      setPresetWarTarget(null);
    }
    if (cmd.type === 'ADVANCE_TIME' || cmd.type === 'RESOLVE_WAR_ROUND' || cmd.type.startsWith('DEV_')) {
      setFlowFromState(nextState);
    }
  };

  const setFlowFromState = (nextState: GameState) => {
    // Let the transition effect observe the new state without comparing against stale pre-action flags.
    flowRef.current = flowSnapshot(state);
    void nextState;
  };

  const handleNav = (next: GameScreen) => {
    atlasSound.playClick();
    setNotice(null);
    if (next !== 'war') setPresetWarTarget(null);
    setScreen(next);
    setFocusSiteId(null);
  };

  const toggleMute = () => {
    const next = atlasSound.toggleMute();
    setMuted(next);
    if (!next) {
      atlasSound.playAmbient();
      atlasSound.playClick();
    }
  };

  const continueSaved = () => {
    atlasSound.playAmbient();
    atlasSound.playChime();
    setShowTitle(false);
    setScreen(state.seasonEnded ? 'results' : 'world');
    setMapMode(state.gods[state.humanGodId]?.isCreator ? 'region' : 'system');
    setNotice(null);
    flowRef.current = flowSnapshot(state);
  };

  const startDroughtDemo = () => {
    savedBeforeDemo.current = demoRef.current ? savedBeforeDemo.current : state;
    savedShowTitleBeforeDemo.current = demoRef.current ? savedShowTitleBeforeDemo.current : showTitle;
    const fresh = createInitialState({ seed: 104729, humanDomain: 'water', started: false });
    const demo = dispatch(fresh, {
      type: 'START_GAME',
      domain: 'water',
      name: 'Aureon',
      seed: 104729,
      startAsCreator: true,
    }).state;
    demoRef.current = true;
    setDemoScene(true);
    setShowTitle(false);
    setState(demo);
    setNotice(null);
  };

  const exitDroughtDemo = () => {
    demoRef.current = false;
    setDemoScene(false);
    const restored = savedBeforeDemo.current ?? repo.load() ?? createInitialState();
    savedBeforeDemo.current = null;
    setState(restored);
    setShowTitle(savedShowTitleBeforeDemo.current && restored.started);
    setScreen('world');
    setNotice(null);
    flowRef.current = flowSnapshot(restored);
  };

  const handleReset = () => {
    repo.reset();
    const fresh = createInitialState();
    demoRef.current = false;
    setDemoScene(false);
    savedBeforeDemo.current = null;
    setState(fresh);
    setShowTitle(false);
    setScreen('world');
    setMapMode('system');
    setFocusSiteId(null);
    setPresetWarTarget(null);
    setNotice({ text: 'Season reset. The archive is clear.', isError: false });
    flowRef.current = flowSnapshot(fresh);
    try {
      localStorage.setItem('gotlu_seen', String(Date.now()));
    } catch {
      // ignore
    }
  };

  const handleImport = (raw: string) => {
    const res = repo.importJson(raw);
    if (!res.ok) return { ok: false, error: res.error };
    repo.save(res.state);
    setState(res.state);
    setShowTitle(false);
    setScreen('world');
    setMapMode(res.state.gods[res.state.humanGodId]?.isCreator ? 'region' : 'system');
    setNotice({ text: 'Save imported. The season continues.', isError: false });
    flowRef.current = flowSnapshot(res.state);
    try {
      localStorage.setItem('gotlu_seen', String(Date.now()));
    } catch {
      // ignore
    }
    return { ok: true };
  };

  const openWar = (targetId: string | null) => {
    setPresetWarTarget(targetId);
    setNotice(null);
    setScreen('war');
  };

  // Deep link for the first scene: ?scene=drought (and &answer=rain|wells for visual checks).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('scene') === 'drought' && !demoRef.current) {
      startDroughtDemo();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (demoScene && view.started) {
    return (
      <DroughtSceneScreen
        view={view}
        reducedMotion={reducedMotion}
        muted={muted}
        onToggleMute={toggleMute}
        onDispatch={handleDispatch}
        onExit={exitDroughtDemo}
        onReplay={startDroughtDemo}
      />
    );
  }

  if (showTitle || !view.started) {
    return (
      <div className={`app-shell ${reducedMotion ? 'reduced-motion' : ''}`}>
        <SetupScreen
          defaultSeed={view.seed}
          hasSave={Boolean(boot.saved?.started) && showTitle && !demoScene}
          onContinue={continueSaved}
          onStart={(opts) =>
            handleDispatch({
              type: 'START_GAME',
              domain: opts.domain,
              name: opts.name,
              appearance: opts.appearance,
              seed: opts.seed,
            })
          }
          onPreviewDrought={startDroughtDemo}
        />
      </div>
    );
  }

  return (
    <div className={`g-app ${reducedMotion ? 'reduced-motion' : ''} screen-${screen}`}>
      <TopBar view={view} muted={muted} onToggleMute={toggleMute} />

      <Nav view={view} active={screen} onNavigate={handleNav} />

      <main className={`g-main ${screen === 'world' ? 'has-dock' : ''}`}>
        {notice && (
          <div className={`g-notice-bar ${notice.isError ? 'error' : ''}`} role="status">
            <span className="g-notice-icon" aria-hidden="true">{notice.isError ? '!' : '✦'}</span>
            <span className="g-notice-text">{notice.text}</span>
            <button type="button" className="g-notice-close" onClick={() => setNotice(null)} aria-label="Dismiss message">×</button>
          </div>
        )}

        {screen === 'world' && (
          <WorldScreen
            view={view}
            reducedMotion={reducedMotion}
            mapMode={mapMode}
            onMapModeChange={setMapMode}
            focusSiteId={focusSiteId}
            onFocusSite={setFocusSiteId}
            tour={tour}
            onDismissTour={() => handleDispatch({ type: 'DISMISS_TUTORIAL' })}
            onDispatch={handleDispatch}
            onNavigate={handleNav}
          />
        )}

        {screen === 'people' && <PeopleScreen view={view} onDispatch={handleDispatch} onNavigate={handleNav} />}

        {screen === 'gods' && <GodsScreen view={view} onDispatch={handleDispatch} onOpenWar={openWar} />}

        {screen === 'chronicle' && <ChronicleScreen view={view} onNavigate={handleNav} />}

        {screen === 'settings' && (
          <SettingsScreen
            view={view}
            muted={muted}
            reducedMotion={reducedMotion}
            onToggleMute={toggleMute}
            onToggleReducedMotion={() => setReducedMotion((v) => !v)}
            onExport={() => repo.exportJson(state)}
            onImport={handleImport}
            onReset={handleReset}
            onDispatch={handleDispatch}
          />
        )}

        {screen === 'contest' && (
          <ContestScreen
            key={seenContestResultId ?? 'contest'}
            view={view}
            tour={tour}
            onDismissTour={() => handleDispatch({ type: 'DISMISS_TUTORIAL' })}
            onDispatch={handleDispatch}
            onNavigate={handleNav}
          />
        )}

        {screen === 'war' && (
          <WarScreen key={presetWarTarget ?? 'war'} view={view} presetTargetId={presetWarTarget} onDispatch={handleDispatch} onNavigate={handleNav} />
        )}

        {screen === 'species' && (
          <SpeciesScreen
            view={view}
            tour={tour}
            onDismissTour={() => handleDispatch({ type: 'DISMISS_TUTORIAL' })}
            onDispatch={handleDispatch}
            onNavigate={handleNav}
          />
        )}

        {screen === 'results' && <ResultsScreen view={view} onNavigate={handleNav} onResetGame={handleReset} />}
      </main>

      {screen === 'world' && (
        <PowerDock
          view={view}
          pendingAbilityId={null}
          onChoose={(abilityId) => {
            // PowerDock clicks are routed to the World screen through a lightweight custom event.
            window.dispatchEvent(new CustomEvent('gotlu-power-choose', { detail: abilityId }));
          }}
        />
      )}
    </div>
  );
}
