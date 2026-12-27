import { useState } from 'react';
import { GAME_CONFIG } from '../../rules/config';
import { SPECIES_TRAITS } from '../../rules/content';
import type { BodyPlan, GameCommand, Habitat, PlayerView } from '../../rules/types';
import type { ScreenId } from '../components/BottomNav';

interface SpeciesDesignerScreenProps {
  view: PlayerView;
  onNavigate: (screen: ScreenId) => void;
  onDispatch: (cmd: GameCommand) => void;
}

const HABITATS: Habitat[] = ['wetland', 'coast', 'highland', 'desert', 'lunar'];
const BODY_PLANS: BodyPlan[] = ['amphibious', 'biped', 'winged', 'burrower', 'crustacean'];

export function SpeciesDesignerScreen({ view, onNavigate, onDispatch }: SpeciesDesignerScreenProps) {
  const sp = view.self.species;
  const [name, setName] = useState(sp.name);
  const [habitat, setHabitat] = useState<Habitat>(sp.habitat);
  const [bodyPlan, setBodyPlan] = useState<BodyPlan>(sp.bodyPlan);
  const [selected, setSelected] = useState<string[]>(sp.traitIds);

  const toggleTrait = (tid: string) => {
    setSelected((prev) => {
      if (prev.includes(tid)) return prev.filter((id) => id !== tid);
      if (prev.length >= GAME_CONFIG.speciesTraitsRequired) return prev;
      return [...prev, tid];
    });
  };

  const compatibleTraits = SPECIES_TRAITS.filter(
    (t) => t.allowedHabitats.length === 0 || t.allowedHabitats.includes(habitat),
  );

  return (
    <div className="stack">
      <div className="spread">
        <h2>Species Designer</h2>
        <button type="button" className="compact" onClick={() => onNavigate('god')}>
          ← My God
        </button>
      </div>

      {!view.self.isCreator && (
        <div className="toast error">
          Bond with a Creator Orb first to unlock Spark-driven species changes.
        </div>
      )}

      {sp.pendingChange && (
        <div className="card-subtle">
          <strong>Evolution in Progress:</strong> Shifting to {sp.pendingChange.targetHabitat}{' '}
          {sp.pendingChange.targetBodyPlan}. Completes on Day {sp.pendingChange.completesDay}.
        </div>
      )}

      <section className="card">
        <div className="grid-3">
          <label className="field">
            Species Name
            <input value={name} onChange={(e) => setName(e.target.value)} />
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
          <strong>Select {GAME_CONFIG.speciesTraitsRequired} Traits ({compatibleTraits.length} compatible)</strong>
          <span className="badge ochre">
            {selected.length}/{GAME_CONFIG.speciesTraitsRequired} selected
          </span>
        </div>

        <div className="grid-2">
          {compatibleTraits.map((tr) => {
            const isSel = selected.includes(tr.id);
            return (
              <button
                key={tr.id}
                type="button"
                className={`domain-choice ${isSel ? 'selected' : ''}`}
                onClick={() => toggleTrait(tr.id)}
              >
                <div className="spread" style={{ width: '100%' }}>
                  <strong>{tr.name}</strong>
                  <span className="badge">{tr.effectTag}</span>
                </div>
                <span className="muted" style={{ fontSize: '0.78rem' }}>
                  {tr.description}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="primary"
          disabled={
            !view.self.isCreator ||
            selected.length !== GAME_CONFIG.speciesTraitsRequired ||
            view.self.spark < GAME_CONFIG.sparkSpeciesChangeCost
          }
          onClick={() =>
            onDispatch({
              type: 'DESIGN_SPECIES',
              godId: view.viewerGodId,
              name,
              habitat,
              bodyPlan,
              traitIds: selected,
            })
          }
        >
          Queue Evolution (-{GAME_CONFIG.sparkSpeciesChangeCost} Spark, spreads over 1 Age)
        </button>
      </section>
    </div>
  );
}
