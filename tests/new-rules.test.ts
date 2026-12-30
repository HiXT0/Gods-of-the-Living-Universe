import { describe, it, expect } from 'vitest';
import {
  GAME_CONFIG,
  SITES,
  SPECIES_TRAITS,
  ABILITIES,
  DILEMMAS,
  AI_GOD_TEMPLATES,
  CLUE_RIDDLES,
  getClueRiddle,
  createInitialState,
  dispatch,
  admitLateJoiner,
  getClockParts,
} from '../src/rules';
import type { GameState, SpeciesState, Habitat } from '../src/rules';
import {
  PROXY_FLAWS,
  PACT_PERMISSIONS,
  DEFAULT_OPEN_PERMISSIONS,
  hasTerritoryPermission,
  createEcology,
  getTraitEffects,
} from '../src/rules/effects';
import type { TraitEffects } from '../src/rules/effects';

function startGame(domain: 'water' | 'fire' | 'wisdom' = 'water', asCreator = false, seed = 42): GameState {
  return dispatch(createInitialState({ seed }), {
    type: 'START_GAME',
    domain,
    name: asCreator ? 'CreatorTest' : 'GodlingTest',
    seed,
    startAsCreator: asCreator,
  }).state;
}

function makeSpecies(habitat: Habitat, traitIds: string[], softenedDrawbacks: string[] = []): SpeciesState {
  return {
    name: 'Test Kin',
    habitat,
    bodyPlan: 'biped',
    traitIds,
    softenedDrawbacks,
    pendingChange: null,
    inheritedFromGodId: null,
  };
}

describe('content completeness', () => {
  it('ships 30+ varied dilemmas, each with 2–3 explained choices', () => {
    expect(DILEMMAS.length).toBeGreaterThanOrEqual(30);
    const ids = new Set<string>();
    const titles = new Set<string>();
    for (const d of DILEMMAS) {
      expect(ids.has(d.id)).toBe(false);
      ids.add(d.id);
      expect(titles.has(d.title)).toBe(false);
      titles.add(d.title);
      expect(d.title.length).toBeGreaterThan(3);
      expect(d.prompt.length).toBeGreaterThan(10);
      expect(d.speaker.length).toBeGreaterThan(0);
      expect(d.choices.length).toBeGreaterThanOrEqual(2);
      expect(d.choices.length).toBeLessThanOrEqual(3);
      const choiceIds = new Set<string>();
      for (const c of d.choices) {
        expect(choiceIds.has(c.id)).toBe(false);
        choiceIds.add(c.id);
        expect(c.label.length).toBeGreaterThan(0);
        expect(c.costSummary.length).toBeGreaterThan(0);
        expect(c.gainSummary.length).toBeGreaterThan(0);
        expect(c.reasonText.length).toBeGreaterThan(0);
        expect(Object.values(c.effects).some((v) => typeof v === 'number' && v !== 0)).toBe(true);
      }
    }
    // Both roles have plenty of content to draw from.
    expect(DILEMMAS.filter((d) => d.role === 'godling' || d.role === 'any').length).toBeGreaterThanOrEqual(12);
    expect(DILEMMAS.filter((d) => d.role === 'creator' || d.role === 'any').length).toBeGreaterThanOrEqual(18);
  });

  it('gives all 20 traits a strength text, a drawback text, and real strength + softened drawback effects', () => {
    expect(SPECIES_TRAITS).toHaveLength(20);
    const base = getTraitEffects(null);

    type Case = {
      habitat: Habitat;
      strength: (fx: TraitEffects) => boolean;
      harmHabitat?: Habitat;
      harmFood?: number;
      harm: (soft: TraitEffects, full: TraitEffects) => boolean;
    };
    const cases: Record<string, Case> = {
      echolocation: {
        habitat: 'dark',
        strength: (f) => f.knowledgeRate > 0.1,
        harmHabitat: 'highland',
        harm: (s, f) => s.foodProduction > f.foodProduction && f.foodProduction < 0,
      },
      electric_sense: {
        habitat: 'water',
        strength: (f) => f.explorationBonus > 0.15,
        harm: (s, f) => s.cooperationRate > f.cooperationRate && f.cooperationRate < 0,
      },
      night_vision: {
        habitat: 'wetland',
        strength: (f) => f.knowledgeRate >= 0.1,
        harmHabitat: 'desert',
        harm: (s, f) => s.foodProduction > f.foodProduction && f.foodProduction < 0,
      },
      glow_speech: {
        habitat: 'dark',
        strength: (f) => f.cooperationRate > 0.1,
        harm: (s, f) => s.foodProduction > f.foodProduction && f.foodProduction < 0,
      },
      cold_lover: {
        habitat: 'cold',
        strength: (f) => f.foodProduction > 0.2,
        harmHabitat: 'highland',
        harm: (s, f) => s.foodProduction > f.foodProduction,
      },
      heat_lover: {
        habitat: 'hot',
        strength: (f) => f.foodProduction > 0.2,
        harmHabitat: 'highland',
        harm: (s, f) => s.foodProduction > f.foodProduction,
      },
      thick_hide: {
        habitat: 'highland',
        strength: (f) => f.crisisLossMult < 0.8,
        harm: (s, f) => s.foodNeedMult < f.foodNeedMult && f.foodNeedMult > 1,
      },
      regeneration: {
        habitat: 'wetland',
        strength: (f) => f.crisisLossMult < 0.9,
        harmFood: 10,
        harm: (s, f) => s.foodNeedMult < f.foodNeedMult && f.foodNeedMult > 1.05,
      },
      deep_sleep: {
        habitat: 'highland',
        strength: (f) => f.crisisLossMult < 0.7,
        harm: (s, f) => s.defenseMult > f.defenseMult && f.defenseMult < 1,
      },
      fast_breeding: {
        habitat: 'highland',
        strength: (f) => f.growthMult > 1.2,
        harm: (s, f) => s.foodNeedMult < f.foodNeedMult && f.foodNeedMult > 1,
      },
      long_life: {
        habitat: 'highland',
        strength: (f) => f.knowledgeRate > 0.1,
        harm: (s, f) => s.growthMult > f.growthMult && f.growthMult < 1,
      },
      inherited_memory: {
        habitat: 'highland',
        strength: (f) => f.knowledgeRate > 0.1,
        harm: (s, f) => s.trustLossMult < f.trustLossMult && f.trustLossMult > 1,
      },
      hive_bond: {
        habitat: 'highland',
        strength: (f) => f.cooperationRate > 0.15,
        harm: (s, f) => s.trustLossMult < f.trustLossMult && f.trustLossMult > 1,
      },
      curious_mind: {
        habitat: 'highland',
        strength: (f) => f.knowledgeRate > 0.2 && f.explorationBonus > 0.1,
        harm: (s, f) => s.crisisLossMult < f.crisisLossMult && f.crisisLossMult > 1,
      },
      fine_hands: {
        habitat: 'highland',
        strength: (f) => f.knowledgeRate > 0.1 && f.foodProduction > 0.05,
        harm: (s, f) => s.crisisLossMult < f.crisisLossMult && f.crisisLossMult > 1,
      },
      great_size: {
        habitat: 'water',
        strength: (f) => f.crisisLossMult < 0.8 && f.defenseMult > 1.2,
        harm: (s, f) => s.foodNeedMult < f.foodNeedMult && f.foodNeedMult > 1.2,
      },
      small_size: {
        habitat: 'highland',
        strength: (f) => f.foodNeedMult < 0.9,
        harm: (s, f) => s.defenseMult > f.defenseMult && f.defenseMult < 1,
      },
      wings: {
        habitat: 'highland',
        strength: (f) => f.explorationBonus > 0.3 && f.knowledgeRate > 0.05,
        harm: (s, f) => s.crisisLossMult < f.crisisLossMult && f.crisisLossMult > 1,
      },
      amphibious: {
        habitat: 'coast',
        strength: (f) => f.foodProduction > 0.2,
        harm: (s, f) => s.foodNeedMult < f.foodNeedMult && f.foodNeedMult > 1,
      },
      vent_feeder: {
        habitat: 'water',
        strength: (f) => f.foodProduction > 0.2,
        harm: (s, f) => s.knowledgeRate > f.knowledgeRate && f.knowledgeRate < 0,
      },
    };

    for (const trait of SPECIES_TRAITS) {
      expect(trait.strength.length).toBeGreaterThan(0);
      expect(trait.drawback.length).toBeGreaterThan(0);
      const c = cases[trait.id];
      expect(c, `missing case for ${trait.id}`).toBeDefined();
      const full = getTraitEffects(makeSpecies(c.habitat, [trait.id]), 50, 1);
      const soft = getTraitEffects(makeSpecies(c.habitat, [trait.id], [trait.id]), 50, 1);
      // Real strength: the trait changes at least one effect from the baseline.
      expect(JSON.stringify(full)).not.toBe(JSON.stringify(base));
      expect(c.strength(full), `strength of ${trait.id}`).toBe(true);
      // Real drawback: softening the drawback strictly reduces the harm.
      const hHab = c.harmHabitat ?? c.habitat;
      const hFood = c.harmFood ?? 50;
      const fullHarm = getTraitEffects(makeSpecies(hHab, [trait.id]), hFood, 1);
      const softHarm = getTraitEffects(makeSpecies(hHab, [trait.id], [trait.id]), hFood, 1);
      expect(c.harm(softHarm, fullHarm), `softened drawback of ${trait.id}`).toBe(true);
      // A softened trait still has a real effect compared with no trait at all.
      expect(JSON.stringify(soft)).not.toBe(JSON.stringify(base));
    }
  });

  it('gives each of the 7 AI gods a name, domain, personality, portrait key and four lines', () => {
    expect(AI_GOD_TEMPLATES).toHaveLength(7);
    const fresh = createInitialState({ seed: 42 });
    const ids = new Set<string>();
    for (const tpl of AI_GOD_TEMPLATES) {
      expect(ids.has(tpl.id)).toBe(false);
      ids.add(tpl.id);
      expect(tpl.name.length).toBeGreaterThan(2);
      expect(tpl.personality.length).toBeGreaterThan(10);
      expect(tpl.portrait.length).toBeGreaterThan(1);
      for (const line of [tpl.lines.bid, tpl.lines.pact, tpl.lines.attack, tpl.lines.defeat]) {
        expect(line.length).toBeGreaterThan(5);
      }
      const g = fresh.gods[tpl.id];
      expect(g).toBeDefined();
      expect(g.name).toBe(tpl.name);
      expect(g.domain).toBe(tpl.domain);
      expect(g.aiStyle).toBe(tpl.aiStyle);
      expect(g.isHuman).toBe(false);
    }
    expect(fresh.godOrder).toHaveLength(1 + AI_GOD_TEMPLATES.length);
  });

  it('writes a unique riddle for all 20 sites, and following a Day-1 clue finds its Orb', () => {
    expect(SITES).toHaveLength(20);
    const keys = Object.keys(CLUE_RIDDLES);
    expect(keys).toHaveLength(20);
    expect(new Set(Object.values(CLUE_RIDDLES)).size).toBe(20);
    for (const site of SITES) {
      const riddle = getClueRiddle(site.id);
      expect(riddle).toBe(CLUE_RIDDLES[site.id]);
      expect(riddle.length).toBeGreaterThan(15);
    }

    let s = startGame('water', false, 42);
    const dayOne = Object.values(s.orbs).filter((o) => o.clueDay === 1 && o.clueRevealed);
    expect(dayOne.length).toBeGreaterThanOrEqual(1);
    for (const orb of dayOne) {
      const clueSiteId = orb.clueSiteIds[0];
      expect(CLUE_RIDDLES[clueSiteId]).toBeDefined();
      const res = dispatch(s, { type: 'EXPLORE_SITE', godId: 'player', siteId: clueSiteId });
      expect(res.ok).toBe(true);
      s = res.state;
      expect(s.orbs[orb.id].siteFound).toBe(true);
      expect(s.orbs[orb.id].finderGodId).toBe('player');
    }
  });
});

