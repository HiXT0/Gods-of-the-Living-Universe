import { useEffect, useMemo, useRef, useState } from 'react';
import { ASSET_MANIFEST } from '../../assets/manifest';
import { GAME_CONFIG } from '../../rules/config';
import { ABILITY_BY_ID, DILEMMA_BY_ID, SITE_BY_ID, getClueRiddle } from '../../rules/content';
import type { DilemmaDef, GameCommand, PlayerView } from '../../rules/types';
import { atlasSound } from '../sound';
import { ArrowRight, OrbMark, PowerIcon } from './glyphs';
import { HABITAT_INFO, clockLabel, siteName } from './layout';
import { RegionMap } from './RegionMap';
import { findObjectiveTarget, riddleFor, type TourStep } from './tour';
import type { GameScreen } from './Nav';

interface WorldScreenProps {
  view: PlayerView;
  reducedMotion: boolean;
  mapMode: 'system' | 'region';
  onMapModeChange: (mode: 'system' | 'region') => void;
  focusSiteId: string | null;
  onFocusSite: (siteId: string | null) => void;
  tour: TourStep | null;
  onDismissTour: () => void;
  onDispatch: (cmd: GameCommand) => void;
  onNavigate: (screen: GameScreen) => void;
}

interface Objective {
  eyebrow: string;
  title: string;
  body: string;
  cta: string;
  onClick: () => void;
  disabled?: boolean;
  hint?: string;
  secondary?: { label: string; onClick: () => void };
}

function SolarSystem({ view, onEnter }: { view: PlayerView; onEnter: (body: 'planet' | 'moon') => void }) {
  const known = view.orbs.filter((o) => o.siteId || o.siteFound || o.status !== 'hidden');
  const planetOrbs = known.filter((o) => (o.siteId ? SITE_BY_ID[o.siteId]?.body === 'planet' : false));
  const moonOrbs = known.filter((o) => (o.siteId ? SITE_BY_ID[o.siteId]?.body === 'moon' : false));
  const planetSettlements = view.others.filter((o) => o.isCreator && SITE_BY_ID[o.homeSiteId]?.body === 'planet').length + (view.self.people && SITE_BY_ID[view.self.homeSiteId]?.body === 'planet' ? 1 : 0);
  const moonSettlements = view.others.filter((o) => o.isCreator && SITE_BY_ID[o.homeSiteId]?.body === 'moon').length + (view.self.people && SITE_BY_ID[view.self.homeSiteId]?.body === 'moon' ? 1 : 0);

  return (
    <div className="g-system">
      <div className="g-system-stars" aria-hidden="true" />
      <div className="g-system-sun" aria-hidden="true">
        <img src={ASSET_MANIFEST.space.star} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
        <span className="g-system-sun-core" />
      </div>
      <div className="g-orbit g-orbit-one" aria-hidden="true" />
      <div className="g-orbit g-orbit-two" aria-hidden="true" />

      <button type="button" className="g-celestial g-celestial-planet" onClick={() => onEnter('planet')} aria-label="Open the region map of Aurelia">
        <span className="g-celestial-sphere" aria-hidden="true">
          <img src={ASSET_MANIFEST.space.planet} alt="" draggable={false} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          <span className="g-celestial-shade" />
        </span>
        <span className="g-celestial-copy">
          <small>Main world · 16 sites</small>
          <strong>Aurelia</strong>
          <em>
            {planetSettlements} settlement{planetSettlements === 1 ? '' : 's'} · {planetOrbs.length} Orb signal{planetOrbs.length === 1 ? '' : 's'}
          </em>
          {view.self.people && SITE_BY_ID[view.self.homeSiteId]?.body === 'planet' && (
            <span className="g-celestial-home">Your people: {siteName(view.self.homeSiteId)}</span>
          )}
        </span>
      </button>

      <button type="button" className="g-celestial g-celestial-moon" onClick={() => onEnter('moon')} aria-label="Open the region map of Selene">
        <span className="g-celestial-sphere" aria-hidden="true">
          <img src={ASSET_MANIFEST.space.moon} alt="" draggable={false} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          <span className="g-celestial-shade" />
        </span>
        <span className="g-celestial-copy">
          <small>Quiet moon · 4 sites</small>
          <strong>Selene</strong>
          <em>
            {moonSettlements} settlement{moonSettlements === 1 ? '' : 's'} · {moonOrbs.length} Orb signal{moonOrbs.length === 1 ? '' : 's'}
          </em>
        </span>
      </button>

      <div className="g-system-caption">
        <span className="g-live-dot" aria-hidden="true" />
        One star, two worlds, twenty sites. Choose a world to open its painted region map.
      </div>
    </div>
  );
}

