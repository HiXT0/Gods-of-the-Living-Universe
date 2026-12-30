import { useEffect, useMemo, useRef, useState } from 'react';
import { ASSET_MANIFEST } from '../../assets/manifest';
import { GAME_CONFIG } from '../../rules/config';
import { ABILITIES } from '../../rules/content';
import type { GameCommand, PlayerView } from '../../rules/types';
import { atlasSound } from '../sound';

interface DroughtSceneScreenProps {
  view: PlayerView;
  reducedMotion: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onDispatch: (cmd: GameCommand) => void;
  onExit: () => void;
  onReplay: () => void;
}

type TriedChoice = 'rain' | 'wells' | null;

interface StatsSnapshot {
  aether: number;
  food: number;
  trust: number;
  knowledge: number;
  cooperation: number;
  population: number;
  riverRefilled: boolean;
  emptyHut: boolean;
}

function snap(view: PlayerView): StatsSnapshot {
  const p = view.self.people;
  return {
    aether: view.self.aether,
    food: p?.food ?? 0,
    trust: p?.trust ?? 0,
    knowledge: p?.knowledge ?? 0,
    cooperation: p?.cooperation ?? 0,
    population: p?.population ?? 0,
    riverRefilled: Boolean(view.sites.reed_village?.riverRefilled),
    emptyHut: view.sites.reed_village?.emptyHutIndex !== null,
  };
}