describe('abilities', () => {
  it('gives all 9 abilities a real effect, a 20 Aether cost, a drawback and a next-day cooldown', () => {
    expect(ABILITIES).toHaveLength(9);

    // WATER
    const wRain = dispatch(startGame('water', true), { type: 'USE_ABILITY', godId: 'player', abilityId: 'w_rain', targetSiteId: 'drying_riverbed' });
    expect(wRain.ok).toBe(true);
    expect(wRain.state.gods.player.aether).toBe(30);
    expect(wRain.state.sites.reed_village.riverRefilled).toBe(true);
    expect(wRain.state.sites.drying_riverbed.plantsRecovered).toBe(true);
    expect(wRain.state.gods.player.people!.food).toBe(64); // +14
    expect(wRain.state.gods.player.people!.trust).toBe(56); // +6
    expect(wRain.state.gods.player.people!.knowledge).toBe(47); // -3 drawback

    const repeat = dispatch(wRain.state, { type: 'USE_ABILITY', godId: 'player', abilityId: 'w_rain' });
    expect(repeat.ok).toBe(false);
    expect(repeat.error ?? '').toMatch(/cooldown until Day 2/);

    const wFlood = dispatch(startGame('water', true), { type: 'USE_ABILITY', godId: 'player', abilityId: 'w_calm_flood' });
    expect(wFlood.ok).toBe(true);
    expect(wFlood.state.gods.player.wards).toContain('w_calm_flood');
    expect(wFlood.state.gods.player.wardExpiresDay!.w_calm_flood).toBe(4);
    expect(wFlood.state.gods.player.people!.cooperation).toBe(58); // +8
    expect(wFlood.state.gods.player.people!.knowledge).toBe(48); // -2 drawback

    // Day 2: a new Orb clue is now public, so the current can reveal it.
    let wCurState = dispatch(startGame('water', true), { type: 'ADVANCE_TIME', minutes: 24 * 60 }).state;
    expect(wCurState.gods.player.people!.food).toBeGreaterThan(10);
    const wCurrent = dispatch(wCurState, { type: 'USE_ABILITY', godId: 'player', abilityId: 'w_raise_current', targetSiteId: 'teal_coast' });
    expect(wCurrent.ok).toBe(true);
    expect(wCurrent.state.gods.player.discoveredClues.length).toBeGreaterThanOrEqual(1);
    expect(wCurrent.state.gods.player.people!.food).toBeCloseTo(wCurState.gods.player.people!.food - 3, 6); // -3 drawback

    // FIRE
    const fWarmth = dispatch(startGame('fire', true), { type: 'USE_ABILITY', godId: 'player', abilityId: 'f_warmth' });
    expect(fWarmth.ok).toBe(true);
    expect(fWarmth.state.gods.player.people!.food).toBe(60); // +10
    expect(fWarmth.state.gods.player.people!.trust).toBe(55); // +5
    expect(fWarmth.state.gods.player.people!.cooperation).toBe(46); // -4 drawback

    const fMetal = dispatch(startGame('fire', true), { type: 'USE_ABILITY', godId: 'player', abilityId: 'f_shape_metal' });
    expect(fMetal.ok).toBe(true);
    expect(fMetal.state.gods.player.people!.knowledge).toBe(62); // +12
    expect(fMetal.state.gods.player.people!.food).toBe(46); // -4 drawback

    const fireState = startGame('fire', true);
    const rival = fireState.godOrder[1];
    const noTarget = dispatch(fireState, { type: 'USE_ABILITY', godId: 'player', abilityId: 'f_burn_barrier' });
    expect(noTarget.ok).toBe(false);
    expect(noTarget.error ?? '').toMatch(/active ward/i);
    const warded = structuredClone(fireState);
    warded.gods[rival].wards = ['s_warn'];
    const noWard = dispatch(fireState, { type: 'USE_ABILITY', godId: 'player', abilityId: 'f_burn_barrier', targetGodId: rival });
    expect(noWard.ok).toBe(false);
    expect(noWard.error ?? '').toMatch(/no active ward/);
    const burn = dispatch(warded, { type: 'USE_ABILITY', godId: 'player', abilityId: 'f_burn_barrier', targetGodId: rival });
    expect(burn.ok).toBe(true);
    expect(burn.state.gods[rival].wards).toEqual([]);
    expect(burn.state.gods.player.people!.trust).toBe(46); // -4 drawback

    // WISDOM
    const sDiscover = dispatch(startGame('wisdom', true), { type: 'USE_ABILITY', godId: 'player', abilityId: 's_discover' });
    expect(sDiscover.ok).toBe(true);
    expect(sDiscover.state.gods.player.people!.knowledge).toBe(64); // +14
    expect(sDiscover.state.gods.player.people!.food).toBe(47); // -3 drawback

    const sRuinState = dispatch(startGame('wisdom', true), { type: 'ADVANCE_TIME', minutes: 24 * 60 }).state;
    const sRuin = dispatch(sRuinState, { type: 'USE_ABILITY', godId: 'player', abilityId: 's_read_ruin' });
    expect(sRuin.ok).toBe(true);
    expect(sRuin.state.gods.player.discoveredClues.length).toBeGreaterThanOrEqual(1);
    expect(sRuin.state.gods.player.people!.cooperation).toBeCloseTo(sRuinState.gods.player.people!.cooperation - 3, 6); // -3 drawback

    const sWarn = dispatch(startGame('wisdom', true), { type: 'USE_ABILITY', godId: 'player', abilityId: 's_warn' });
    expect(sWarn.ok).toBe(true);
    expect(sWarn.state.gods.player.wards).toContain('s_warn');
    expect(sWarn.state.gods.player.people!.cooperation).toBe(60); // +10
    expect(sWarn.state.gods.player.people!.trust).toBe(56); // +6
    expect(sWarn.state.gods.player.people!.knowledge).toBe(47); // -3 drawback

    // Wrong domain is refused.
    const wrong = dispatch(startGame('water', true), { type: 'USE_ABILITY', godId: 'player', abilityId: 'f_warmth' });
    expect(wrong.ok).toBe(false);
  });
});