function RainOverlay({ drops }: { drops: { left: string; delay: string; duration: string; height: number; opacity: number }[] }) {
  return (
    <div className="g-world-rain" aria-hidden="true">
      {drops.map((d, i) => (
        <span
          key={i}
          style={{
            left: d.left,
            animationDelay: d.delay,
            animationDuration: d.duration,
            height: `${d.height}px`,
            opacity: d.opacity,
          }}
        />
      ))}
    </div>
  );
}

export function WorldScreen({
  view,
  reducedMotion,
  mapMode,
  onMapModeChange,
  focusSiteId,
  onFocusSite,
  tour,
  onDismissTour,
  onDispatch,
  onNavigate,
}: WorldScreenProps) {
  const self = view.self;
  const [body, setBody] = useState<'planet' | 'moon'>('planet');
  const [selectedSiteId, setSelectedSiteId] = useState<string | null>(null);
  const [objectiveCollapsed, setObjectiveCollapsed] = useState(false);
  const [dismissedDilemmaId, setDismissedDilemmaId] = useState<string | null>(null);
  const [pendingAbilityId, setPendingAbilityId] = useState<string | null>(null);
  const [rainFx, setRainFx] = useState(false);
  const riverFlowing = Object.values(view.sites).some((s) => s.riverRefilled);
  const previousRiver = useRef(riverFlowing);

  useEffect(() => {
    if (riverFlowing && !previousRiver.current) {
      setRainFx(true);
      const id = window.setTimeout(() => setRainFx(false), 6200);
      previousRiver.current = riverFlowing;
      return () => window.clearTimeout(id);
    }
    previousRiver.current = riverFlowing;
    return undefined;
  }, [riverFlowing]);

  const dismissedRef = useRef(dismissedDilemmaId);
  dismissedRef.current = dismissedDilemmaId;

  const drops = useMemo(
    () =>
      Array.from({ length: 46 }, (_, i) => ({
        left: `${(i * 37 + 11) % 100}%`,
        delay: `${((i * 17) % 90) / 100}s`,
        duration: `${0.62 + ((i * 13) % 38) / 100}s`,
        height: 26 + ((i * 19) % 34),
        opacity: 0.3 + ((i * 7) % 40) / 100,
      })),
    [],
  );

  const activeDilemmaDef = self.activeDilemmaId ? DILEMMA_BY_ID[self.activeDilemmaId] : null;
  const eventVisible = Boolean(activeDilemmaDef && dismissedDilemmaId !== activeDilemmaDef.id);
  const pendingAbility = pendingAbilityId ? ABILITY_BY_ID[pendingAbilityId] : null;
  const panelRef = useRef<HTMLElement | null>(null);
  const panelMode = pendingAbilityId
    ? `power:${pendingAbilityId}`
    : eventVisible
      ? `event:${activeDilemmaDef?.id ?? ''}`
      : selectedSiteId
        ? `site:${selectedSiteId}`
        : objectiveCollapsed
          ? 'collapsed'
          : 'objective';

  useEffect(() => {
    if (eventVisible || pendingAbilityId || selectedSiteId) setObjectiveCollapsed(false);
  }, [eventVisible, pendingAbilityId, selectedSiteId]);

  // A new panel view starts at its top, so its heading and close button are never left scrolled away.
  useEffect(() => {
    if (panelRef.current) panelRef.current.scrollTop = 0;
  }, [panelMode]);

  const targetSiteId = useMemo(() => findObjectiveTarget(view), [view]);
  const anyFound = view.orbs.some((o) => o.status === 'hidden' && o.siteFound);
  const objectiveSiteId = useMemo(() => {
    if (!self.isCreator && targetSiteId) return targetSiteId;
    return null;
  }, [self.isCreator, targetSiteId]);

  const showOnMap = (siteId: string) => {
    const site = SITE_BY_ID[siteId];
    if (!site) return;
    setPendingAbilityId(null);
    onMapModeChange('region');
    setBody(site.body);
    setSelectedSiteId(siteId);
    onFocusSite(siteId);
  };

  const siteIdToShow = selectedSiteId;

  const objective: Objective = useMemo(() => {
    if (view.seasonEnded) {
      return {
        eyebrow: 'The six weeks are over',
        title: 'The season is complete',
        body: 'Titles have been awarded and the chronicle is sealed. Open the results to see who shaped the age.',
        cta: 'See season results',
        onClick: () => onNavigate('results'),
      };
    }
    if (view.activeContest?.active) {
      return {
        eyebrow: 'Orb Hour is live',
        title: 'Claim the Orb',
        body: 'Three ten-minute rounds decide who bonds with the Orb. Place your secret bid before the round closes.',
        cta: 'Enter the contest',
        onClick: () => onNavigate('contest'),
      };
    }
    if (self.isCreator) {
      const p = self.people;
      if (activeDilemmaDef && dismissedDilemmaId === activeDilemmaDef.id) {
        return {
          eyebrow: 'A voice is waiting',
          title: 'A dilemma awaits your answer',
          body: `${activeDilemmaDef.speaker} has come to you with “${activeDilemmaDef.title}”. Nothing changes until you choose.`,
          cta: 'Return to the dilemma',
          onClick: () => setDismissedDilemmaId(null),
        };
      }
      if (!p) {
        return {
          eyebrow: 'Creator',
          title: 'Your people are gathering',
          body: 'Your first people will settle at your home site at the start of the next day.',
          cta: 'Open your people',
          onClick: () => onNavigate('people'),
        };
      }
      if (p.trust < GAME_CONFIG.trustHostileBelow) {
        return {
          eyebrow: 'Trust is Hostile',
          title: 'Win your people back',
          body: `Trust is ${Math.round(p.trust)} (below ${GAME_CONFIG.trustHostileBelow}). Hostile people accept only half of a kind miracle, and warn you why. Keep Food above 40, answer their dilemmas and use Calm a flood, Bring rain or Warn a people to rebuild trust.`,
          cta: 'Open your people',
          onClick: () => onNavigate('people'),
          secondary: { label: 'Open region map', onClick: () => onMapModeChange('region') },
        };
      }
      return {
        eyebrow: 'Creator of a living people',
        title: `Guide ${p.name}`,
        body: `${p.population} people · ${p.mood} · ${p.ageDirection} for this Age. ${p.lastReactionReason}`,
        cta: 'Open your people',
        onClick: () => onNavigate('people'),
        secondary: { label: 'View the region map', onClick: () => onMapModeChange('region') },
      };
    }

    if (targetSiteId) {
      const site = SITE_BY_ID[targetSiteId];
      const canAfford = self.aether >= GAME_CONFIG.aetherExploreCost;
      const explored = (view.sites[targetSiteId]?.exploredBy.length ?? 0) > 0;
      return {
        eyebrow: view.self.progressionStage === 'orb_contest' ? 'Orb Hour hunting' : 'Find your first Orb',
        title: explored ? `The clue leads to ${siteName(targetSiteId)}` : `Follow the clue to ${siteName(targetSiteId)}`,
        body: riddleFor(targetSiteId),
        cta: explored ? 'Show on map' : `Explore ${siteName(targetSiteId)} · ${GAME_CONFIG.aetherExploreCost} Aether`,
        onClick: () => {
          if (explored) showOnMap(targetSiteId);
          else {
            atlasSound.playWaterRipple();
            onDispatch({ type: 'EXPLORE_SITE', godId: view.viewerGodId, siteId: targetSiteId });
          }
        },
        disabled: !explored && !canAfford,
        hint: !explored && !canAfford ? `Exploring costs ${GAME_CONFIG.aetherExploreCost} Aether. You have ${self.aether}; deeds and days refill Aether.` : `Clue site: ${site?.wildLife ?? 'wild land'}.`,
        secondary: { label: 'Show on map', onClick: () => showOnMap(targetSiteId) },
      };
    }

    if (anyFound) {
      return {
        eyebrow: 'An Orb is uncovered',
        title: 'Rest until Orb Hour',
        body: 'The Orb Hour contest decides who bonds with the found Orb. Resting moves the clock to Orb Hour and never counts as time away, so your people and your Aether stay safe.',
        cta: 'Rest until Orb Hour',
        onClick: () => onDispatch({ type: 'REST_UNTIL_ORB_HOUR' }),
        hint: `Orb Hour ${view.inOrbHour ? 'is open' : `in ${clockLabel(view.minutesUntilOrbHour)}`}.`,
        secondary: { label: 'Open region map', onClick: () => onMapModeChange('region') },
      };
    }

    return {
      eyebrow: 'Godling',
      title: 'Explore wild sites for clues',
      body: 'Every hidden Orb has a clue naming one exact site. Explore sites for 10 Aether; deed Aether refills each day. Then wait for Orb Hour or rest until it opens.',
      cta: 'Explore the region map',
      onClick: () => {
        onMapModeChange('region');
        setBody('planet');
      },
      hint: `You have ${self.aether} Aether · site visits cost ${GAME_CONFIG.aetherExploreCost}.`,
    };
  }, [view, self, activeDilemmaDef, dismissedDilemmaId, targetSiteId, anyFound, onNavigate, onMapModeChange]);

  const handleChooseAbility = (abilityId: string) => {
    const ability = ABILITY_BY_ID[abilityId];
    if (!ability) return;
    atlasSound.playClick();
    setPendingAbilityId(abilityId);
    setSelectedSiteId(null);
    if (abilityId !== 'f_burn_barrier') {
      onMapModeChange('region');
      onFocusSite(null);
    }
  };

  const chooseAbilityRef = useRef(handleChooseAbility);
  chooseAbilityRef.current = handleChooseAbility;
  useEffect(() => {
    const onPower = (event: Event) => {
      const abilityId = (event as CustomEvent<string>).detail;
      if (abilityId) chooseAbilityRef.current(abilityId);
    };
    window.addEventListener('gotlu-power-choose', onPower);
    return () => window.removeEventListener('gotlu-power-choose', onPower);
  }, []);

  const handleSiteClick = (siteId: string) => {
    if (pendingAbilityId && pendingAbilityId !== 'f_burn_barrier') {
      useAbilityOnSite(pendingAbilityId, siteId);
      return;
    }
    atlasSound.playClick();
    onFocusSite(null);
    setSelectedSiteId(siteId);
  };

  const useAbilityOnSite = (abilityId: string, siteId: string) => {
    const ability = ABILITY_BY_ID[abilityId];
    if (!ability) return;
    void ability;
    atlasSound.playPower(ability.domain === 'water' ? (abilityId === 'w_rain' ? 'rain' : 'water') : ability.domain === 'fire' ? 'fire' : 'wisdom');
    onDispatch({ type: 'USE_ABILITY', godId: view.viewerGodId, abilityId, targetSiteId: siteId });
    setPendingAbilityId(null);
  };

  const handleDilemmaChoice = (dilemma: DilemmaDef, choiceId: string) => {
    const choice = dilemma.choices.find((c) => c.id === choiceId);
    const isDryRiverRain = dilemma.id === 'dc_dry_river' && choiceId === 'a';
    if (isDryRiverRain) {
      atlasSound.playPower('rain');
      onDispatch({ type: 'USE_ABILITY', godId: view.viewerGodId, abilityId: 'w_rain', targetSiteId: 'drying_riverbed' });
      return;
    }
    atlasSound.playChime();
    void choice;
    onDispatch({ type: 'RESOLVE_DILEMMA', godId: view.viewerGodId, dilemmaId: dilemma.id, choiceId });
  };

  const site = siteIdToShow ? SITE_BY_ID[siteIdToShow] : null;
  const siteState = siteIdToShow ? view.sites[siteIdToShow] : undefined;
  const siteExplored = (siteState?.exploredBy.length ?? 0) > 0;
  const siteClue = siteIdToShow ? view.orbs.some((o) => o.status === 'hidden' && o.clueRevealed && o.clueSiteIds.includes(siteIdToShow)) : false;
  const rivalWards = view.others.filter((o) => o.wards.length > 0);
  const wRain = ABILITY_BY_ID.w_rain;
  const wRainCooldown = (self.abilityCooldowns.w_rain ?? 0) > view.day;
  const wRainLocked = self.lockedAbilityId === 'w_rain' && view.day < self.lockedAbilityUntilDay;
  const canCallRainNow = self.domain === 'water' && self.aether >= wRain.cost && !wRainCooldown && !wRainLocked;

  return (
    <div className={`g-screen g-world ${reducedMotion ? 'reduced' : ''}`}>
      <div className="g-world-stage">
        {mapMode === 'system' ? (
          <SolarSystem
            view={view}
            onEnter={(nextBody) => {
              setBody(nextBody);
              onMapModeChange('region');
              setPendingAbilityId(null);
            }}
          />
        ) : (
          <>
            <RegionMap
              view={view}
              body={body}
              selectedSiteId={siteIdToShow}
              focusSiteId={focusSiteId}
              objectiveSiteId={objectiveSiteId}
              targeting={Boolean(pendingAbility && pendingAbility.id !== 'f_burn_barrier')}
              reducedMotion={reducedMotion}
              onSiteClick={handleSiteClick}
            />
            {rainFx && !reducedMotion && <RainOverlay drops={drops} />}
            {riverFlowing && !reducedMotion && <div className="g-world-river-shine" aria-hidden="true" />}
          </>
        )}

        <div className="g-map-tools" role="group" aria-label="Map views">
          <div className="g-seg">
            <button
              type="button"
              className={mapMode === 'system' ? 'active' : ''}
              onClick={() => {
                onMapModeChange('system');
                setPendingAbilityId(null);
                onFocusSite(null);
              }}
            >
              Solar System
            </button>
            <button
              type="button"
              className={mapMode === 'region' ? 'active' : ''}
              onClick={() => {
                onMapModeChange('region');
                onFocusSite(null);
              }}
            >
              Region Map
            </button>
          </div>
          {mapMode === 'region' && (
            <div className="g-seg g-body-seg">
              <button
                type="button"
                className={body === 'planet' ? 'active' : ''}
                onClick={() => {
                  setBody('planet');
                  onFocusSite(null);
                  setSelectedSiteId(null);
                }}
              >
                Aurelia
              </button>
              <button
                type="button"
                className={body === 'moon' ? 'active' : ''}
                onClick={() => {
                  setBody('moon');
                  onFocusSite(null);
                  setSelectedSiteId(null);
                }}
              >
                Selene
              </button>
            </div>
          )}
        </div>

        {pendingAbility && pendingAbility.id !== 'f_burn_barrier' && (
          <div className="g-target-banner" role="status">
            <span className="g-target-icon"><PowerIcon abilityId={pendingAbility.id} /></span>
            <span>
              <strong>Choose a site for {pendingAbility.name}</strong>
              <small>Tap any marker · −{pendingAbility.cost} Aether</small>
            </span>
          </div>
        )}

        {mapMode === 'region' && !pendingAbility && (
          <div className="g-map-hint" aria-hidden="true">
            Drag to pan · pinch or scroll to zoom · tap a site
          </div>
        )}
      </div>

      <aside
        ref={panelRef}
        className={`g-panel g-world-panel ${eventVisible || pendingAbility ? 'tall' : ''} ${
          objectiveCollapsed && !eventVisible && !pendingAbility && !site ? 'g-panel-hidden' : ''
        }`}
        aria-label="Current task"
      >
        {/* 1. Power targeting replaces the panel while choosing a target */}
        {pendingAbility && (
          <div className="g-panel-body">
            <div className="g-panel-head">
              <div>
                <span className="g-eyebrow">Power targeting</span>
                <h2>{pendingAbility.name}</h2>
              </div>
              <button type="button" className="g-close" onClick={() => setPendingAbilityId(null)} aria-label="Cancel power">×</button>
            </div>
            <p className="g-lead">{pendingAbility.previewText}</p>
            <div className="g-effect-list">
              <span className="g-chip gain">{pendingAbility.effectText}</span>
              <span className="g-chip cost">Side effect: {pendingAbility.sideEffectText}</span>
              <span className="g-chip cost">−{pendingAbility.cost} Aether</span>
            </div>
            {pendingAbility.id === 'f_burn_barrier' ? (
              <div className="g-target-list">
                <p className="g-small-label">Rivals with an active ward</p>
                {rivalWards.length === 0 && (
                  <p className="g-note">No rival has an active ward. Wards appear when a rival uses Calm a flood or Warn a people, and last 3 days.</p>
                )}
                {rivalWards.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className="g-btn primary"
                    onClick={() => {
                      atlasSound.playPower('fire');
                      onDispatch({ type: 'USE_ABILITY', godId: view.viewerGodId, abilityId: 'f_burn_barrier', targetGodId: r.id });
                      setPendingAbilityId(null);
                    }}
                  >
                    Burn {r.name}’s ward · −{pendingAbility.cost} Aether
                  </button>
                ))}
                {rivalWards.length > 0 && <p className="g-note">Side effect: frightened witnesses lower your people’s Trust by 4 (Godlings earn +2 deed Aether instead).</p>}
              </div>
            ) : (
              <>
                <p className="g-note">Tap a highlighted site on the map. Any site works, and the outcome message will state the exact change.</p>
                <button type="button" className="g-btn ghost" onClick={() => useAbilityOnSite(pendingAbility.id, self.homeSiteId)}>
                  Use at home: {siteName(self.homeSiteId)}
                </button>
              </>
            )}
          </div>
        )}

        {/* 2. One dilemma card at a time */}
        {!pendingAbility && activeDilemmaDef && eventVisible && (
          <div className="g-panel-body g-event-card">
            <div className="g-event-head">
              <div className="g-event-portrait">
                <img
                  src={
                    self.isCreator
                      ? ASSET_MANIFEST.scholar[(activeDilemmaDef.speakerMood ?? self.people?.mood ?? 'wary') as keyof typeof ASSET_MANIFEST.scholar]
                      : ASSET_MANIFEST.portraits[(activeDilemmaDef.speakerMood ?? 'wary') as keyof typeof ASSET_MANIFEST.portraits]
                  }
                  alt={`${activeDilemmaDef.speaker}, ${activeDilemmaDef.speakerMood ?? self.people?.mood ?? 'wary'}`}
                />
              </div>
              <div className="g-event-title">
                <span className="g-eyebrow">{activeDilemmaDef.speaker} · dilemma</span>
                <h2>{activeDilemmaDef.title}</h2>
              </div>
              <button
                type="button"
                className="g-close"
                onClick={() => setDismissedDilemmaId(activeDilemmaDef.id)}
                aria-label="Close dilemma for now"
              >
                ×
              </button>
            </div>

            {tour?.kind === 'dilemma' && <TourStrip tour={tour} onDismiss={onDismissTour} />}

            <blockquote className="g-quote">{activeDilemmaDef.prompt}</blockquote>

            <div className="g-choices">
              {activeDilemmaDef.choices.map((choice, idx) => {
                const isDryRain = activeDilemmaDef.id === 'dc_dry_river' && choice.id === 'a';
                const disabled = isDryRain && !canCallRainNow;
                const disabledReason = isDryRain && !canCallRainNow
                  ? self.domain !== 'water'
                    ? `Only a Water god can call the rain. Your domain is ${self.domain}; dig wells instead.`
                    : wRainCooldown
                      ? 'Bring rain is resting until the next day.'
                      : wRainLocked
                        ? `Bring rain is locked until Day ${self.lockedAbilityUntilDay}.`
                        : `Bring rain costs ${wRain.cost} Aether. You have ${self.aether}.`
                  : '';
                const costText = isDryRain ? '−20 Aether' : choice.costSummary;
                const gainText = isDryRain ? '+14 Food · +6 Trust' : choice.gainSummary;
                return (
                  <div key={choice.id} className="g-choice-wrap">
                    <button
                      type="button"
                      className={`g-choice ${idx === 0 && !disabled ? 'primary' : 'secondary'}`}
                      disabled={disabled}
                      onClick={() => handleDilemmaChoice(activeDilemmaDef, choice.id)}
                    >
                      <span className="g-choice-main">
                        <strong>{isDryRain ? 'Call the rain' : choice.label}</strong>
                        <span className="g-choice-effects">
                          {costText && <span className="g-chip cost">{costText}</span>}
                          {gainText && <span className="g-chip gain">{gainText}</span>}
                        </span>
                      </span>
                      <ArrowRight />
                    </button>
                    {disabledReason && <p className="g-choice-why">{disabledReason}</p>}
                  </div>
                );
              })}
            </div>
            <p className="g-note">Every choice is saved at once. The outcome states what changed, by how much and why.</p>
          </div>
        )}

        {/* 3. Site detail (single panel) */}
        {!pendingAbility && !eventVisible && site && siteIdToShow && (
          <div className="g-panel-body g-site-panel">
            <div
              className="g-site-scene"
              style={{
                backgroundImage: `url(${site.body === 'moon' ? ASSET_MANIFEST.celestial.moonMap : ASSET_MANIFEST.celestial.regionMap})`,
                backgroundPosition: `${Math.min(88, Math.max(12, ((site.x - 100) / 780) * 100))}% ${Math.min(88, Math.max(12, ((site.y - 80) / 460) * 100))}%`,
              }}
              aria-hidden="true"
            >
              <div className="g-site-scene-shade" />
              <span className="g-site-scene-tag">{HABITAT_INFO[site.biome]?.name ?? site.biome} · {site.body === 'moon' ? 'Selene' : 'Aurelia'}</span>
            </div>
            <div className="g-panel-head">
              <div>
                <span className="g-eyebrow">Site · {site.icon}</span>
                <h2>{site.name}</h2>
              </div>
              <button
                type="button"
                className="g-close"
                onClick={() => {
                  setSelectedSiteId(null);
                  onFocusSite(null);
                }}
                aria-label="Close site details"
              >
                ×
              </button>
            </div>

                {tour?.kind === 'explore' && tour.targetSiteId === site.id && <TourStrip tour={tour} onDismiss={onDismissTour} />}

            <p className="g-lead">{site.description}</p>
            <dl className="g-facts">
              <div><dt>Wild life</dt><dd>{site.wildLife}</dd></div>
              <div><dt>Status</dt><dd>{siteExplored ? `Explored by ${siteState?.exploredBy.length ?? 1} god(s) · last on Day ${siteState?.lastVisitedDay ?? '—'}` : 'Unexplored'}</dd></div>
              {site.isRiverSite && <div><dt>River</dt><dd>{riverFlowing ? 'Flowing and full' : 'Dry, waiting for rain'}</dd></div>}
              {site.isHutVillage && <div><dt>Huts</dt><dd>{siteState?.emptyHutIndex === null ? 'All four huts are lived in' : 'One hut stands empty'}</dd></div>}
            </dl>
            {siteClue && (
              <div className="g-clue-box">
                <span className="g-eyebrow">Clue to a hidden Orb</span>
                <p>“{getClueRiddle(site.id)}”</p>
                <small>Explore this exact site to uncover the Orb.</small>
              </div>
            )}
            <div className="g-effect-list">
              <span className="g-chip cost">−{GAME_CONFIG.aetherExploreCost} Aether</span>
              <span className="g-chip gain">Maps the site for you</span>
              <span className="g-chip gain">Uncovers an Orb if one rests here</span>
            </div>
            <button
              type="button"
              className="g-btn primary"
              disabled={siteExplored || self.aether < GAME_CONFIG.aetherExploreCost}
              onClick={() => {
                atlasSound.playWaterRipple();
                onDispatch({ type: 'EXPLORE_SITE', godId: view.viewerGodId, siteId: site.id });
                // On the guided hunt, step straight from the discovery to the next objective.
                if (tour?.kind === 'explore' && tour.targetSiteId === site.id) {
                  setSelectedSiteId(null);
                  onFocusSite(null);
                }
              }}
            >
              {siteExplored ? 'Already explored' : `Explore for ${GAME_CONFIG.aetherExploreCost} Aether`}
            </button>
            {!siteExplored && self.aether < GAME_CONFIG.aetherExploreCost && (
              <p className="g-note">You need {GAME_CONFIG.aetherExploreCost} Aether to explore. You have {self.aether}; deeds and each new day add Aether.</p>
            )}
          </div>
        )}

        {/* 4. Default: the one current objective */}
        {!pendingAbility && !eventVisible && !site && !objectiveCollapsed && (
          <div className="g-panel-body g-objective">
            <button
              type="button"
              className="g-close g-objective-close"
              aria-label="Minimize objective to see the map"
              onClick={() => setObjectiveCollapsed(true)}
            >
              ×
            </button>
            {tour && (tour.kind === 'explore' || tour.kind === 'wait' || tour.kind === 'lost') && (
              <TourStrip
                tour={tour}
                onDismiss={onDismissTour}
                onShow={tour.targetSiteId ? () => showOnMap(tour.targetSiteId!) : tour.kind === 'wait' ? undefined : undefined}
              />
            )}
            <span className="g-eyebrow">{objective.eyebrow}</span>
            <h2>{objective.title}</h2>
            <p className="g-lead">{objective.body}</p>
            {objective.hint && <p className="g-note">{objective.hint}</p>}
            <button type="button" className="g-btn primary" onClick={objective.onClick} disabled={objective.disabled}>
              {objective.cta} <ArrowRight />
            </button>
            {objective.secondary && !(tour?.kind === 'explore' && tour.targetSiteId === targetSiteId) && (
              <button type="button" className="g-btn ghost" onClick={objective.secondary.onClick}>
                {objective.secondary.label}
              </button>
            )}
            <div className="g-orb-strip" aria-label="Orb holders">
              {view.orbs.map((orb) => {
                const holder = orb.holderGodId ? view.others.find((o) => o.id === orb.holderGodId)?.name ?? self.name : null;
                return (
                  <span key={orb.id} className={`g-orb-chip ${orb.holderGodId === self.id ? 'mine' : ''}`}>
                    <OrbMark size={20} />
                    <span>
                      <strong>{orb.name}</strong>
                      <small>{holder ? `held by ${holder}` : orb.siteFound ? 'found · awaiting Orb Hour' : orb.clueRevealed ? 'clue revealed' : 'hidden'}</small>
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </aside>

      {!pendingAbility && !eventVisible && !site && objectiveCollapsed && (
        <button type="button" className="g-objective-fab" onClick={() => setObjectiveCollapsed(false)}>
          <span aria-hidden="true">✦</span> Objective
        </button>
      )}
    </div>
  );
}

function TourStrip({ tour, onDismiss, onShow }: { tour: TourStep; onDismiss: () => void; onShow?: () => void }) {
  return (
    <div className={`g-tour ${tour.kind === 'lost' ? 'lost' : ''}`} role="note">
      <div className="g-tour-head">
        <span className="g-tour-mark" aria-hidden="true">✦</span>
        <strong>{tour.title}</strong>
        <button type="button" className="g-tour-skip" onClick={onDismiss}>
          Skip guide
        </button>
      </div>
      <p>{tour.text}</p>
      {onShow && (
        <button type="button" className="g-btn ghost small" onClick={onShow}>
          Show me on the map
        </button>
      )}
    </div>
  );
}