function formatCountdown(minutes: number): string {
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hrs}h ${String(mins).padStart(2, '0')}m`;
}

function PowerGlyph({ kind }: { kind: 'rain' | 'flood' | 'current' }) {
  if (kind === 'rain') {
    return (
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path d="M9 18.5h13.5a4.5 4.5 0 0 0 .6-8.95A6.6 6.6 0 0 0 10.4 8.2 5.2 5.2 0 0 0 9 18.5Z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
        <path d="m11 22-1.2 4M16.5 22l-1.2 4M22 22l-1.2 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'flood') {
    return (
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path d="M4 19c2.7-2.6 5.3-2.6 8 0s5.3 2.6 8 0 5.3-2.6 8 0M4 25c2.7-2.6 5.3-2.6 8 0s5.3 2.6 8 0 5.3-2.6 8 0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        <path d="M16 5v9m0 0-3.3-3.3M16 14l3.3-3.3" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M5 12c4-3 8-3 11 0s7 3 11 0M5 20c4-3 8-3 11 0s7 3 11 0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="m19 6 5 6-6 1" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Arrow() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="drought-arrow">
      <path d="M2 8h11m0 0-4-4m4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function DroughtSceneScreen({
  view,
  reducedMotion,
  muted,
  onToggleMute,
  onDispatch,
  onExit,
  onReplay,
}: DroughtSceneScreenProps) {
  const [tried, setTried] = useState<TriedChoice>(null);
  const [outcome, setOutcome] = useState<{ before: StatsSnapshot; after: StatsSnapshot } | null>(null);
  const [rainFx, setRainFx] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const beforeRef = useRef<StatsSnapshot>(snap(view));
  const autoRanRef = useRef(false);

  const riverFlowing = Boolean(view.sites.reed_village?.riverRefilled);
  const isWater = view.self.domain === 'water';
  const rainAbility = ABILITIES.find((a) => a.id === 'w_rain')!;
  const rainOnCooldown = (view.self.abilityCooldowns.w_rain ?? 0) > view.day;
  const rainLocked = view.self.lockedAbilityId === 'w_rain' && view.day < view.self.lockedAbilityUntilDay;
  const canCallRain = isWater && view.self.aether >= rainAbility.cost && !rainOnCooldown && !rainLocked;
  const answered = tried !== null && outcome !== null;

  const drops = useMemo(
    () =>
      Array.from({ length: 54 }, (_, i) => ({
        left: `${(i * 37 + 11) % 100}%`,
        delay: `${((i * 17) % 90) / 100}s`,
        duration: `${0.62 + ((i * 13) % 38) / 100}s`,
        length: 26 + ((i * 19) % 34),
        opacity: 0.34 + ((i * 7) % 40) / 100,
      })),
    [],
  );

  // Wait for the rules result to arrive, then record the exact before/after numbers.
  useEffect(() => {
    if (!tried || outcome) return;
    const p = view.self.people;
    if (!p) return;
    const now = snap(view);
    if (tried === 'rain') {
      if (now.riverRefilled && now.aether < beforeRef.current.aether) {
        setOutcome({ before: beforeRef.current, after: now });
      }
    } else if (now.trust !== beforeRef.current.trust) {
      setOutcome({ before: beforeRef.current, after: now });
    }
  }, [tried, outcome, view]);

  const handleRain = () => {
    if (!canCallRain || tried) {
      setMessage(
        !isWater
          ? 'Only a Water god can call the rain. You may dig wells instead.'
          : rainOnCooldown
            ? 'Bring rain is resting until the next day.'
            : 'You need 20 Aether to call the rain.',
      );
      return;
    }
    beforeRef.current = snap(view);
    setTried('rain');
    setRainFx(true);
    setMessage(null);
    atlasSound.playRainBurst(5.6);
    onDispatch({ type: 'USE_ABILITY', godId: view.viewerGodId, abilityId: 'w_rain', targetSiteId: 'drying_riverbed' });
    window.setTimeout(() => setRainFx(false), 6200);
  };

  const handleWells = () => {
    if (tried) return;
    beforeRef.current = snap(view);
    setTried('wells');
    setMessage(null);
    atlasSound.playDrumCue();
    onDispatch({
      type: 'RESOLVE_DILEMMA',
      godId: view.viewerGodId,
      dilemmaId: 'dc_dry_river',
      choiceId: 'b',
    });
  };

  const tryOtherPower = (name: string) => {
    setMessage(`${name} cannot help a dry riverbed. Bring rain fills it, or dig wells with the High Scholar.`);
    window.setTimeout(() => setMessage(null), 3600);
  };

  // Deep-link helper for visual checks: ?scene=drought&answer=rain or &answer=wells.
  useEffect(() => {
    if (autoRanRef.current) return;
    const answer = new URLSearchParams(window.location.search).get('answer');
    if (answer !== 'rain' && answer !== 'wells') return;
    autoRanRef.current = true;
    if (answer === 'rain') handleRain();
    else handleWells();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const mood = riverFlowing ? 'hopeful' : tried === 'wells' ? 'wary' : 'grieving';
  const portrait = ASSET_MANIFEST.scholar[mood as keyof typeof ASSET_MANIFEST.scholar];

  return (
    <div className={`drought-screen ${reducedMotion ? 'reduced-motion' : ''}`} data-scene="drought">
      <header className="drought-top">
        <div className="drought-brand">
          <span className="drought-brand-mark" aria-hidden="true">✦</span>
          <span className="drought-brand-long">Gods of the Living Universe</span>
          <span className="drought-brand-short">Living Universe</span>
        </div>
        <div className="drought-stats">
          <div className="drought-stat" aria-label={`Aether ${view.self.aether} of ${GAME_CONFIG.aetherCap}`}>
            <span className="drought-stat-icon aether" aria-hidden="true">◆</span>
            <span className="drought-stat-copy">
              <small>Aether</small>
              <strong>{view.self.aether}<i>/{GAME_CONFIG.aetherCap}</i></strong>
            </span>
          </div>
          <div className="drought-stat" aria-label={`Spark ${view.selfOrbSpark ?? 0} of ${GAME_CONFIG.sparkMax}`}>
            <span className="drought-stat-icon spark" aria-hidden="true">✧</span>
            <span className="drought-stat-copy">
              <small>Spark</small>
              <strong>{view.selfOrbSpark ?? 0}<i>/{GAME_CONFIG.sparkMax}</i></strong>
            </span>
          </div>
          <div className="drought-stat day" aria-label={`Day ${view.day}, Age ${view.age}`}>
            <span className="drought-stat-copy">
              <small>Day {view.day} · Age {view.age}</small>
              <strong>{String(view.hour).padStart(2, '0')}:{String(view.minute).padStart(2, '0')}</strong>
            </span>
          </div>
          <div className="drought-stat orb" aria-label="Time until Orb Hour">
            <span className="drought-stat-copy">
              <small>Orb Hour</small>
              <strong>{view.inOrbHour ? 'Now' : formatCountdown(view.minutesUntilOrbHour)}</strong>
            </span>
          </div>
        </div>
        <button
          type="button"
          className="drought-mute"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
        >
          {muted ? 'Sound off' : 'Sound on'}
        </button>
      </header>

      <div className="drought-map">
        <img
          className={`drought-map-img ${riverFlowing ? 'leaving' : 'showing'}`}
          src={ASSET_MANIFEST.drought.dry}
          alt="Painted valley map: cracked dry riverbed below snow mountains, with the Reed Folk village and warm lanterns"
          draggable={false}
        />
        <img
          className={`drought-map-img ${riverFlowing ? 'showing' : 'leaving'}`}
          src={ASSET_MANIFEST.drought.rain}
          alt="Painted valley map after rain: a full teal river winds through green reeds past the village"
          draggable={false}
        />
        <div className="drought-map-shade" aria-hidden="true" />
        <div className={`drought-village-glow ${riverFlowing ? 'on' : ''}`} aria-hidden="true" />

        {riverFlowing && (
          <svg className="drought-river-shine" viewBox="0 0 1000 667" preserveAspectRatio="none" aria-hidden="true">
            <path d="M503 150 C475 205 560 240 490 300 C430 352 520 398 488 452 C456 506 568 558 650 610" />
            <path className="late" d="M506 160 C482 212 548 244 484 300 C440 350 508 398 480 452 C452 504 550 554 630 602" />
          </svg>
        )}

        {rainFx && (
          <div className="drought-rain" aria-hidden="true">
            {drops.map((d, i) => (
              <span
                key={i}
                style={{
                  left: d.left,
                  animationDelay: d.delay,
                  animationDuration: d.duration,
                  height: `${d.length}px`,
                  opacity: d.opacity,
                }}
              />
            ))}
          </div>
        )}

        <div className="drought-place-pin headwaters">
          <span className="pin-dot" aria-hidden="true" />
          <span>Mist Headwaters</span>
        </div>
        <div className="drought-place-pin riverbed">
          <span className="pin-dot" aria-hidden="true" />
          <span>{riverFlowing ? 'The river is full' : 'Drying Riverbed'}</span>
        </div>
        <div className="drought-place-pin village">
          <span className="pin-dot" aria-hidden="true" />
          <span>Reed Shallows</span>
        </div>

        {tried === 'wells' && (
          <div className="drought-well-marks" aria-hidden="true">
            <span className="well-mark w1">Well I</span>
            <span className="well-mark w2">Well II</span>
            <span className="well-mark w3">Well III</span>
          </div>
        )}

        <div className="drought-map-caption">
          <span className={`drought-state-dot ${riverFlowing ? 'wet' : ''}`} aria-hidden="true" />
          {riverFlowing
            ? 'The valley after rain · river flowing to the sea'
            : 'The valley before rain · Day 1 of the first Age'}
        </div>
      </div>

      <section className={`drought-card ${answered ? 'answered' : ''}`} aria-live="polite">
        {!answered ? (
          <>
            <div className="drought-card-head">
              <div className="drought-portrait">
                <img src={portrait} alt={`High Scholar of the Reed Folk, ${mood}`} />
              </div>
              <div className="drought-card-title">
                <span className="drought-eyebrow">High Scholar · Reed Folk</span>
                <h1>You Promised Rain</h1>
                <p>A drought dilemma · Reed Shallows</p>
              </div>
            </div>

            <blockquote className="drought-quote">
              “The basin is cracked clay and one hut already stands empty. Bring rain to the bed, or spend our rations digging deep wells?”
            </blockquote>

            <div className="drought-choices">
              <button
                type="button"
                className="drought-choice primary"
                onClick={handleRain}
                disabled={!canCallRain}
              >
                <span className="choice-main">
                  <strong>Call the rain</strong>
                  <span className="choice-detail">Refills the riverbed and restores the reeds.</span>
                </span>
                <span className="choice-effects">
                  <span className="effect cost">−20 Aether</span>
                  <span className="effect gain">+14 Food</span>
                  <span className="effect gain">+6 Trust</span>
                  <span className="effect cost">−3 Knowledge</span>
                </span>
                <Arrow />
              </button>

              <button type="button" className="drought-choice secondary" onClick={handleWells}>
                <span className="choice-main">
                  <strong>Dig emergency wells</strong>
                  <span className="choice-detail">Hard digging finds water, but the river stays dry.</span>
                </span>
                <span className="choice-effects">
                  <span className="effect cost">−8 Trust</span>
                  <span className="effect cost">−4 Cooperation</span>
                  <span className="effect gain">+8 Food</span>
                  <span className="effect gain">+6 Knowledge</span>
                </span>
                <Arrow />
              </button>
            </div>

            {!isWater && (
              <p className="drought-hint">Your domain is {view.self.domain}. Only a Water god can call the rain; you can still dig wells.</p>
            )}
            {isWater && (
              <p className="drought-hint">Bring rain costs 20 Aether now. The river and the village will change at once.</p>
            )}
          </>
        ) : (
          <div className="drought-outcome">
            <div className="drought-card-head compact-head">
              <div className="drought-portrait small">
                <img src={portrait} alt={`High Scholar of the Reed Folk, ${mood}`} />
              </div>
              <div className="drought-card-title">
                <span className="drought-eyebrow">
                  {tried === 'rain' ? 'The promise is kept' : 'The wells hold, for now'}
                </span>
                <h1>{tried === 'rain' ? 'The River Sings Again' : 'Water Beneath the Clay'}</h1>
              </div>
            </div>

            <blockquote className="drought-quote">
              {tried === 'rain'
                ? '“The river sings again. You kept your promise, and every hearth knows it.”'
                : '“The wells run, but the riverbed is still clay. We will remember who dug and who did not.”'}
            </blockquote>

            <div className="drought-deltas" aria-label="What changed">
              <div className="delta">
                <span>Aether</span>
                <strong>{outcome.before.aether} <Arrow /> {outcome.after.aether}</strong>
                <em className="down">{outcome.after.aether - outcome.before.aether}</em>
              </div>
              <div className="delta">
                <span>Food</span>
                <strong>{outcome.before.food} <Arrow /> {outcome.after.food}</strong>
                <em className="up">+{outcome.after.food - outcome.before.food}</em>
              </div>
              <div className="delta">
                <span>Trust</span>
                <strong>{outcome.before.trust} <Arrow /> {outcome.after.trust}</strong>
                <em className={outcome.after.trust >= outcome.before.trust ? 'up' : 'down'}>
                  {outcome.after.trust >= outcome.before.trust ? '+' : ''}{outcome.after.trust - outcome.before.trust}
                </em>
              </div>
              <div className="delta">
                <span>Knowledge</span>
                <strong>{outcome.before.knowledge} <Arrow /> {outcome.after.knowledge}</strong>
                <em className="down">{outcome.after.knowledge - outcome.before.knowledge}</em>
              </div>
              <div className="delta wide">
                <span>Riverbed</span>
                <strong className={outcome.after.riverRefilled ? 'good' : 'dry'}>
                  {outcome.before.riverRefilled ? 'Flowing' : 'Dry'} <Arrow /> {outcome.after.riverRefilled ? 'Flowing' : 'Dry'}
                </strong>
                <em>{outcome.after.riverRefilled ? 'Rested' : 'Unchanged'}</em>
              </div>
            </div>

            <p className="drought-why">
              <strong>Why:</strong>{' '}
              {tried === 'rain'
                ? 'Bring rain refilled the riverbed and reeds, cleared the empty hut, and lifted Food and Trust. Damp scrolls cost 3 Knowledge.'
                : 'Emergency wells added Food and Knowledge, but forced labour and a broken promise lowered Trust and Cooperation. The riverbed stays dry.'}
            </p>

            <div className="drought-actions">
              <button type="button" className="drought-cta" onClick={onExit}>
                Begin your own season <Arrow />
              </button>
              <button type="button" className="drought-replay" onClick={onReplay}>
                Play the scene again
              </button>
            </div>
          </div>
        )}
      </section>

      {message && (
        <div className="drought-message" role="status">
          {message}
        </div>
      )}

      <nav className="drought-powers" aria-label="Domain powers">
        <button
          type="button"
          className={`drought-power ${tried === 'rain' ? 'used' : 'ready'}`}
          onClick={handleRain}
          disabled={answered || (tried === 'rain')}
          aria-label="Bring rain, 20 Aether"
        >
          <span className="power-icon"><PowerGlyph kind="rain" /></span>
          <span className="power-copy">
            <strong>Bring rain</strong>
            <small>{tried === 'rain' ? 'Cooldown · Day 2' : '20 Aether · Ready'}</small>
          </span>
        </button>
        <button
          type="button"
          className="drought-power"
          onClick={() => tryOtherPower('Calm a flood')}
        >
          <span className="power-icon"><PowerGlyph kind="flood" /></span>
          <span className="power-copy">
            <strong>Calm a flood</strong>
            <small>20 Aether · No use</small>
          </span>
        </button>
        <button
          type="button"
          className="drought-power"
          onClick={() => tryOtherPower('Raise a current')}
        >
          <span className="power-icon"><PowerGlyph kind="current" /></span>
          <span className="power-copy">
            <strong>Raise current</strong>
            <small>20 Aether · No use</small>
          </span>
        </button>
      </nav>
    </div>
  );
}