describe('food, growth and ecology', () => {
  it('grows people when food is above the growth threshold', () => {
    let s = startGame('water', true, 42);
    const p0 = structuredClone(s.gods.player.people!);
    expect(p0.ageDirection).toBe('grow');
    s = dispatch(s, { type: 'ADVANCE_TIME', minutes: 12 * 60 }).state;
    const p = s.gods.player.people!;
    expect(p.population).toBeGreaterThan(p0.population + 5);
    expect(p.food).toBeGreaterThan(p0.food);
  });

  it('shrinks people and trust during a shortage, and says why', () => {
    let s = startGame('water', true, 42);
    s.gods.player.people!.food = 5;
    s = dispatch(s, { type: 'ADVANCE_TIME', minutes: 6 * 60 }).state;
    const p = s.gods.player.people!;
    expect(p.population).toBeLessThan(195);
    expect(p.population).toBeGreaterThanOrEqual(GAME_CONFIG.peoplePopMin);
    expect(p.trust).toBeLessThan(50);
    expect(p.lastReactionReason).toMatch(/Granaries are nearly empty/);
  });

  it('turns crowding overshoot into a crash: population falls, disease rises, producers fall', () => {
    let s = startGame('water', true, 42);
    const p = s.gods.player.people!;
    p.population = 1800;
    p.food = 100;
    p.ageDirection = 'grow';
    p.ecology = { producers: 10, grazers: 46, predators: 34, recyclers: 42, disease: 20 };
    s = dispatch(s, { type: 'ADVANCE_TIME', minutes: 12 * 60 }).state;
    const after = s.gods.player.people!;
    expect(after.population).toBeLessThan(1800);
    expect(after.population).toBeGreaterThanOrEqual(GAME_CONFIG.peoplePopMin);
    expect(after.food).toBeLessThan(30);
    expect(after.ecology.disease).toBeGreaterThan(20);
    expect(after.ecology.producers).toBeLessThan(10);
    expect(after.ecology.producers).toBeGreaterThanOrEqual(0);
  });

  it('does not let food, knowledge or cooperation stick at 100', () => {
    let s = startGame('water', true, 42);
    const p = s.gods.player.people!;
    p.food = 100;
    p.knowledge = 100;
    p.cooperation = 100;
    s = dispatch(s, { type: 'ADVANCE_TIME', minutes: 24 * 60 }).state;
    const after = s.gods.player.people!;
    expect(after.food).toBeLessThan(100);
    expect(after.knowledge).toBeLessThan(100);
    expect(after.cooperation).toBeLessThan(100);
    expect(after.food).toBeGreaterThanOrEqual(0);
    expect(after.knowledge).toBeGreaterThanOrEqual(0);
    expect(after.cooperation).toBeGreaterThanOrEqual(0);
  });

  it('runs a five-part ecology: a flowing river raises producers, crowding raises disease', () => {
    const base = startGame('water', true, 42);
    base.gods.player.people!.ecology = createEcology(false);

    // River vs dry, over 6 hours.
    const dry = structuredClone(base);
    const flowing = structuredClone(base);
    flowing.sites.reed_village.riverRefilled = true;
    const dryAfter = dispatch(dry, { type: 'ADVANCE_TIME', minutes: 6 * 60 }).state.gods.player.people!;
    const flowAfter = dispatch(flowing, { type: 'ADVANCE_TIME', minutes: 6 * 60 }).state.gods.player.people!;
    expect(flowAfter.ecology.producers).toBeGreaterThan(dryAfter.ecology.producers);
    expect(flowAfter.food).toBeGreaterThan(dryAfter.food);

    // Crowded vs sparse, over 12 hours.
    const sparse = structuredClone(base);
    const crowded = structuredClone(base);
    sparse.gods.player.people!.population = 100;
    crowded.gods.player.people!.population = 1800;
    const sparseAfter = dispatch(sparse, { type: 'ADVANCE_TIME', minutes: 12 * 60 }).state.gods.player.people!;
    const crowdedAfter = dispatch(crowded, { type: 'ADVANCE_TIME', minutes: 12 * 60 }).state.gods.player.people!;
    expect(crowdedAfter.ecology.disease).toBeGreaterThan(sparseAfter.ecology.disease);
    expect(crowdedAfter.ecology.producers).toBeLessThan(sparseAfter.ecology.producers);

    // All five fields are numbers and move over a day.
    const start = base.gods.player.people!.ecology;
    const dayAfter = dispatch(structuredClone(base), { type: 'ADVANCE_TIME', minutes: 24 * 60 }).state.gods.player.people!.ecology;
    const keys = ['producers', 'grazers', 'predators', 'recyclers', 'disease'] as const;
    for (const key of keys) {
      expect(Number.isFinite(dayAfter[key])).toBe(true);
      expect(dayAfter[key]).not.toBe(start[key]);
      expect(dayAfter[key]).toBeGreaterThanOrEqual(0);
      expect(dayAfter[key]).toBeLessThanOrEqual(96);
    }
  });
});

