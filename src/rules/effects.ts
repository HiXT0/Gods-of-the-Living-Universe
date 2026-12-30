import type {
  EcologyState,
  GameState,
  PactClause,
  PermissionKind,
  SpeciesState,
} from './types';

export const PROXY_FLAWS = [
  {
    id: 'proud',
    label: 'Proud',
    effect: '−1 Cooperation each day, but loyalty is hard to shake.',
  },
  {
    id: 'greedy',
    label: 'Greedy',
    effect: '−1 Food each day as tithes stick to their sleeves.',
  },
  {
    id: 'timid',
    label: 'Timid',
    effect: '−1 Knowledge each day; they avoid risky study.',
  },
  {
    id: 'zealous',
    label: 'Zealous',
    effect: '+1 Trust each day, but −1 Cooperation from quarrels.',
  },
] as const;

export type ProxyFlawId = (typeof PROXY_FLAWS)[number]['id'];

export const PACT_PERMISSIONS: Record<PactClause, PermissionKind[] | 'all'> = {
  non_aggression: [],
  shared_clues: [],
  aether_tithe: ['trade'],
  mutual_defense: ['visit'],
  open_borders: 'all',
};

/** Wild regions and basic visiting/trade stay open. Research, power use and settling need consent. */
export const DEFAULT_OPEN_PERMISSIONS: PermissionKind[] = ['visit', 'trade'];

export function hasTerritoryPermission(
  state: GameState,
  actorId: string,
  targetId: string,
  kind: PermissionKind,
): boolean {
  if (actorId === targetId) return true;
  const openPact = state.pacts.some(
    (p) =>
      p.status === 'active' &&
      p.clause === 'open_borders' &&
      ((p.proposerId === actorId && p.targetId === targetId) ||
        (p.proposerId === targetId && p.targetId === actorId)),
  );
  if (openPact) return true;
  const granted = state.pacts.filter(
    (p) =>
      p.status === 'active' &&
      ((p.proposerId === actorId && p.targetId === targetId) ||
        (p.proposerId === targetId && p.targetId === actorId)),
  );
  if (granted.some((p) => PACT_PERMISSIONS[p.clause] === 'all')) return true;
  if (
    granted.some((p) => {
      const perms = PACT_PERMISSIONS[p.clause];
      return perms !== 'all' && perms.includes(kind);
    })
  ) {
    return true;
  }
  return DEFAULT_OPEN_PERMISSIONS.includes(kind);
}

export function createEcology(riverFlowing = false): EcologyState {
  return {
    producers: riverFlowing ? 62 : 52,
    grazers: 46,
    predators: 34,
    recyclers: 42,
    disease: 9,
  };
}

export interface TraitEffects {
  foodProduction: number;
  foodNeedMult: number;
  knowledgeRate: number;
  cooperationRate: number;
  growthMult: number;
  crisisLossMult: number;
  defenseMult: number;
  explorationBonus: number;
  trustLossMult: number;
  notes: string[];
}

/**
 * Every trait has a real strength and a real drawback. Softened drawbacks are halved.
 * `food` and `age` let conditional drawbacks (regeneration, heat/cold stress) act.
 */
