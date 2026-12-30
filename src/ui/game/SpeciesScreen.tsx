import { useEffect, useMemo, useState } from 'react';
import { GAME_CONFIG } from '../../rules/config';
import { SPECIES_TRAITS, TRAIT_BY_ID } from '../../rules/content';
import type { BodyPlan, GameCommand, Habitat, PlayerView } from '../../rules/types';
import { atlasSound } from '../sound';
import { CreaturePreview } from './CreaturePreview';
import { ArrowRight, NavGlyph } from './glyphs';
import { BODY_PLAN_INFO, HABITAT_INFO } from './layout';
import type { TourStep } from './tour';

interface SpeciesScreenProps {
  view: PlayerView;
  tour: TourStep | null;
  onDismissTour: () => void;
  onDispatch: (cmd: GameCommand) => void;
  onNavigate: (screen: 'world' | 'people') => void;
}

const HABITATS: Habitat[] = ['wetland', 'coast', 'highland', 'desert', 'water', 'cold', 'hot', 'dark'];
const BODY_PLANS: BodyPlan[] = ['amphibious', 'biped', 'winged', 'burrower', 'crustacean'];
const NAME_PREFIX: Record<Habitat, string> = {
  wetland: 'Mire',
  coast: 'Tide',
  highland: 'Sky',
  desert: 'Dune',
  water: 'Deep',
  cold: 'Frost',
  hot: 'Ember',
  dark: 'Gloom',
};
const NAME_NOUN: Record<BodyPlan, string> = {
  amphibious: 'Reedkin',
  biped: 'Highwalkers',
  winged: 'Windfolk',
  burrower: 'Stonekin',
  crustacean: 'Shellborn',
};
const TAG_SUFFIX: Record<string, string> = {
  food: 'Foragers',
  knowledge: 'Keepers',
  cooperation: 'Chorus',
  defense: 'Wardens',
  exploration: 'Wanderers',
};
const TAG_LABEL: Record<string, string> = {
  food: 'Food',
  knowledge: 'Knowledge',
  cooperation: 'Cooperation',
  defense: 'Defense',
  exploration: 'Exploration',
};