describe('absence, protection and leave', () => {
  it('caps absence loss at 25% per Age even during starvation, and never causes extinction', () => {
    let s = startGame('water', true, 42);
    const hid = s.humanGodId;
    s.gods[hid].people!.food = 60;
    s = dispatch(s, { type: 'ADVANCE_TIME', minutes: 47 * 60 }).state;
    const ageStart = s.gods[hid].people!.ageStartPopulation;
    expect(ageStart).toBe(200);
    // Now starve the people while the player stays away.
    s.gods[hid].people!.food = 0;
    s = dispatch(s, { type: 'ADVANCE_TIME', minutes: 6 * 24 * 60 - 47 * 60 }).state;
    const p = s.gods[hid].people!;
    expect(p).not.toBeNull();
    expect(p.population).toBeGreaterThanOrEqual(Math.ceil(ageStart * 0.75));
    expect(p.population).toBeGreaterThanOrEqual(GAME_CONFIG.peoplePopMin);
    expect(p.absencePopLostThisAge).toBeLessThanOrEqual(
      Math.floor(ageStart * GAME_CONFIG.absenceMaxPopLossFractionPerAge),
    );
  });

  it('returns a bonded Orb to hiding after 7 days away', () => {
    let s = startGame('water', true, 42);
    const hid = s.humanGodId;
    const orbId = s.gods[hid].bondedOrbId!;
    s = dispatch(s, { type: 'ADVANCE_TIME', minutes: 8 * 24 * 60 }).state;
    const god = s.gods[hid];
    expect(god.isCreator).toBe(false);
    expect(god.bondedOrbId).toBeNull();
    expect(god.people).toBeNull();
    expect(god.hasRemnantFaith).toBe(true);
    expect(s.orbs[orbId].status).toBe('hidden');
    expect(s.orbs[orbId].holderGodId).toBeNull();
    expect(s.orbs[orbId].carriesSpecies).toBe(true);
  });

  it('keeps the Orb, people and hours during protected leave past 7 days', () => {
    let s = startGame('water', true, 42);
    const hid = s.humanGodId;
    const orbId = s.gods[hid].bondedOrbId!;
    const leave = dispatch(s, { type: 'SCHEDULE_PROTECTED_LEAVE', godId: hid, days: 10 });
    expect(leave.ok).toBe(true);
    s = leave.state;
    s = dispatch(s, { type: 'ADVANCE_TIME', minutes: 9 * 24 * 60 }).state;
    const god = s.gods[hid];
    expect(god.isCreator).toBe(true);
    expect(god.bondedOrbId).toBe(orbId);
    expect(god.people).not.toBeNull();
    expect(god.hoursSinceLastAction).toBeLessThan(48);
    expect(s.orbs[orbId].status).toBe('bonded');
  });

  it('treats Rest, active advances and developer skips as active play, not absence', () => {
    // Rest until Orb Hour.
    let rest = startGame('water', true, 42);
    const rested = dispatch(rest, { type: 'REST_UNTIL_ORB_HOUR' });
    expect(rested.ok).toBe(true);
    rest = rested.state;
    expect(rest.gods.player.hoursSinceLastAction).toBe(0);
    expect(rest.gods.player.isCreator).toBe(true);
    expect(rest.totalMinutes).toBe(GAME_CONFIG.orbHourStartHourUtc * 60);

    // Active vs idle advance while starving.
    const base = startGame('water', true, 42);
    base.gods.player.people!.food = 0;
    const active = dispatch(structuredClone(base), { type: 'ADVANCE_TIME', minutes: 3 * 24 * 60, active: true }).state;
    const idle = dispatch(structuredClone(base), { type: 'ADVANCE_TIME', minutes: 3 * 24 * 60 }).state;
    expect(active.gods.player.hoursSinceLastAction).toBe(0);
    expect(active.gods.player.people!.absencePopLostThisAge).toBe(0);
    expect(active.gods.player.people!.population).toBeLessThan(150);
    expect(idle.gods.player.hoursSinceLastAction).toBe(72);
    expect(idle.gods.player.people!.population).toBeGreaterThanOrEqual(150);
    expect(idle.gods.player.people!.absencePopLostThisAge).toBeLessThanOrEqual(50);

    // Developer skip of 8 days does not count as away.
    const skip = dispatch(startGame('water', true, 42), { type: 'DEV_SKIP', minutes: 8 * 24 * 60 }).state;
    expect(skip.gods.player.isCreator).toBe(true);
    expect(skip.gods.player.bondedOrbId).toBe('orb_1');
    expect(skip.gods.player.people).not.toBeNull();
    expect(skip.gods.player.hoursSinceLastAction).toBe(0);
  });
});

