import { useState } from 'react';
import { GAME_CONFIG } from '../../rules/config';
import { SPECIES_TRAITS } from '../../rules/content';
import type { BodyPlan, GameCommand, Habitat, PlayerView } from '../../rules/types';
import type { ScreenId } from '../components/BottomNav';
import { SpeciesSketch } from '../components/SpeciesSketch';

interface SpeciesDesignerScreenProps {
  view: PlayerView;
  onNavigate: (screen: ScreenId) => void;
  onDispatch: (cmd: GameCommand) => void;
}

const HABITATS: Habitat[] = ['wetland', 'coast', 'highland', 'desert', 'water', 'cold', 'hot', 'dark'];
const BODY_PLANS: BodyPlan[] = ['amphibious', 'biped', 'winged', 'burrower', 'crustacean'];

export function SpeciesDesignerScreen({ view, onNavigate, onDispatch }: SpeciesDesignerScreenProps) {
  const sp = view.self.species;
  const orbSpark = view.selfOrbSpark ?? 0;
  const [name, setName] = useState(sp?.name ?? '');
  const [habitat, setHabitat] = useState<Habitat>(sp?.habitat ?? 'wetland');
  const [bodyPlan, setBodyPlan] = useState<BodyPlan>(sp?.bodyPlan ?? 'amphibious');
  const [selected, setSelected] = useState<string[]>(sp?.traitIds ?? []);
  const [softenTarget, setSoftenTarget] = useState<string>(sp?.traitIds[0] ?? '');
  const [majorTraitId, setMajorTraitId] = useState<string>('');

  if (!sp || !view.self.isCreator) {
    return (
      <div className="stack">
        <div className="spread">
          <h2>Species Designer</h2>
          <button type="button" className="compact" onClick={() => onNavigate('atlas')}>
            ← Solar System
          </button>
        </div>
        <div className="toast error">
          Under Plan v7, only Creators have a species. Find an Orb by exploring and win its scheduled Orb Hour contest first.
        </div>
      </div>
    );
  }

  const isFounding = view.self.progressionStage === 'species_design';
  const hasHeat = selected.includes('heat_lover');
  const hasCold = selected.includes('cold_lover');

  const toggleTrait = (tid: string) => {
    setSelected((prev) => {
      if (prev.includes(tid)) return prev.filter((id) => id !== tid);
      if (prev.length >= GAME_CONFIG.speciesTraitsInitial) return prev;
      return [...prev, tid];
    });
  };

  const compatibleTraits = SPECIES_TRAITS.filter(
    (t) => t.allowedHabitats.length === 0 || t.allowedHabitats.includes(habitat),
  );

  return (
    <div className="stack">
      <div className="spread">
        <div>
          <h2>{isFounding ? 'Design Your Species' : 'Naturalist’s Species Ledger'}</h2>
          <span className="muted" style={{ fontSize: '0.8rem' }}>
            {isFounding
              ? 'Skips primal survival — drops directly into Early Civilization.'
              : `Orb Spark: ${orbSpark}/${GAME_CONFIG.sparkMax} • Small ${GAME_CONFIG.sparkSmallChangeCost} • Major ${GAME_CONFIG.sparkMajorChangeCost}`}
          </span>
        </div>
        <button type="button" className="compact" onClick={() => onNavigate('atlas')}>
          ← Atlas
        </button>
      </div>

      {/* Live Naturalist Sketch Plate */}
      <SpeciesSketch name={name} habitat={habitat} bodyPlan={bodyPlan} traitIds={selected} />

      {sp.pendingChange && (
        <div className="card-subtle">
          <strong>Evolution in Progress:</strong> Shifting over 1 Age. Completes on Day {sp.pendingChange.completesDay}.
        </div>
      )}

      <section className="card stack">
        <div className="grid-3">
          <label className="field">
            Species Name
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Tidefolk" />
          </label>
          <label className="field">
            Habitat
            <select
              value={habitat}
              onChange={(e) => {
                const next = e.target.value as Habitat;
                setHabitat(next);
                setSelected((prev) =>
                  prev.filter((tid) => {
                    const tr = SPECIES_TRAITS.find((t) => t.id === tid);
                    return tr && (tr.allowedHabitats.length === 0 || tr.allowedHabitats.includes(next));
                  }),
                );
              }}
            >
              {HABITATS.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Body Plan
            <select value={bodyPlan} onChange={(e) => setBodyPlan(e.target.value as BodyPlan)}>
              {BODY_PLANS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="spread">
          <strong>
            Select {GAME_CONFIG.speciesTraitsInitial} of {SPECIES_TRAITS.length} Traits ({compatibleTraits.length} fit {habitat})
          </strong>
          <span className="badge ochre">
            {selected.length}/{GAME_CONFIG.speciesTraitsInitial} selected
          </span>
        </div>

        {hasHeat && hasCold && (
          <div className="toast error">
            Heat lover and Cold lover cannot be combined (Plan v7). Deselect one before founding your civilization.
          </div>
        )}

        <div className="grid-2">
          {compatibleTraits.map((tr) => {
            const isSel = selected.includes(tr.id);
            const blockedConflict =
              (tr.id === 'heat_lover' && hasCold && !isSel) ||
              (tr.id === 'cold_lover' && hasHeat && !isSel);
            return (
              <button
                key={tr.id}
                type="button"
                disabled={blockedConflict}
                className={`domain-choice ${isSel ? 'selected' : ''}`}
                onClick={() => toggleTrait(tr.id)}
              >
                <div className="spread" style={{ width: '100%' }}>
                  <strong>{tr.name}</strong>
                  <span className="badge">{tr.effectTag}</span>
                </div>
                <span className="muted" style={{ fontSize: '0.76rem' }}>
                  + {tr.strength}
                </span>
                <span style={{ fontSize: '0.74rem', color: '#8C4E34' }}>
                  − {tr.drawback}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="primary"
          style={{ minHeight: '50px' }}
          disabled={selected.length !== GAME_CONFIG.speciesTraitsInitial || (hasHeat && hasCold)}
          onClick={() =>
            onDispatch({
              type: 'DESIGN_SPECIES',
              godId: view.viewerGodId,
              name: name.trim() || sp.name,
              habitat,
              bodyPlan,
              traitIds: selected,
            })
          }
        >
          {isFounding ? 'Found Early Civilization →' : `Save Species (${GAME_CONFIG.speciesTraitsInitial} Traits)`}
        </button>
      </section>

      {/* Plan v7 Spark Evolutions (for established Creators) */}
      {!isFounding && (
        <section className="card stack">
          <div className="spread">
            <h3>Spark Changes (1 Age)</h3>
            <span className="badge ochre">
              Orb Spark {orbSpark}/{GAME_CONFIG.sparkMax}
            </span>
          </div>
          <div className="grid-2">
            <div className="card-subtle stack" style={{ gap: '6px' }}>
              <strong>Small Change ({GAME_CONFIG.sparkSmallChangeCost} Spark)</strong>
              <span className="muted" style={{ fontSize: '0.76rem' }}>Softens one drawback.</span>
              <select value={softenTarget} onChange={(e) => setSoftenTarget(e.target.value)}>
                {sp.traitIds.map((id) => (
                  <option key={id} value={id}>
                    {SPECIES_TRAITS.find((t) => t.id === id)?.name ?? id}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="compact"
                disabled={orbSpark < GAME_CONFIG.sparkSmallChangeCost}
                onClick={() =>
                  onDispatch({
                    type: 'EVOLVE_SPECIES_SMALL',
                    godId: view.viewerGodId,
                    drawbackTraitId: softenTarget || sp.traitIds[0],
                  })
                }
              >
                Soften Drawback (−{GAME_CONFIG.sparkSmallChangeCost} Spark)
              </button>
            </div>
            <div className="card-subtle stack" style={{ gap: '6px' }}>
              <strong>Major Change ({GAME_CONFIG.sparkMajorChangeCost} Spark)</strong>
              <span className="muted" style={{ fontSize: '0.76rem' }}>
                Add a trait (up to {GAME_CONFIG.speciesTraitsMax} total).
              </span>
              <select value={majorTraitId} onChange={(e) => setMajorTraitId(e.target.value)}>
                <option value="">Choose new trait...</option>
                {compatibleTraits
                  .filter((t) => !sp.traitIds.includes(t.id))
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                className="compact"
                disabled={!majorTraitId || orbSpark < GAME_CONFIG.sparkMajorChangeCost}
                onClick={() =>
                  onDispatch({
                    type: 'EVOLVE_SPECIES_MAJOR',
                    godId: view.viewerGodId,
                    newTraitId: majorTraitId,
                  })
                }
              >
                Evolve Species (−{GAME_CONFIG.sparkMajorChangeCost} Spark)
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