function defaultSpeciesName(habitat: Habitat, bodyPlan: BodyPlan, traitIds: string[], taken: Set<string>): string {
  const last = traitIds.length > 0 ? TRAIT_BY_ID[traitIds[traitIds.length - 1]] : null;
  const suffix = TAG_SUFFIX[last?.effectTag ?? 'knowledge'] ?? 'Keepers';
  const base = `${NAME_PREFIX[habitat]} ${NAME_NOUN[bodyPlan]} ${suffix}`;
  if (!taken.has(base)) return base;
  for (const numeral of ['II', 'III', 'IV', 'V', 'VI']) {
    const candidate = `${base} ${numeral}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base} ${taken.size + 1}`;
}

export function SpeciesScreen({ view, tour, onDismissTour, onDispatch, onNavigate }: SpeciesScreenProps) {
  const self = view.self;
  const sp = self.species;
  const orbSpark = view.selfOrbSpark ?? 0;
  const isFounding = self.progressionStage === 'species_design';
  const existing = Boolean(sp && !isFounding);

  const takenNames = useMemo(() => {
    const names = new Set<string>();
    for (const o of view.others) if (o.peopleName) names.add(o.peopleName);
    if (existing && sp?.name) names.add(sp.name);
    return names;
  }, [view.others, existing, sp?.name]);

  const [habitat, setHabitat] = useState<Habitat>(sp?.habitat ?? 'coast');
  const [bodyPlan, setBodyPlan] = useState<BodyPlan>(sp?.bodyPlan ?? 'amphibious');
  const [selected, setSelected] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [nameTouched, setNameTouched] = useState(false);
  const [softenTarget, setSoftenTarget] = useState('');
  const [majorTraitId, setMajorTraitId] = useState('');
  const [replaceTraitId, setReplaceTraitId] = useState('');
  const [softenOpen, setSoftenOpen] = useState(false);
  const [majorOpen, setMajorOpen] = useState(false);

  // Default name follows the choices until the player types their own.
  useEffect(() => {
    if (isFounding && !nameTouched) {
      setName(defaultSpeciesName(habitat, bodyPlan, selected, takenNames));
    }
  }, [isFounding, nameTouched, habitat, bodyPlan, selected, takenNames]);

  useEffect(() => {
    if (existing && sp) {
      setName(sp.name);
      setHabitat(sp.habitat);
      setBodyPlan(sp.bodyPlan);
      setSelected(sp.traitIds);
      setSoftenTarget(sp.traitIds.find((id) => !sp.softenedDrawbacks.includes(id)) ?? sp.traitIds[0] ?? '');
      setReplaceTraitId(sp.traitIds.length >= GAME_CONFIG.speciesTraitsMax ? sp.traitIds[0] : '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existing, sp?.name]);

  if (!sp || !self.isCreator) {
    return (
      <div className="g-screen g-scroll g-simple-screen">
        <div className="g-panel-body g-empty-state">
          <span className="g-eyebrow">Species</span>
          <h1>Only a Creator shapes a species</h1>
          <p className="g-lead">Win an Orb at Orb Hour first. When you bond with an empty Orb, you choose a habitat, a body plan and three traits.</p>
          <button type="button" className="g-btn primary" onClick={() => onNavigate('world')}>
            Return to the world <ArrowRight />
          </button>
        </div>
      </div>
    );
  }

  const hasHeat = selected.includes('heat_lover');
  const hasCold = selected.includes('cold_lover');
  const conflict = hasHeat && hasCold;
  const compatibleTraits = SPECIES_TRAITS.filter((t) => t.allowedHabitats.length === 0 || t.allowedHabitats.includes(habitat));
  const previewName = name.trim() || defaultSpeciesName(habitat, bodyPlan, selected, takenNames);

  const toggleTrait = (tid: string) => {
    atlasSound.playClick();
    setSelected((prev) => {
      if (prev.includes(tid)) return prev.filter((id) => id !== tid);
      if (prev.length >= GAME_CONFIG.speciesTraitsInitial) return prev;
      return [...prev, tid];
    });
  };

  const chooseHabitat = (next: Habitat) => {
    atlasSound.playClick();
    setHabitat(next);
    setSelected((prev) =>
      prev.filter((tid) => {
        const tr = TRAIT_BY_ID[tid];
        return tr && (tr.allowedHabitats.length === 0 || tr.allowedHabitats.includes(next));
      }),
    );
  };

  const found = () => {
    if (selected.length !== GAME_CONFIG.speciesTraitsInitial || conflict) return;
    atlasSound.playChime();
    onDispatch({
      type: 'DESIGN_SPECIES',
      godId: view.viewerGodId,
      name: previewName,
      habitat,
      bodyPlan,
      traitIds: selected,
    });
  };

  const canSmall = Boolean(
    existing &&
      orbSpark >= GAME_CONFIG.sparkSmallChangeCost &&
      !sp.pendingChange &&
      softenTarget &&
      !sp.softenedDrawbacks.includes(softenTarget),
  );
  const canMajorBase = Boolean(existing && orbSpark >= GAME_CONFIG.sparkMajorChangeCost && !sp.pendingChange && majorTraitId);
  const majorNewTrait = majorTraitId ? TRAIT_BY_ID[majorTraitId] : null;
  const majorNextTraits = majorNewTrait
    ? replaceTraitId
      ? sp.traitIds.map((id) => (id === replaceTraitId ? majorNewTrait.id : id))
      : [...sp.traitIds, majorNewTrait.id]
    : sp.traitIds;
  const majorConflict = majorNextTraits.includes('heat_lover') && majorNextTraits.includes('cold_lover');
  const canMajor = canMajorBase && !majorConflict && majorNextTraits.length <= GAME_CONFIG.speciesTraitsMax && (sp.traitIds.length < GAME_CONFIG.speciesTraitsMax || Boolean(replaceTraitId));
  const compatibleMajor = compatibleTraits.filter((t) => !sp.traitIds.includes(t.id));
  const softenOptions = sp.traitIds.filter((id) => !sp.softenedDrawbacks.includes(id));

  return (
    <div className="g-screen g-scroll g-species-screen">
      <div className="g-species-wrap">
        {isFounding && tour?.kind === 'design' && (
          <div className="g-tour" role="note">
            <div className="g-tour-head">
              <span className="g-tour-mark" aria-hidden="true">✦</span>
              <strong>{tour.title}</strong>
              <button type="button" className="g-tour-skip" onClick={onDismissTour}>Skip guide</button>
            </div>
            <p>{tour.text}</p>
          </div>
        )}

        <header className="g-screen-head">
          <div>
            <span className="g-eyebrow">{isFounding ? 'The Orb is empty · shape your people' : 'Naturalist’s ledger'}</span>
            <h1>{isFounding ? 'Design your species' : sp.name}</h1>
            <p className="g-lead">
              {isFounding
                ? 'Pick a habitat, a body plan and three traits. The living sketch changes with every choice.'
                : `${HABITAT_INFO[sp.habitat]?.name} · ${BODY_PLAN_INFO[sp.bodyPlan]?.name} · ${sp.traitIds.length} traits · Spark ${orbSpark}/${GAME_CONFIG.sparkMax}`}
            </p>
          </div>
          <button type="button" className="g-btn ghost small" onClick={() => onNavigate(existing ? 'people' : 'world')}>
            {existing ? 'Back to people' : 'Back to world'}
          </button>
        </header>

        <div className="g-species-grid">
          <section className="g-preview-card" aria-label="Live creature preview">
            <CreaturePreview name={previewName} habitat={habitat} bodyPlan={bodyPlan} traitIds={isFounding ? selected : sp.traitIds} />
            <div className="g-preview-caption">
              <span><strong>Habitat:</strong> {HABITAT_INFO[habitat]?.name}</span>
              <span><strong>Body:</strong> {BODY_PLAN_INFO[bodyPlan]?.name}</span>
              <span><strong>Traits:</strong> {(isFounding ? selected : sp.traitIds).length || 0} selected</span>
            </div>
            <p className="g-preview-note">Living sketch · procedural preview. Final painted species art is still pending (see ART_NEEDED.md).</p>
          </section>

          <section className="g-species-controls">
            {isFounding ? (
              <>
                <div className="g-card-block">
                  <span className="g-small-label">1 · Habitat</span>
                  <div className="g-tile-grid habitats">
                    {HABITATS.map((h) => {
                      const info = HABITAT_INFO[h];
                      const active = habitat === h;
                      return (
                        <button
                          key={h}
                          type="button"
                          className={`g-tile habitat ${active ? 'active' : ''}`}
                          aria-pressed={active}
                          onClick={() => chooseHabitat(h)}
                          style={{ backgroundImage: `linear-gradient(145deg, ${info.palette[0]}, ${info.palette[1]})` }}
                          title={info.blurb}
                        >
                          <strong>{info.name}</strong>
                          <small>{info.blurb}</small>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="g-card-block">
                  <span className="g-small-label">2 · Body plan</span>
                  <div className="g-tile-grid bodies">
                    {BODY_PLANS.map((b) => {
                      const info = BODY_PLAN_INFO[b];
                      const active = bodyPlan === b;
                      return (
                        <button
                          key={b}
                          type="button"
                          className={`g-tile body ${active ? 'active' : ''}`}
                          aria-pressed={active}
                          onClick={() => {
                            atlasSound.playClick();
                            setBodyPlan(b);
                          }}
                          title={info.blurb}
                        >
                          <strong>{info.name}</strong>
                          <small>{info.blurb}</small>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="g-card-block">
                  <div className="g-spread">
                    <span className="g-small-label">3 · Traits ({selected.length}/{GAME_CONFIG.speciesTraitsInitial})</span>
                    <small className="g-note">{compatibleTraits.length} of {SPECIES_TRAITS.length} fit {HABITAT_INFO[habitat]?.name.toLowerCase()}</small>
                  </div>
                  {conflict && <p className="g-choice-why">Heat lover and Cold lover cannot be combined. Deselect one.</p>}
                  <div className="g-trait-grid">
                    {compatibleTraits.map((tr) => {
                      const picked = selected.includes(tr.id);
                      const blockedConflict = (tr.id === 'heat_lover' && hasCold && !picked) || (tr.id === 'cold_lover' && hasHeat && !picked);
                      const full = selected.length >= GAME_CONFIG.speciesTraitsInitial && !picked;
                      return (
                        <button
                          key={tr.id}
                          type="button"
                          className={`g-trait ${picked ? 'picked' : ''}`}
                          disabled={blockedConflict || full}
                          aria-pressed={picked}
                          onClick={() => toggleTrait(tr.id)}
                          title={blockedConflict ? 'Conflicts with the opposite temperature trait' : full ? 'Deselect a trait first' : `${tr.strength}. Drawback: ${tr.drawback}`}
                        >
                          <span className="g-trait-head">
                            <strong>{tr.name}</strong>
                            <em>{TAG_LABEL[tr.effectTag]}</em>
                          </span>
                          <span className="g-trait-good">+ {tr.strength}</span>
                          <span className="g-trait-bad">− {tr.drawback}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="g-field">
                  <span>Species name</span>
                  <input
                    value={name}
                    maxLength={34}
                    onChange={(e) => {
                      setName(e.target.value);
                      setNameTouched(true);
                    }}
                    placeholder={defaultSpeciesName(habitat, bodyPlan, selected, takenNames)}
                  />
                  <small>A unique default name is chosen for you; type your own to replace it.</small>
                </label>

                <button type="button" className="g-btn primary big" disabled={selected.length !== GAME_CONFIG.speciesTraitsInitial || conflict || !name.trim()} onClick={found}>
                  Found {previewName} <ArrowRight />
                </button>
                {selected.length !== GAME_CONFIG.speciesTraitsInitial && (
                  <p className="g-note">Choose {GAME_CONFIG.speciesTraitsInitial - selected.length} more trait{selected.length === 2 ? '' : 's'} to found your people.</p>
                )}
              </>
            ) : (
              <>
                <div className="g-card-block">
                  <div className="g-spread">
                    <span className="g-small-label">Living traits</span>
                    <span className="g-chip gain">Orb Spark {orbSpark}/{GAME_CONFIG.sparkMax}</span>
                  </div>
                  <div className="g-trait-chips">
                    {sp.traitIds.map((id) => {
                      const tr = TRAIT_BY_ID[id];
                      const softened = sp.softenedDrawbacks.includes(id);
                      if (!tr) return null;
                      return (
                        <span key={id} className="g-trait-line">
                          <strong>{tr.name}</strong>
                          <small>+ {tr.strength}</small>
                          <small>− {softened ? `Halved: ${tr.drawback}` : tr.drawback}</small>
                        </span>
                      );
                    })}
                  </div>
                  {sp.softenedDrawbacks.length > 0 && (
                    <p className="g-note">Softened drawbacks: {sp.softenedDrawbacks.map((id) => TRAIT_BY_ID[id]?.name ?? id).join(', ')}.</p>
                  )}
                  {sp.lastChangeReception && (
                    <p className="g-note">
                      Last change was <strong>{sp.lastChangeReception}</strong>: {sp.lastChangeReception === 'welcomed' ? 'the people welcomed the newborns (+4 Trust, +2 Cooperation).' : sp.lastChangeReception === 'split' ? 'a minority split away (−15% population, −6 Trust, −6 Cooperation).' : 'the people feared it (−2 Trust, −2 Cooperation).'}
                    </p>
                  )}
                </div>

                {sp.pendingChange && (
                  <div className="g-pending-box">
                    <span className="g-eyebrow">Change is spreading</span>
                    <strong>
                      {sp.pendingChange.kind === 'small'
                        ? `Small change: softening ${TRAIT_BY_ID[sp.pendingChange.softenedDrawback ?? '']?.name ?? 'a drawback'}`
                        : `Major change: ${sp.pendingChange.targetTraits.map((id) => TRAIT_BY_ID[id]?.name ?? id).join(', ')}`}
                    </strong>
                    <small>Completes on Day {sp.pendingChange.completesDay}. The people will welcome, fear or split over it depending on trust and cooperation.</small>
                  </div>
                )}

                <div className="g-card-block">
                  <div className="g-spread">
                    <span className="g-small-label">Small change · {GAME_CONFIG.sparkSmallChangeCost} Spark</span>
                    <small className="g-note">Halves one drawback on the next Age.</small>
                  </div>
                  <button type="button" className="g-btn ghost" onClick={() => setSoftenOpen((v) => !v)} aria-expanded={softenOpen}>
                    {softenOpen ? 'Hide small change' : `Change a drawback (${orbSpark}/${GAME_CONFIG.sparkSmallChangeCost} Spark)`}
                  </button>
                  {softenOpen && (
                    <div className="g-subcard">
                      {softenOptions.length === 0 ? (
                        <p className="g-note">Every drawback is already softened. Use a major change to add or swap a trait.</p>
                      ) : (
                        <>
                          <label className="g-field">
                            <span>Drawback to halve</span>
                            <select value={softenTarget} onChange={(e) => setSoftenTarget(e.target.value)}>
                              {softenOptions.map((id) => (
                                <option key={id} value={id}>{TRAIT_BY_ID[id]?.name}</option>
                              ))}
                            </select>
                          </label>
                          <button
                            type="button"
                            className="g-btn primary"
                            disabled={!canSmall}
                            onClick={() => {
                              atlasSound.playChime();
                              onDispatch({ type: 'EVOLVE_SPECIES_SMALL', godId: view.viewerGodId, drawbackTraitId: softenTarget });
                              setSoftenOpen(false);
                            }}
                          >
                            Soften {TRAIT_BY_ID[softenTarget]?.name ?? 'drawback'} · −{GAME_CONFIG.sparkSmallChangeCost} Spark
                          </button>
                          {!sp.pendingChange && orbSpark < GAME_CONFIG.sparkSmallChangeCost && (
                            <p className="g-note">Spark grows 5 each day while you hold the Orb. Need {GAME_CONFIG.sparkSmallChangeCost - orbSpark} more.</p>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>

                <div className="g-card-block">
                  <div className="g-spread">
                    <span className="g-small-label">Major change · {GAME_CONFIG.sparkMajorChangeCost} Spark</span>
                    <small className="g-note">Add a 4th trait or swap one. Takes 1 Age.</small>
                  </div>
                  <button type="button" className="g-btn ghost" onClick={() => setMajorOpen((v) => !v)} aria-expanded={majorOpen}>
                    {majorOpen ? 'Hide major change' : `Evolve a trait (${orbSpark}/${GAME_CONFIG.sparkMajorChangeCost} Spark)`}
                  </button>
                  {majorOpen && (
                    <div className="g-subcard">
                      <label className="g-field">
                        <span>New trait</span>
                        <select value={majorTraitId} onChange={(e) => setMajorTraitId(e.target.value)}>
                          <option value="">Choose a trait…</option>
                          {compatibleMajor.map((t) => (
                            <option key={t.id} value={t.id}>{t.name} — +{t.strength}; −{t.drawback}</option>
                          ))}
                        </select>
                      </label>
                      <label className="g-field">
                        <span>{sp.traitIds.length >= GAME_CONFIG.speciesTraitsMax ? 'Replace a trait (4 already chosen)' : 'Replace a trait (or keep all and add a 4th)'}</span>
                        <select value={replaceTraitId} onChange={(e) => setReplaceTraitId(e.target.value)}>
                          {sp.traitIds.length < GAME_CONFIG.speciesTraitsMax && <option value="">Keep all and add as 4th trait</option>}
                          {sp.traitIds.map((id) => (
                            <option key={id} value={id}>Replace {TRAIT_BY_ID[id]?.name}</option>
                          ))}
                        </select>
                      </label>
                      {majorConflict && <p className="g-choice-why">Heat lover and Cold lover cannot be combined. Replace the opposite trait or pick another.</p>}
                      <button
                        type="button"
                        className="g-btn primary"
                        disabled={!canMajor}
                        onClick={() => {
                          atlasSound.playChime();
                          onDispatch({
                            type: 'EVOLVE_SPECIES_MAJOR',
                            godId: view.viewerGodId,
                            newTraitId: majorTraitId,
                            replaceTraitId: replaceTraitId || undefined,
                          });
                          setMajorOpen(false);
                        }}
                      >
                        Begin major change · −{GAME_CONFIG.sparkMajorChangeCost} Spark
                      </button>
                      {!sp.pendingChange && orbSpark < GAME_CONFIG.sparkMajorChangeCost && (
                        <p className="g-note">Spark grows 5 each day while you hold the Orb. Need {GAME_CONFIG.sparkMajorChangeCost - orbSpark} more.</p>
                      )}
                    </div>
                  )}
                </div>

                <div className="g-card-block g-soft">
                  <span className="g-small-label">Why this is the only place for Spark changes</span>
                  <p className="g-note">
                    Your species lives in your people. Spark changes cost the Orb’s stored Spark, spread over one Age (7 days), and complete with a public outcome: the people welcome, fear or split over the change. Every trait strength and drawback applies in the rules; open the People screen to see the exact numbers.
                  </p>
                  <button type="button" className="g-btn ghost" onClick={() => onNavigate('people')}>
                    <span className="g-icon-inline"><NavGlyph id="people" /></span> Open people & Spark
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