describe('trust, proxy, pacts, late joiners', () => {
  it('makes Hostile people refuse half of a miracle but keep its full drawback', () => {
    const s = startGame('fire', true, 42);
    s.gods.player.people!.trust = 20; // Hostile
    const res = dispatch(s, { type: 'USE_ABILITY', godId: 'player', abilityId: 'f_warmth' });
    expect(res.ok).toBe(true);
    const p = res.state.gods.player.people!;
    expect(p.food).toBeCloseTo(55, 6); // +5 of +10
    expect(p.trust).toBeCloseTo(22.5, 6); // +2.5 of +5
    expect(p.cooperation).toBe(46); // full -4 drawback
    expect(p.lastReactionReason).toMatch(/refuse half of your help/i);
    expect(p.lastReactionReason).toMatch(/drawback still falls/);
    expect(res.events[0].message).toMatch(/Hostile/);
  });

  it('makes Hostile people ignore the Age direction', () => {
    const hostileBase = startGame('water', true, 42);
    hostileBase.gods.player.people!.trust = 20;
    hostileBase.gods.player.people!.ageDirection = 'grow';
    const friendlyBase = structuredClone(hostileBase);
    friendlyBase.gods.player.people!.trust = 50;
    const hostile = dispatch(hostileBase, { type: 'ADVANCE_TIME', minutes: 6 * 60 }).state.gods.player.people!;
    const friendly = dispatch(friendlyBase, { type: 'ADVANCE_TIME', minutes: 6 * 60 }).state.gods.player.people!;
    expect(hostile.lastReactionReason).toMatch(/refuse your Age direction/);
    expect(friendly.lastReactionReason).not.toMatch(/refuse your Age direction/);
    expect(hostile.food).toBeLessThan(friendly.food);
  });

  it('appoints a proxy with a flaw, passes office to the heir, and rejects a proxy at low trust', () => {
    let s = startGame('water', true, 42);
    s.gods.player.aether = 50;
    const app = dispatch(s, {
      type: 'APPOINT_PROXY',
      godId: 'player',
      name: 'Mira the Steady',
      heirName: 'Tomas of the Ford',
      loyalty: 3,
      flaw: 'greedy',
    });
    expect(app.ok).toBe(true);
    s = app.state;
    expect(s.gods.player.aether).toBe(20);
    const proxy = s.gods.player.people!.proxy!;
    expect(proxy.name).toBe('Mira the Steady');
    expect(proxy.heirName).toBe('Tomas of the Ford');
    expect(proxy.flaw).toBe('greedy');
    expect(PROXY_FLAWS.map((f) => f.id)).toContain(proxy.flaw);
    expect(proxy.rejected).toBe(false);

    // Succession after 14 days in office.
    s.gods.player.people!.trust = 60;
    s.gods.player.people!.proxy!.ageDays = 13;
    s = dispatch(s, { type: 'ADVANCE_TIME', minutes: 24 * 60 }).state;
    const p = s.gods.player.people!;
    expect(p.proxy!.name).toBe('Tomas of the Ford');
    expect(p.proxy!.ageDays).toBe(0);
    expect(p.proxy!.heirName).toMatch(/^Heir of Tomas/);
    expect(p.lastReactionReason).toMatch(/passed the office to Tomas of the Ford/);

    // Rejection when trust falls below 25.
    let low = startGame('water', true, 42);
    low.gods.player.aether = 50;
    low = dispatch(low, {
      type: 'APPOINT_PROXY',
      godId: 'player',
      name: 'Mira',
      heirName: 'Tomas',
      loyalty: 3,
      flaw: 'proud',
    }).state;
    expect(low.gods.player.people!.proxy!.flaw).toBe('proud');
    low.gods.player.people!.trust = 20;
    low = dispatch(low, { type: 'ADVANCE_TIME', minutes: 24 * 60 }).state;
    const lp = low.gods.player.people!;
    expect(lp.proxy!.rejected).toBe(true);
    expect(lp.proxy!.rejectionReason ?? '').toMatch(/below 25/);
    expect(lp.proxy!.name).toBe('Mira');
  });

  it('gives each pact clause its own permissions, and leaves and breaks remove the grant', () => {
    let s = startGame('water', true, 42);
    const a = s.godOrder[0];
    const b = s.godOrder[1];
    expect(DEFAULT_OPEN_PERMISSIONS).toEqual(['visit', 'trade']);
    expect(PACT_PERMISSIONS.open_borders).toBe('all');
    expect(hasTerritoryPermission(s, a, b, 'visit')).toBe(true);
    expect(hasTerritoryPermission(s, a, b, 'trade')).toBe(true);
    for (const kind of ['power', 'research', 'settle'] as const) {
      expect(hasTerritoryPermission(s, a, b, kind)).toBe(false);
    }
    expect(hasTerritoryPermission(s, a, a, 'settle')).toBe(true);

    // Aether tithe grants trade only.
    s = dispatch(s, { type: 'PROPOSE_PACT', proposerId: b, targetId: a, clause: 'aether_tithe' }).state;
    const titheId = s.pacts[0].id;
    expect(hasTerritoryPermission(s, a, b, 'research')).toBe(false);
    s = dispatch(s, { type: 'RESPOND_PACT', godId: a, pactId: titheId, accept: true }).state;
    expect(s.pacts.find((p) => p.id === titheId)!.status).toBe('active');
    expect(hasTerritoryPermission(s, a, b, 'trade')).toBe(true);
    expect(hasTerritoryPermission(s, a, b, 'research')).toBe(false);

    // Mutual defense grants visit only.
    s = dispatch(s, { type: 'PROPOSE_PACT', proposerId: a, targetId: b, clause: 'mutual_defense' }).state;
    const defenseId = s.pacts[0].id;
    s = dispatch(s, { type: 'RESPOND_PACT', godId: b, pactId: defenseId, accept: true }).state;
    expect(hasTerritoryPermission(s, a, b, 'visit')).toBe(true);
    expect(hasTerritoryPermission(s, a, b, 'research')).toBe(false);

    // Open borders grants all five.
    s = dispatch(s, { type: 'PROPOSE_PACT', proposerId: a, targetId: b, clause: 'open_borders' }).state;
    const openId = s.pacts[0].id;
    s = dispatch(s, { type: 'RESPOND_PACT', godId: b, pactId: openId, accept: true }).state;
    for (const kind of ['visit', 'power', 'research', 'trade', 'settle'] as const) {
      expect(hasTerritoryPermission(s, a, b, kind)).toBe(true);
    }

    // Leaving cleanly removes the grant.
    const left = dispatch(s, { type: 'LEAVE_PACT', godId: a, pactId: openId });
    expect(left.ok).toBe(true);
    expect(left.state.pacts.find((p) => p.id === openId)!.status).toBe('left');
    expect(hasTerritoryPermission(left.state, a, b, 'research')).toBe(false);

    // Breaking costs Aether and marks the breaker.
    const aetherBefore = s.gods[b].aether;
    const broken = dispatch(s, { type: 'BREAK_PACT', godId: b, pactId: openId });
    expect(broken.ok).toBe(true);
    expect(broken.state.pacts.find((p) => p.id === openId)!.status).toBe('broken');
    expect(hasTerritoryPermission(broken.state, a, b, 'research')).toBe(false);
    expect(broken.state.gods[b].pactsBroken).toBe(1);
    expect(broken.state.gods[b].aether).toBe(aetherBefore - GAME_CONFIG.pactBreakAetherPenalty);
  });

  it('admits a late joiner with 50 Aether, a clue and a 3-day wait before bidding or backing claims', () => {
    let s = startGame('water', false, 42);
    const day = getClockParts(s.totalMinutes).day;
    const admitted = admitLateJoiner(s, { id: 'late1', name: 'Late Lantern', domain: 'wisdom' });
    s = admitted.state;
    expect(admitted.clueOrbId).not.toBeNull();
    expect(s.godOrder).toContain('late1');
    const late = s.gods.late1;
    expect(late.aether).toBe(GAME_CONFIG.lateJoinerAether);
    expect(late.lateJoinerWaitUntilDay).toBe(day + GAME_CONFIG.lateJoinerClaimWaitDays);
    expect(late.discoveredClues).toContain(admitted.clueOrbId);
    expect(s.orbs[admitted.clueOrbId!].clueRevealed).toBe(true);

    s = dispatch(s, { type: 'DEV_START_CONTEST' }).state;
    expect(s.activeContest).not.toBeNull();

    // Blocked as a bidder before Day 4.
    const lateBid = dispatch(s, { type: 'PLACE_BID', godId: 'late1', amount: 10 });
    expect(lateBid.ok).toBe(false);
    expect(lateBid.error ?? '').toMatch(/Late joiners cannot back Orb claims until Day 4/);

    // Blocked as an allied Godling before Day 4.
    const hostId = s.godOrder[1];
    s.gods[hostId].aether = 50;
    s.gods.late1.aether = 50;
    const allyBid = dispatch(s, {
      type: 'PLACE_BID',
      godId: hostId,
      amount: 10,
      alliedGodlingIds: ['late1'],
      alliedAmounts: { late1: 5 },
    });
    expect(allyBid.ok).toBe(false);
    expect(allyBid.error ?? '').toMatch(/joined late and cannot back Orb claims until Day 4/);

    // Allowed once Day 4 arrives.
    s.totalMinutes = 3 * 24 * 60;
    expect(getClockParts(s.totalMinutes).day).toBe(4);
    const laterBid = dispatch(s, { type: 'PLACE_BID', godId: 'late1', amount: 10 });
    expect(laterBid.ok).toBe(true);
    expect(laterBid.state.gods.late1.aether).toBe(40);
  });
});