export function getTraitEffects(
  species: SpeciesState | null,
  food = 50,
  age = 1,
): TraitEffects {
  const out: TraitEffects = {
    foodProduction: 0,
    foodNeedMult: 1,
    knowledgeRate: 0,
    cooperationRate: 0,
    growthMult: 1,
    crisisLossMult: 1,
    defenseMult: 1,
    explorationBonus: 0,
    trustLossMult: 1,
    notes: [],
  };
  if (!species) return out;

  const hotAge = age === 2 || age === 5;
  const coldAge = age === 3 || age === 6;

  for (const id of species.traitIds) {
    const neg = species.softenedDrawbacks.includes(id) ? 0.5 : 1;
    switch (id) {
      case 'echolocation':
        out.knowledgeRate += 0.12;
        if (species.habitat !== 'dark') out.foodProduction -= 0.12 * neg;
        break;
      case 'electric_sense':
        out.explorationBonus += 0.2;
        out.knowledgeRate += 0.05;
        out.cooperationRate -= 0.1 * neg;
        break;
      case 'night_vision':
        out.knowledgeRate += 0.1;
        out.foodProduction -= (species.habitat === 'desert' || species.habitat === 'hot' ? 0.18 : 0.05) * neg;
        break;
      case 'glow_speech':
        out.cooperationRate += 0.18;
        out.foodProduction -= 0.12 * neg;
        break;
      case 'cold_lover':
        out.foodProduction += 0.28;
        if (hotAge) out.foodProduction -= 0.22 * neg;
        if (species.habitat !== 'cold') out.foodProduction -= 0.15 * neg;
        break;
      case 'heat_lover':
        out.foodProduction += 0.28;
        if (coldAge) out.foodProduction -= 0.22 * neg;
        if (species.habitat !== 'hot') out.foodProduction -= 0.15 * neg;
        break;
      case 'thick_hide':
        out.foodNeedMult += 0.18 * neg;
        out.crisisLossMult *= 1 - 0.28 * neg;
        out.defenseMult += 0.15;
        break;
      case 'regeneration':
        if (food >= 40) out.crisisLossMult *= 1 - 0.15 * neg;
        else out.foodNeedMult += 0.08 * neg;
        out.foodNeedMult += 0.05;
        break;
      case 'deep_sleep':
        out.crisisLossMult *= 1 - 0.35 * neg;
        out.defenseMult -= 0.2 * neg;
        out.cooperationRate -= 0.08 * neg;
        break;
      case 'fast_breeding':
        out.growthMult *= 1.3;
        out.foodNeedMult += 0.18 * neg;
        break;
      case 'long_life':
        out.knowledgeRate += 0.16;
        out.growthMult *= 1 - 0.1 * neg;
        break;
      case 'inherited_memory':
        out.knowledgeRate += 0.16;
        out.trustLossMult += 0.25 * neg;
        break;
      case 'hive_bond':
        out.cooperationRate += 0.2;
        out.trustLossMult += 0.3 * neg;
        break;
      case 'curious_mind':
        out.knowledgeRate += 0.22;
        out.explorationBonus += 0.15;
        out.crisisLossMult *= 1 + 0.15 * neg;
        break;
      case 'fine_hands':
        out.knowledgeRate += 0.14;
        out.foodProduction += 0.08;
        out.crisisLossMult *= 1 + 0.1 * neg;
        out.defenseMult -= 0.1 * neg;
        break;
      case 'great_size':
        out.crisisLossMult *= 1 - 0.25 * neg;
        out.defenseMult += 0.25;
        out.foodProduction += 0.1;
        out.foodNeedMult += 0.3 * neg;
        break;
      case 'small_size':
        out.foodNeedMult *= 1 - 0.2 * neg;
        out.defenseMult -= 0.25 * neg;
        out.cooperationRate -= 0.08 * neg;
        break;
      case 'wings':
        out.explorationBonus += 0.35;
        out.knowledgeRate += 0.06;
        out.crisisLossMult *= 1 + 0.12 * neg;
        out.foodNeedMult += 0.06 * neg;
        break;
      case 'amphibious':
        out.foodProduction += species.habitat === 'coast' ? 0.22 : 0.1;
        out.foodNeedMult += 0.06 * neg;
        if (species.habitat !== 'coast' && species.habitat !== 'wetland' && species.habitat !== 'water') {
          out.foodProduction -= 0.2 * neg;
        }
        break;
      case 'vent_feeder':
        out.foodProduction += 0.25;
        out.knowledgeRate -= 0.12 * neg;
        if (species.habitat !== 'water' && species.habitat !== 'hot') out.foodProduction -= 0.3 * neg;
        break;
      default:
        break;
    }
  }
  return out;
}

export function clampStat(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, value));
}
