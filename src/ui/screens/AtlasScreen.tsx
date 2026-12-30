import { useEffect, useState } from 'react';
import { ABILITIES, CELESTIAL_BODIES, SITE_BY_ID } from '../../rules/content';
import type { GameCommand, PlayerView } from '../../rules/types';
import { AtlasMap } from '../components/AtlasMap';
import type { ScreenId } from '../components/BottomNav';
import { SolarSystemMap } from '../components/SolarSystemMap';
import { atlasSound } from '../sound';

interface AtlasScreenProps {
  view: PlayerView;
  selectedSiteId: string | null;
  onSelectSite: (siteId: string) => void;
  onNavigate: (screen: ScreenId) => void;
  onDispatch: (cmd: GameCommand) => void;
}

function getOrbBodyId(orb: PlayerView['orbs'][number]): string | null {
  const locationId = orb.siteId ?? (orb.clueRevealed ? orb.clueSiteIds[0] : null);
  if (!locationId) return null;
  const site = SITE_BY_ID[locationId];
  if (!site) return null;
  return site.body === 'moon' ? 'selene' : 'aurelia';
}

export function AtlasScreen({
  view,
  selectedSiteId,
  onSelectSite,
  onNavigate,
  onDispatch,
}: AtlasScreenProps) {
  const isCreator = view.self.isCreator;
  const stage = view.self.progressionStage ?? (isCreator ? 'early_civilization' : 'godling_explore');

  // Core loop: Godling exploration -> found Orb -> Orb Hour contest -> Creator -> species design.
  const [mapMode, setMapMode] = useState<'system' | 'region'>(
    stage === 'early_civilization' ? 'region' : 'system',
  );
  const [selectedBodyId, setSelectedBodyId] = useState<string>('aurelia');
  const [targetingAbilityId, setTargetingAbilityId] = useState<string | null>(null);
  const [rainActive, setRainActive] = useState(false);

  const selectedBody = CELESTIAL_BODIES.find((b) => b.id === selectedBodyId) ?? CELESTIAL_BODIES[1];
  const bodyOrbs = view.orbs.filter((orb) => getOrbBodyId(orb) === selectedBodyId);

  const domainAbilities = ABILITIES.filter((a) => a.domain === view.self.domain);
  const selectedAbility = ABILITIES.find((a) => a.id === targetingAbilityId);
  const needsSpeciesDesign = isCreator && stage === 'species_design';

  useEffect(() => {
    if (!rainActive) return;
    const t = window.setTimeout(() => setRainActive(false), 5200);
    return () => window.clearTimeout(t);
  }, [rainActive]);

  const beginDomainAction = (abilityId: string) => {
    setTargetingAbilityId(abilityId);
    setMapMode('region');
  };

  const handleMapSiteClick = (siteId: string) => {
    if (targetingAbilityId) {
      const ability = ABILITIES.find((item) => item.id === targetingAbilityId);
      onDispatch({
        type: 'USE_ABILITY',
        godId: view.viewerGodId,
        abilityId: targetingAbilityId,
        targetSiteId: siteId,
      });
      setTargetingAbilityId(null);
      if (ability?.id === 'w_rain') {
        setRainActive(true);
        atlasSound.playRainBurst(5.0);
      } else {
        atlasSound.playDrumCue();
      }
      return;
    }
    onSelectSite(siteId);
    atlasSound.playWaterRipple();
    onNavigate('site');
  };

  return (
    <div className="celestial-atlas-screen">
      {/* 5-Step Progression Strip styled in Celestial Realms */}
      <div
        className="progression-strip"
        role="navigation"
        aria-label="Game progression stages"
        style={{
          background: 'rgba(27, 25, 48, 0.94)',
          borderBottom: '1px solid rgba(217, 178, 106, 0.3)',
          zIndex: 12,
        }}
      >
        <span className="prog-step done">1. Godling</span>
        <span className={`prog-step ${stage === 'godling_explore' ? 'active' : 'done'}`}>2. Hunt Orbs</span>
        <span
          className={`prog-step ${
            stage === 'orb_contest'
              ? 'active'
              : stage === 'species_design' || stage === 'early_civilization'
                ? 'done'
                : ''
          }`}
        >
          3. Contest
        </span>
        <span
          className={`prog-step ${
            stage === 'species_design' ? 'active' : stage === 'early_civilization' ? 'done' : ''
          }`}
        >
          4. Species
        </span>
        <span className={`prog-step ${stage === 'early_civilization' ? 'active' : ''}`}>5. Early Civ</span>
      </div>

      {/* Mode Switcher: Solar System <-> Region Map */}
      <div className="celestial-mode-pills" style={{ top: '46px' }}>
        <button
          type="button"
          className={mapMode === 'system' ? 'active' : ''}
          onClick={() => setMapMode('system')}
        >
          System
        </button>
        <button
          type="button"
          className={mapMode === 'region' ? 'active' : ''}
          onClick={() => setMapMode('region')}
        >
          Region
        </button>
      </div>

      {/* Full-screen Map Stage */}
      <div className="celestial-map-stage">
        {mapMode === 'system' ? (
          <SolarSystemMap
            view={view}
            selectedBodyId={selectedBodyId}
            onSelectBody={(id) => {
              setSelectedBodyId(id);
              atlasSound.playWaterRipple();
            }}
          />
        ) : (
          <AtlasMap
            view={view}
            selectedSiteId={selectedSiteId}
            targetingMode={Boolean(targetingAbilityId)}
            targetingLabel={
              targetingAbilityId ? `Choose a site for ${selectedAbility?.name ?? 'your domain ability'}` : undefined
            }
            rainActive={rainActive}
            onSelectSite={handleMapSiteClick}
            onTargetSite={handleMapSiteClick}
          />
        )}
      </div>

      {/* Stage-Appropriate Celestial Panel (Bottom Sheet on Mobile, Corner Card on Desktop) */}
      {needsSpeciesDesign ? (
        <section className="celestial-panel celestial-bottom-sheet" aria-live="polite">
          <span className="corner-ornament tl" aria-hidden="true" />
          <span className="corner-ornament tr" aria-hidden="true" />
          <span className="corner-ornament bl" aria-hidden="true" />
          <span className="corner-ornament br" aria-hidden="true" />
          <div className="spread">
            <strong className="dilemma-speaker">Orb Secured — Become a Creator</strong>
            <span className="badge moss">Creator</span>
          </div>
          <p className="dilemma-speech" style={{ margin: '4px 0' }}>
            You claimed an empty Creator Orb! Choose a habitat, body plan and three traits to found your civilization.
          </p>
          <button type="button" className="celestial-cta" onClick={() => onNavigate('species')}>
            <span>Design Your Species →</span>
            <small>Choose habitat, body plan & 3 traits</small>
          </button>
        </section>
      ) : mapMode === 'system' ? (
        <section className="celestial-panel celestial-bottom-sheet" aria-live="polite">
          <span className="corner-ornament tl" aria-hidden="true" />
          <span className="corner-ornament tr" aria-hidden="true" />
          <span className="corner-ornament bl" aria-hidden="true" />
          <span className="corner-ornament br" aria-hidden="true" />
          <div className="spread">
            <div>
              <strong className="dilemma-speaker">{selectedBody.name}</strong>
              <span className="dilemma-role" style={{ marginLeft: '8px', textTransform: 'capitalize' }}>
                {selectedBody.kind}
              </span>
            </div>
            {bodyOrbs.length > 0 && (
              <span className="badge ochre">{bodyOrbs.length} Orb signal{bodyOrbs.length === 1 ? '' : 's'}</span>
            )}
          </div>
          <p className="dilemma-speech" style={{ margin: '2px 0' }}>
            {selectedBody.description}
          </p>

          {bodyOrbs.length > 0 && (
            <div className="stack" style={{ gap: '6px' }}>
              {bodyOrbs.map((orb) => (
                <div className="card-subtle stack" key={orb.id} style={{ gap: '5px', padding: '8px 10px' }}>
                  <div className="spread">
                    <strong>{orb.name}</strong>
                    <span className={`badge ${orb.status === 'contested' ? 'clay' : orb.status === 'bonded' ? 'moss' : 'ochre'}`}>
                      {orb.status === 'hidden' && orb.siteId !== null ? (orb.siteFound ? 'found' : 'sensed') : orb.status}
                    </span>
                  </div>
                  <span className="muted" style={{ fontSize: '0.74rem' }}>
                    {orb.status === 'bonded'
                      ? `Held by ${view.others.find((other) => other.id === orb.holderGodId)?.name ?? (orb.holderGodId === view.viewerGodId ? view.self.name : 'a Creator')}.`
                      : orb.status === 'contested' && orb.siteId !== null
                        ? `Found at ${SITE_BY_ID[orb.siteId]?.name ?? orb.siteId}; the Orb Hour contest is open.`
                        : orb.siteFound && orb.siteId !== null
                          ? `Found at ${SITE_BY_ID[orb.siteId]?.name ?? orb.siteId}; awaiting the next Orb Hour.`
                          : orb.siteId !== null
                            ? `Your ${view.self.domain} domain senses an Orb near ${SITE_BY_ID[orb.siteId]?.name ?? orb.siteId}.`
                          : orb.clueRevealed && orb.clueSiteIds.length > 0
                            ? `Star-chart clue: investigate ${orb.clueSiteIds.map((id) => SITE_BY_ID[id]?.name ?? id).join(', ')}. The exact resting place remains hidden.`
                            : 'No public clue has surfaced yet.'}
                  </span>
                  {orb.status === 'contested' && (
                    <button type="button" className="celestial-cta" onClick={() => onNavigate('contest')}>
                      <span>Enter Orb Contest →</span>
                      <small>Place a secret Aether bid</small>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {!isCreator && (
            <button type="button" className="celestial-secondary-btn" onClick={() => setMapMode('region')}>
              <span>Act on the Wild World →</span>
              <small>Use a domain ability or explore a site</small>
            </button>
          )}


          {selectedBody.id === 'aurelia' && isCreator && (
            <button type="button" className="celestial-secondary-btn" onClick={() => setMapMode('region')}>
              <span>Descend to Aurelia Surface →</span>
              <small>Inspect painted region map</small>
            </button>
          )}
        </section>
      ) : (
        <section className="celestial-panel celestial-bottom-sheet" aria-live="polite">
          <span className="corner-ornament tl" aria-hidden="true" />
          <span className="corner-ornament tr" aria-hidden="true" />
          <span className="corner-ornament bl" aria-hidden="true" />
          <span className="corner-ornament br" aria-hidden="true" />
          <div className="spread">
            <strong className="dilemma-speaker">The Wild World</strong>
            <span className="badge ochre">{view.self.domain}</span>
          </div>
          {targetingAbilityId ? (
            <>
              <p className="dilemma-speech" style={{ margin: '4px 0' }}>
                Choose a place on the map to use {selectedAbility?.name ?? 'your ability'}. This costs {selectedAbility?.cost ?? 20} Aether.
              </p>
              <button type="button" className="celestial-secondary-btn" onClick={() => setTargetingAbilityId(null)}>
                Cancel ability
              </button>
            </>
          ) : (
            <>
              <p className="dilemma-speech" style={{ margin: '4px 0' }}>
                {isCreator
                  ? 'Your people continue to live and govern themselves. Respond to their needs, guide their Age direction, and use your domain to shape the world.'
                  : 'You are a Godling. There are no civilizations to rule yet. Explore the living world, discover Orb clues, and use your domain to shape the wild.'}
              </p>
              <div className="stack" style={{ gap: '6px' }}>
                <strong style={{ color: '#D9B26A', fontSize: '0.78rem' }}>Your domain abilities — 20 Aether each</strong>
                {domainAbilities.map((ability) => (
                  <button
                    key={ability.id}
                    type="button"
                    className="celestial-secondary-btn"
                    disabled={
                      view.self.aether < ability.cost ||
                      (view.self.abilityCooldowns[ability.id] ?? 0) > view.day ||
                      (view.self.lockedAbilityId === ability.id && view.day < view.self.lockedAbilityUntilDay)
                    }
                    onClick={() => beginDomainAction(ability.id)}
                  >
                    <span>{ability.name}</span>
                    <small>{ability.previewText} • −{ability.cost} Aether</small>
                  </button>
                ))}
              </div>
              <button type="button" className="celestial-cta" onClick={() => onNavigate('atlas')}>
                Return to Star System
              </button>
            </>
          )}
        </section>
      )}
    </div>
  );
}