describe('Orb contests with allies and a Creator helper', () => {
  it('lets 2 allied Godlings and 1 Creator helper back a claim, enforces limits, and bonds the winner', () => {
    let s = startGame('water', false, 42);
    const human = s.humanGodId;
    const g1 = s.godOrder[1];
    const g2 = s.godOrder[2];
    const g3 = s.godOrder[3];
    const helper = s.godOrder[4];
    for (const id of s.godOrder) s.gods[id].aether = 100;
    s.gods[helper].isCreator = true;

    s = dispatch(s, { type: 'DEV_START_CONTEST' }).state;
    const contest = s.activeContest!;
    const claimedOrb = contest.orbId;

    const bid = dispatch(s, {
      type: 'PLACE_BID',
      godId: human,
      amount: 40,
      alliedGodlingIds: [g1, g2],
      alliedAmounts: { [g1]: 20, [g2]: 10 },
      helperCreatorId: helper,
      helperAmount: 20,
    });
    expect(bid.ok).toBe(true);
    s = bid.state;
    expect(s.gods[human].aether).toBe(60);
    expect(s.gods[g1].aether).toBe(80);
    expect(s.gods[g2].aether).toBe(90);
    expect(s.gods[helper].aether).toBe(80);
    const stored = s.activeContest!.bids.find((b) => b.godId === human)!;
    expect(stored.alliedGodlingIds).toEqual([g1, g2]);
    expect(stored.alliedAmounts).toEqual({ [g1]: 20, [g2]: 10 });
    expect(stored.helperCreatorId).toBe(helper);
    expect(stored.helperAmount).toBe(20);

    // An ally can only back one claim.
    const doubleBack = dispatch(s, {
      type: 'PLACE_BID',
      godId: g3,
      amount: 10,
      alliedGodlingIds: [g1],
      alliedAmounts: { [g1]: 5 },
    });
    expect(doubleBack.ok).toBe(false);
    expect(doubleBack.error ?? '').toMatch(/already backs another claim/);

    // A Creator cannot be an allied Godling.
    const creatorAlly = dispatch(s, {
      type: 'PLACE_BID',
      godId: g3,
      amount: 10,
      alliedGodlingIds: [helper],
      alliedAmounts: { [helper]: 5 },
    });
    expect(creatorAlly.ok).toBe(false);
    expect(creatorAlly.error ?? '').toMatch(/Creator and cannot back a claim/);

    // One claim per Creator helper.
    const secondHelper = dispatch(s, {
      type: 'PLACE_BID',
      godId: g3,
      amount: 10,
      helperCreatorId: helper,
      helperAmount: 5,
    });
    expect(secondHelper.ok).toBe(false);
    expect(secondHelper.error ?? '').toMatch(/One Creator helper per claim/);

    // Next round: the helper pool of 20 is already spent for this claim.
    s = dispatch(s, { type: 'ADVANCE_TIME', minutes: 10 }).state;
    expect(s.activeContest!.round).toBe(2);
    const roundTwo = dispatch(s, {
      type: 'PLACE_BID',
      godId: human,
      amount: 5,
      helperCreatorId: helper,
      helperAmount: 10,
    });
    expect(roundTwo.ok).toBe(true);
    s = roundTwo.state;
    expect(s.activeContest!.bids.filter((b) => b.godId === human)[1].helperAmount).toBe(0);
    expect(s.gods[helper].aether).toBe(80);

    // Finish all 3 rounds: the human Godling wins the Orb and bonds it.
    s = dispatch(s, { type: 'ADVANCE_TIME', minutes: 20 }).state;
    expect(s.activeContest).toBeNull();
    expect(s.gods[human].isCreator).toBe(true);
    expect(s.gods[human].bondedOrbId).toBe(claimedOrb);
    expect(s.gods[human].progressionStage).toBe('species_design');
    expect(s.lastContestResult?.winnerGodId).toBe(human);
    // The winning side pays in full: no refunds to the winner or its allies.
    expect(s.gods[g1].aether).toBe(80);
    expect(s.gods[g2].aether).toBe(90);
  });
});

describe('war: stakes, helpers and Godling Orb wars', () => {
  it('applies territory stakes to the actual winner (defender win): loser -3 Food/day, winner +2 Food/day', () => {
    let s = startGame('water', true, 42);
    const att = s.humanGodId;
    const def = s.godOrder.find((id) => id !== att && s.gods[id].domain === 'fire')!;
    s = dispatch(s, { type: 'DEV_MAKE_CREATOR', godId: def }).state;
    s.gods[def].creatorBondedDay = null;
    s.gods[def].lastAttackedDay = -99;
    s.gods[def].aether = 100;
    s.gods[att].aether = 100;
    s.gods[att].creatorBondedDay = null;

    const declared = dispatch(s, { type: 'DECLARE_WAR', attackerId: att, defenderId: def, stake: 'territory' });
    expect(declared.ok).toBe(true);
    s = declared.state;
    expect(s.gods[att].aether).toBe(50);

    // The attacker never bids. The defender auto-defends and wins rounds 1 and 2.
    s = dispatch(s, { type: 'ADVANCE_TIME', minutes: 60 * 60 }).state;
    const war = s.wars[0];
    expect(war.active).toBe(false);
    expect(war.winnerId).toBe(def);
    expect(war.territoryUntilDay ?? 0).toBeGreaterThanOrEqual(4);
    expect(war.rounds[war.rounds.length - 1].note).toMatch(/loses 3 Food\/day and .* gains 2 Food\/day/);

    // Reset both peoples identically, then compare against an identical world without the war.
    for (const id of [att, def]) {
      const p = s.gods[id].people!;
      expect(p).not.toBeNull();
      Object.assign(p, { food: 60, knowledge: 60, cooperation: 60, trust: 60, population: 200 });
      p.ecology = createEcology(false);
    }
    const control = structuredClone(s);
    control.wars = [];
    const minutesToNextDay = 24 * 60 - (s.totalMinutes % (24 * 60));
    s = dispatch(s, { type: 'ADVANCE_TIME', minutes: minutesToNextDay }).state;
    const ctrl = dispatch(control, { type: 'ADVANCE_TIME', minutes: minutesToNextDay }).state;
    expect(s.gods[def].people!.food).toBeCloseTo(ctrl.gods[def].people!.food + 2, 5);
    expect(s.gods[att].people!.food).toBeCloseTo(ctrl.gods[att].people!.food - 3, 5);
  });

  it('applies research stakes and immediate penalties when the attacker wins', () => {
    let s = startGame('water', true, 42);
    const att = s.humanGodId;
    const def = s.godOrder.find((id) => id !== att && s.gods[id].domain === 'fire')!;
    s = dispatch(s, { type: 'DEV_MAKE_CREATOR', godId: def }).state;
    s.gods[def].creatorBondedDay = null;
    s.gods[def].lastAttackedDay = -99;
    s.gods[def].aether = 100;
    s.gods[att].aether = 100;
    s.gods[att].creatorBondedDay = null;

    s = dispatch(s, { type: 'DECLARE_WAR', attackerId: att, defenderId: def, stake: 'research' }).state;
    const warId = s.wars[0].id;

    // Round 1: attacker bids 50 (+10 Water > Fire counter) and wins.
    s.gods[att].aether = 100;
    s = dispatch(s, { type: 'PLACE_WAR_BID', godId: att, warId, amount: 50 }).state;
    s = dispatch(s, { type: 'ADVANCE_TIME', minutes: 48 * 60 }).state;
    expect(s.wars[0].rounds[0].winnerId).toBe(att);
    expect(s.wars[0].active).toBe(true);

    // Round 2: attacker bids again and wins the war 2-0.
    s.gods[att].aether = 100;
    s = dispatch(s, { type: 'PLACE_WAR_BID', godId: att, warId, amount: 50 }).state;
    const control = structuredClone(s);
    control.wars = [];
    s = dispatch(s, { type: 'ADVANCE_TIME', minutes: 12 * 60 }).state;
    const ctrl = dispatch(control, { type: 'ADVANCE_TIME', minutes: 12 * 60 }).state;
    const war = s.wars[0];
    expect(war.active).toBe(false);
    expect(war.winnerId).toBe(att);
    expect(war.researchUntilDay ?? 0).toBeGreaterThanOrEqual(4);
    expect(war.rounds[war.rounds.length - 1].note).toMatch(/loses 3 Knowledge\/day and .* gains 2 Knowledge\/day/);

    // Immediate penalties: loser -8 Knowledge, winner +6 Knowledge.
    expect(s.gods[def].people!.knowledge).toBeCloseTo(ctrl.gods[def].people!.knowledge - 8, 5);
    expect(s.gods[att].people!.knowledge).toBeCloseTo(ctrl.gods[att].people!.knowledge + 6, 5);

    // Daily research effects over the next day.
    for (const id of [att, def]) {
      const p = s.gods[id].people!;
      Object.assign(p, { food: 60, knowledge: 60, cooperation: 60, trust: 60, population: 200 });
      p.ecology = createEcology(false);
    }
    const dayControl = structuredClone(s);
    dayControl.wars = [];
    const minutesToNextDay = 24 * 60 - (s.totalMinutes % (24 * 60));
    s = dispatch(s, { type: 'ADVANCE_TIME', minutes: minutesToNextDay }).state;
    const dayCtrl = dispatch(dayControl, { type: 'ADVANCE_TIME', minutes: minutesToNextDay }).state;
    expect(s.gods[att].people!.knowledge).toBeCloseTo(dayCtrl.gods[att].people!.knowledge + 2, 5);
    expect(s.gods[def].people!.knowledge).toBeCloseTo(dayCtrl.gods[def].people!.knowledge - 3, 5);
  });

  it('runs Godling Orb wars: needs two Godlings, accepts ally bids, and bonds the named beneficiary', () => {
    const base = startGame('water', false, 42);
    const att = base.humanGodId;
    const def = base.godOrder[1]; // Vaelor, fire
    const ally = base.godOrder[2];
    let s = structuredClone(base);
    s = dispatch(s, { type: 'DEV_MAKE_CREATOR', godId: def }).state;
    expect(s.gods[def].isCreator).toBe(true);
    const defOrbId = s.gods[def].bondedOrbId!;
    expect(defOrbId).not.toBeNull();
    s.gods[def].creatorBondedDay = null;
    s.gods[def].lastAttackedDay = -99;
    s.gods[def].aether = 0;
    s.gods[att].aether = 100;

    // A single Godling may not attack for an Orb.
    const solo = dispatch(s, { type: 'DECLARE_WAR', attackerId: att, defenderId: def, stake: 'orb' });
    expect(solo.ok).toBe(false);
    expect(solo.error ?? '').toMatch(/at least two Godlings/);

    // Two Godlings may attack, naming the beneficiary before the war.
    const declared = dispatch(s, {
      type: 'DECLARE_WAR',
      attackerId: att,
      defenderId: def,
      stake: 'orb',
      allyIds: [ally],
      beneficiaryId: ally,
    });
    expect(declared.ok).toBe(true);
    s = declared.state;
    const warId = s.wars[0].id;
    expect(s.wars[0].beneficiaryId).toBe(ally);
    expect(s.wars[0].attackerAllies).toContain(ally);

    // The Godling ally may bid for the side.
    s.gods[ally].aether = 30;
    const allyBid = dispatch(s, { type: 'PLACE_WAR_BID', godId: ally, warId, amount: 10 });
    expect(allyBid.ok).toBe(true);
    s = allyBid.state;
    expect(s.wars[0].pendingA).toBe(10);
    expect(s.gods[ally].aether).toBe(20);

    // Round 1 (+48h notice): the attackers win with the ally's bid.
    s = dispatch(s, { type: 'ADVANCE_TIME', minutes: 48 * 60 }).state;
    expect(s.wars[0].rounds[0].winnerId).toBe(att);
    expect(s.wars[0].active).toBe(true);

    // Round 2 (+12h): the attacker bids and wins the war.
    s.gods[att].aether = 50;
    s = dispatch(s, { type: 'PLACE_WAR_BID', godId: att, warId, amount: 10 }).state;
    s = dispatch(s, { type: 'ADVANCE_TIME', minutes: 12 * 60 }).state;
    const war = s.wars[0];
    expect(war.active).toBe(false);
    expect(war.winnerId).toBe(att);

    // The named beneficiary bonds the Orb; the old holder loses it and becomes a Godling.
    const orb = s.orbs[defOrbId];
    expect(orb.status).toBe('bonded');
    expect(orb.holderGodId).toBe(ally);
    expect(orb.pastHolders.some((h) => h.godId === ally && h.reason === 'Won by a Godling war band.')).toBe(true);
    expect(s.gods[ally].isCreator).toBe(true);
    expect(s.gods[ally].bondedOrbId).toBe(defOrbId);
    expect(s.gods[att].isCreator).toBe(false);
    expect(s.gods[def].isCreator).toBe(false);
    expect(s.gods[def].bondedOrbId).toBeNull();
    expect(s.gods[def].people).toBeNull();
  });

  it('applies a Creator war helper (+20 in a bidding round) declared with the war', () => {
    let s = startGame('water', true, 42);
    const att = s.humanGodId;
    const def = s.godOrder.find((id) => id !== att && s.gods[id].domain === 'fire')!;
    s = dispatch(s, { type: 'DEV_MAKE_CREATOR', godId: def }).state;
    s.gods[def].creatorBondedDay = null;
    s.gods[def].lastAttackedDay = -99;
    s.gods[def].aether = 100;
    const helper = s.godOrder.find((id) => id !== att && id !== def && s.gods[id].domain === 'wisdom')!;
    s = dispatch(s, { type: 'DEV_MAKE_CREATOR', godId: helper }).state;
    s.gods[helper].aether = 100;
    s.gods[att].aether = 100;
    s.gods[att].creatorBondedDay = null;

    const declared = dispatch(s, {
      type: 'DECLARE_WAR',
      attackerId: att,
      defenderId: def,
      stake: 'tribute',
      helperCreatorId: helper,
      helperAmount: 20,
    });
    expect(declared.ok).toBe(true);
    s = declared.state;
    expect(s.gods[helper].aether).toBe(80);
    const warId = s.wars[0].id;
    expect(s.wars[0].attackerHelperId).toBe(helper);
    expect(s.wars[0].attackerHelperAmount).toBe(20);

    s.gods[att].aether = 100;
    s = dispatch(s, { type: 'PLACE_WAR_BID', godId: att, warId, amount: 10 }).state;
    s = dispatch(s, { type: 'ADVANCE_TIME', minutes: 48 * 60 }).state;
    const round = s.wars[0].rounds[0];
    expect(round.attackerBid).toBe(10);
    expect(round.winnerId).toBe(att);
    // 10 bid + 10 Water-over-Fire counter + 20 helper = 40.
    expect(round.attackerEffective).toBe(10 + GAME_CONFIG.domainCounterWarBonus + 20);
    expect(round.attackerEffective).toBe(40);
    expect(round.defenderEffective).toBe(round.defenderBid);
    expect(round.note).toMatch(/helpers \+20/);
  });

  it('lets an outside Creator self-offer as war helper, and allows only one helper per war', () => {
    let s = startGame('water', true, 7);
    const a2 = s.humanGodId;
    const d2 = s.godOrder.find((id) => id !== a2 && s.gods[id].domain === 'fire')!;
    s = dispatch(s, { type: 'DEV_MAKE_CREATOR', godId: d2 }).state;
    s.gods[d2].creatorBondedDay = null;
    s.gods[d2].lastAttackedDay = -99;
    const h2 = s.godOrder.find((id) => id !== a2 && id !== d2 && s.gods[id].domain === 'wisdom')!;
    s = dispatch(s, { type: 'DEV_MAKE_CREATOR', godId: h2 }).state;
    s.gods[h2].aether = 100;
    s.gods[a2].aether = 100;
    const dec = dispatch(s, { type: 'DECLARE_WAR', attackerId: a2, defenderId: d2, stake: 'territory' });
    expect(dec.ok).toBe(true);
    s = dec.state;
    const warId = s.wars[0].id;

    // An unrelated god cannot assign someone else's help.
    const outsider = s.godOrder.find((id) => ![a2, d2, h2].includes(id) && !s.gods[id].isCreator)!;
    const rejected = dispatch(s, {
      type: 'ASSIGN_WAR_HELPER',
      godId: outsider,
      warId,
      side: 'attacker',
      helperCreatorId: h2,
      amount: 10,
    });
    expect(rejected.ok).toBe(false);
    expect(rejected.error ?? '').toMatch(/leader|offering Creator/);

    // The Creator offers help to the defending side.
    const selfOffer = dispatch(s, {
      type: 'ASSIGN_WAR_HELPER',
      godId: h2,
      warId,
      side: 'defender',
      helperCreatorId: h2,
      amount: 15,
    });
    expect(selfOffer.ok).toBe(true);
    expect(selfOffer.state.gods[h2].aether).toBe(85);
    expect(selfOffer.state.wars[0].defenderHelperId).toBe(h2);
    expect(selfOffer.state.wars[0].defenderHelperAmount).toBe(15);

    // A second helper is refused.
    const second = dispatch(selfOffer.state, {
      type: 'ASSIGN_WAR_HELPER',
      godId: a2,
      warId,
      side: 'attacker',
      helperCreatorId: h2,
      amount: 5,
    });
    expect(second.ok).toBe(false);
    expect(second.error ?? '').toMatch(/already has a Creator helper/);
  });
});

describe('floods and wards', () => {
  function findFloodSeed(): number {
    for (let seed = 1; seed <= 400; seed += 1) {
      let s = startGame('water', true, seed);
      s.sites.reed_village.riverRefilled = true;
      s = dispatch(s, { type: 'ADVANCE_TIME', minutes: 24 * 60 }).state;
      if (/river flooded the lower huts/.test(s.gods.player.people!.lastReactionReason)) return seed;
    }
    throw new Error('No flood seed found');
  }

  it('lets a ward block a flood, halve it with a warning, or hit unprotected people', () => {
    const seed = findFloodSeed();

    const make = () => {
      const s = startGame('water', true, seed);
      const p = s.gods.player.people!;
      s.sites.reed_village.riverRefilled = true;
      p.food = 60;
      p.knowledge = 50;
      p.cooperation = 50;
      p.trust = 50;
      p.population = 200;
      p.ageStartPopulation = 200;
      p.ecology = createEcology(false);
      s.gods.player.wards = [];
      s.gods.player.wardExpiresDay = {};
      return s;
    };

    const plainIn = make();
    const wardIn = make();
    wardIn.gods.player.wards = ['w_calm_flood'];
    wardIn.gods.player.wardExpiresDay = { w_calm_flood: 5 };
    const warnIn = make();
    warnIn.gods.player.wards = ['s_warn'];
    warnIn.gods.player.wardExpiresDay = { s_warn: 5 };

    const plain = dispatch(plainIn, { type: 'ADVANCE_TIME', minutes: 24 * 60 }).state;
    const ward = dispatch(wardIn, { type: 'ADVANCE_TIME', minutes: 24 * 60 }).state;
    const warn = dispatch(warnIn, { type: 'ADVANCE_TIME', minutes: 24 * 60 }).state;

    const pp = plain.gods.player.people!;
    const wp = ward.gods.player.people!;
    const np = warn.gods.player.people!;

    // Unprotected: full flood loss and a plain reason.
    expect(pp.lastReactionReason).toMatch(/river flooded the lower huts/);
    expect(pp.lastReactionReason).toMatch(/no ward or warning was ready/);
    expect(plain.gods.player.wards).toEqual([]);

    // Calm a flood: blocks almost all loss, keeps trust, is consumed.
    expect(wp.lastReactionReason).toMatch(/Calm a flood ward held/);
    expect(ward.gods.player.wards).toEqual([]);
    expect(wp.trust).toBeCloseTo(pp.trust + 4, 5); // plain lost 4 trust
    expect(wp.cooperation).toBeCloseTo(pp.cooperation + 3, 5); // plain lost 3 cooperation
    expect(wp.population).toBeCloseTo(pp.population + 1, 5); // plain lost 1 person
    expect(wp.food - pp.food).toBeCloseTo(8 * 1.1 - 1 * 1.1, 5); // fine_hands crisisLossMult = 1.1

    // Warn a people: halves the loss, keeps trust, is consumed.
    expect(np.lastReactionReason).toMatch(/warning sent families uphill/);
    expect(warn.gods.player.wards).toEqual([]);
    expect(np.trust).toBeCloseTo(pp.trust + 4, 5);
    expect(np.cooperation).toBeCloseTo(pp.cooperation + 2, 5); // plain -3 vs warn -1
    expect(np.population).toBeCloseTo(pp.population + 1, 5);
    expect(np.food - pp.food).toBeCloseTo((8 - 4) * 1.1, 5);
    expect(wp.food - np.food).toBeCloseTo((4 - 1) * 1.1, 5);
  });
});

describe('species change reception', () => {
  function ready(trust: number, cooperation: number, pending: SpeciesState['pendingChange']): GameState {
    const s = startGame('water', true, 42);
    const p = s.gods.player.people!;
    p.food = 30;
    p.knowledge = 50;
    p.trust = trust;
    p.cooperation = cooperation;
    p.population = 200;
    p.ageDirection = 'explore';
    p.ecology = createEcology(false);
    s.gods.player.species!.pendingChange = pending;
    s.totalMinutes = 24 * 60 - 20; // 20 minutes before Day 2 begins
    return s;
  }
  const majorChange: SpeciesState['pendingChange'] = {
    kind: 'major',
    targetHabitat: 'coast',
    targetBodyPlan: 'amphibious',
    targetTraits: ['amphibious', 'fine_hands', 'long_life'],
    startedDay: 1,
    completesDay: 2,
  };

  it('welcomes a change with high trust, fears it at middling trust, and splits at low cooperation', () => {
    const run = (trust: number, cooperation: number, pending: SpeciesState['pendingChange']) => {
      const after = dispatch(ready(trust, cooperation, pending), { type: 'ADVANCE_TIME', minutes: 20 }).state.gods.player;
      return after;
    };
    const control = (trust: number, cooperation: number) => run(trust, cooperation, null);

    // Welcomed
    const welcomed = run(70, 50, majorChange);
    const cWelcomed = control(70, 50);
    expect(welcomed.species!.pendingChange).toBeNull();
    expect(welcomed.species!.lastChangeReception).toBe('welcomed');
    expect(welcomed.people!.trust).toBeCloseTo(cWelcomed.people!.trust + 4, 5);
    expect(welcomed.people!.cooperation).toBeCloseTo(cWelcomed.people!.cooperation + 2, 5);
    expect(welcomed.people!.population).toBeCloseTo(cWelcomed.people!.population, 5);
    expect(welcomed.people!.lastReactionReason).toMatch(/welcomes them with lanterns/);
    expect(welcomed.people!.lastReactionReason).not.toBe(cWelcomed.people!.lastReactionReason);

    // Feared
    const feared = run(50, 50, majorChange);
    const cFeared = control(50, 50);
    expect(feared.species!.lastChangeReception).toBe('feared');
    expect(feared.people!.trust).toBeCloseTo(cFeared.people!.trust - 2, 5);
    expect(feared.people!.cooperation).toBeCloseTo(cFeared.people!.cooperation - 2, 5);
    expect(feared.people!.population).toBeCloseTo(cFeared.people!.population, 5);
    expect(feared.people!.lastReactionReason).toMatch(/feared/i);

    // Split: a minority leaves
    const split = run(50, 40, majorChange);
    const cSplit = control(50, 40);
    expect(split.species!.lastChangeReception).toBe('split');
    expect(split.people!.population).toBeCloseTo(cSplit.people!.population - Math.floor(200 * 0.15), 5);
    expect(split.people!.trust).toBeCloseTo(cSplit.people!.trust - 6, 5);
    expect(split.people!.cooperation).toBeCloseTo(cSplit.people!.cooperation - 6, 5);
    expect(split.people!.lastReactionReason).toMatch(/A minority of 30 people rejected the change/);
  });

  it('completes a small change by softening one drawback', () => {
    const small: SpeciesState['pendingChange'] = {
      kind: 'small',
      targetHabitat: 'coast',
      targetBodyPlan: 'amphibious',
      targetTraits: ['amphibious', 'fine_hands', 'long_life'],
      softenedDrawback: 'fine_hands',
      startedDay: 1,
      completesDay: 2,
    };
    const after = dispatch(ready(70, 50, small), { type: 'ADVANCE_TIME', minutes: 20 }).state.gods.player;
    expect(after.species!.softenedDrawbacks).toContain('fine_hands');
    expect(after.species!.traitIds).toEqual(['amphibious', 'fine_hands', 'long_life']);
    expect(after.species!.pendingChange).toBeNull();
    // fine_hands drawback: crisisLossMult 1.10 -> 1.05 when softened.
    const full = getTraitEffects(makeSpecies('coast', ['amphibious', 'fine_hands', 'long_life']));
    const soft = getTraitEffects(after.species!);
    expect(soft.crisisLossMult).toBeCloseTo(1.05, 10);
    expect(soft.crisisLossMult).toBeLessThan(full.crisisLossMult);
  });
});
