import { describe, expect, it } from 'vitest';
import {
  DILEMMAS,
  GAME_CONFIG,
  SITES,
  SPECIES_TRAITS,
  createInitialState,
  dispatch,
  getPlayerView,
  getTrustBand,
} from '../src/rules';

describe('Setup & Initial State', () => {
  it('initializes 8 gods, 20 sites, 4 Orbs, and exact prompt starting values', () => {
    const state = createInitialState({ seed: 42, humanName: 'Test God', humanDomain: 'water', started: true });
    expect(state.godOrder).toHaveLength(GAME_CONFIG.totalGods);
    expect(Object.keys(state.sites)).toHaveLength(20);
    expect(SITES).toHaveLength(20);
    expect(SPECIES_TRAITS).toHaveLength(20);
    expect(DILEMMAS.length).toBeGreaterThanOrEqual(16);
    expect(Object.keys(state.orbs)).toHaveLength(4);

    const p = state.gods.player.people;
    expect(p.population).toBe(200);
    expect(p.food).toBe(50);
    expect(p.knowledge).toBe(50);
    expect(p.cooperation).toBe(50);
    expect(p.trust).toBe(50);
    expect(getTrustBand(p.trust)).toBe('Wary');
  });

  it('produces identical states for the same seed (replayability)', () => {
    const a = createInitialState({ seed: 777, humanName: 'One', humanDomain: 'fire', started: true });
    const b = createInitialState({ seed: 777, humanName: 'One', humanDomain: 'fire', started: true });
    expect(a.orbs).toEqual(b.orbs);
    expect(a.gods.player.activeDilemmaId).toEqual(b.gods.player.activeDilemmaId);
  });
});

describe('Player Visibility Filtering (Stage 2 boundary)', () => {
  it('hides secret bids, hidden Orb siteIds, other gods Aether/Spark, and private messages', () => {
    let state = createInitialState({ seed: 101, started: true });
    state = dispatch(state, { type: 'DEV_START_CONTEST', orbId: 'orb_1' }).state;
    const aiId = state.godOrder.find((id) => !state.gods[id].isHuman)!;
    state = dispatch(state, { type: 'PLACE_BID', godId: aiId, amount: 25 }).state;
    state = dispatch(state, { type: 'PLACE_BID', godId: 'player', amount: 15 }).state;

    const view = getPlayerView(state, 'player');
    expect(view.activeContest?.myBids).toHaveLength(1);
    expect(view.activeContest?.myBids[0].amount).toBe(15);
    expect(view.activeContest?.otherBidCount).toBe(1);

    const hiddenOrb = view.orbs.find((o) => o.status === 'hidden');
    expect(hiddenOrb?.siteId).toBeNull();

    for (const other of view.others) {
      expect(other.aether).toBeNull();
      expect(other.spark).toBeNull();
      expect(other.aiStyle).toBeNull();
    }
  });
});

describe('People, Trust, Income & Absence', () => {
  it('enforces trust bands, grows population when food > 40, and falls when food < 25', () => {
    expect(getTrustBand(34)).toBe('Hostile');
    expect(getTrustBand(35)).toBe('Wary');
    expect(getTrustBand(69)).toBe('Wary');
    expect(getTrustBand(70)).toBe('Devoted');

    let state = createInitialState({ seed: 12, started: true });
    state.gods.player.people.food = 60;
    state = dispatch(state, { type: 'ADVANCE_TIME', minutes: 60 }).state;
    expect(state.gods.player.people.population).toBeGreaterThan(200);

    state.gods.player.people.food = 10;
    const popBefore = state.gods.player.people.population;
    state = dispatch(state, { type: 'ADVANCE_TIME', minutes: 60 }).state;
    expect(state.gods.player.people.population).toBeLessThan(popBefore);
  });

  it('ignores Age direction and omits belief income when Hostile', () => {
    let state = createInitialState({ seed: 15, started: true });
    state.gods.player.people.trust = 20;
    state.gods.player.people.food = 50;
    state.gods.player.people.ageDirection = 'harvest';
    const aetherBefore = state.gods.player.aether;
    state = dispatch(state, { type: 'ADVANCE_TIME', minutes: 60 }).state;
    // Only base passive income (+1), no belief income
    expect(state.gods.player.aether).toBe(aetherBefore + GAME_CONFIG.aetherBaseIncomePerHour);
    expect(state.gods.player.people.food).toBe(50);
  });

  it('caps absence population loss and respects protected leave', () => {
    let state = createInitialState({ seed: 22, started: true });
    state.gods.player.people.food = 30; // neutral food band
    state = dispatch(state, { type: 'SET_PROTECTED_LEAVE', godId: 'player', days: 7 }).state;
    state = dispatch(state, { type: 'ADVANCE_TIME', minutes: 60 * 24 * 6 }).state;
    expect(state.gods.player.people.absencePopLost).toBe(0);

    state = dispatch(state, { type: 'END_PROTECTED_LEAVE', godId: 'player' }).state;
    state = dispatch(state, { type: 'ADVANCE_TIME', minutes: 60 * 24 * 10 }).state;
    const maxCap = Math.floor(GAME_CONFIG.peopleStartPopulation * GAME_CONFIG.absenceMaxPopLossFraction);
    expect(state.gods.player.people.absencePopLost).toBeLessThanOrEqual(maxCap);
  });
});

describe('Orb Contests, Refunds, Ties, Creator & Species', () => {
  it('resolves 3 rounds, refunds 50% to runner-ups, applies finder tie-break, and enforces 7-day wait on release', () => {
    let state = createInitialState({ seed: 303, started: true });
    const aiId = state.godOrder.find((id) => !state.gods[id].isHuman)!;
    // Set player as Finder of orb_1
    state.orbs.orb_1.finderGodId = 'player';
    state = dispatch(state, { type: 'DEV_START_CONTEST', orbId: 'orb_1' }).state;

    // Blocked duplicate bid check
    state = dispatch(state, { type: 'PLACE_BID', godId: 'player', amount: 20 }).state;
    const dup = dispatch(state, { type: 'PLACE_BID', godId: 'player', amount: 20 });
    expect(dup.ok).toBe(false);

    // AI bids 25 (effective 25), player bid 20 + 5 finder bonus = 25 -> tie goes to Finder (player)!
    const aiBefore = state.gods[aiId].aether;
    state = dispatch(state, { type: 'PLACE_BID', godId: aiId, amount: 25 }).state;
    state = dispatch(state, { type: 'ADVANCE_TIME', minutes: 10 }).state;
    expect(state.activeContest?.roundResults[0].winnerGodId).toBe('player');
    expect(state.gods[aiId].aether).toBe(aiBefore - 25 + Math.floor(25 * GAME_CONFIG.runnerUpRefundRate));

    // Advance remaining 2 rounds
    state = dispatch(state, { type: 'ADVANCE_TIME', minutes: 20 }).state;
    expect(state.activeContest).toBeNull();
    expect(state.gods.player.isCreator).toBe(true);
    expect(state.orbs.orb_1.holderGodId).toBe('player');

    // Species designer enforces habitat restrictions
    const badSpecies = dispatch(state, {
      type: 'DESIGN_SPECIES',
      godId: 'player',
      name: 'Dry Fish',
      habitat: 'desert',
      bodyPlan: 'biped',
      traitIds: ['t_gills', 't_echo', 't_choral'], // t_gills is wetland/coast only!
    });
    expect(badSpecies.ok).toBe(false);

    const goodSpecies = dispatch(state, {
      type: 'DESIGN_SPECIES',
      godId: 'player',
      name: 'Reed Striders',
      habitat: 'wetland',
      bodyPlan: 'amphibious',
      traitIds: ['t_gills', 't_echo', 't_choral'],
    });
    expect(goodSpecies.ok).toBe(true);
    state = goodSpecies.state;
    expect(state.gods.player.species.pendingChange).not.toBeNull();

    // Give up Orb -> 7-day wait
    const giveUp = dispatch(state, { type: 'GIVE_UP_ORB', godId: 'player', orbId: 'orb_1' });
    expect(giveUp.ok).toBe(true);
    expect(giveUp.state.gods.player.isCreator).toBe(false);
    expect(giveUp.state.gods.player.creatorCooldownUntilDay).toBe(1 + GAME_CONFIG.creatorCooldownDays);
  });
});

describe('Abilities, Pacts, Transfers & War', () => {
  it('refills the riverbed with Call the Rain and clears empty hut with Deep Spring', () => {
    let state = createInitialState({ seed: 50, humanDomain: 'water', started: true });
    expect(state.sites.reed_village.emptyHutIndex).not.toBeNull();
    state = dispatch(state, { type: 'USE_ABILITY', godId: 'player', abilityId: 'w_rain' }).state;
    expect(state.sites.drying_riverbed.riverRefilled).toBe(true);

    state = dispatch(state, { type: 'USE_ABILITY', godId: 'player', abilityId: 'w_spring' }).state;
    expect(state.sites.reed_village.emptyHutIndex).toBeNull();
  });

  it('enforces daily Aether transfer limits and pact lifecycle', () => {
    let state = createInitialState({ seed: 60, started: true });
    const aiId = state.godOrder.find((id) => !state.gods[id].isHuman)!;
    const tooBig = dispatch(state, { type: 'TRANSFER_AETHER', fromGodId: 'player', toGodId: aiId, amount: 25 });
    expect(tooBig.ok).toBe(false);

    state = dispatch(state, { type: 'PROPOSE_PACT', proposerId: 'player', targetId: aiId, clause: 'non_aggression' }).state;
    const pactId = state.pacts[0].id;
    state = dispatch(state, { type: 'RESPOND_PACT', godId: aiId, pactId, accept: true }).state;
    expect(state.pacts[0].status).toBe('active');

    // War blocked by truce even after protection days
    state = dispatch(state, { type: 'ADVANCE_TIME', minutes: 60 * 24 * 4 }).state;
    const blockedWar = dispatch(state, { type: 'DECLARE_WAR', attackerId: 'player', defenderId: aiId });
    expect(blockedWar.ok).toBe(false);

    // Break pact applies trust penalty
    const trustBefore = state.gods.player.people.trust;
    state = dispatch(state, { type: 'BREAK_PACT', godId: 'player', pactId }).state;
    expect(state.gods.player.people.trust).toBe(trustBefore - GAME_CONFIG.pactBreakTrustPenalty);
  });

  it('blocks war during new-god protection and resolves 3-round war cleanly', () => {
    let state = createInitialState({ seed: 70, started: true });
    const aiId = state.godOrder.find((id) => !state.gods[id].isHuman)!;
    const early = dispatch(state, { type: 'DECLARE_WAR', attackerId: 'player', defenderId: aiId });
    expect(early.ok).toBe(false);

    state = dispatch(state, { type: 'ADVANCE_TIME', minutes: 60 * 24 * 4 }).state;
    state = dispatch(state, { type: 'DECLARE_WAR', attackerId: 'player', defenderId: aiId }).state;
    const warId = state.wars[0].id;
    for (let i = 0; i < 3; i += 1) {
      if (state.wars[0].active) {
        state = dispatch(state, { type: 'RESOLVE_WAR_ROUND', godId: 'player', warId }).state;
      }
    }
    expect(state.wars[0].active).toBe(false);
    expect(state.wars[0].winnerId).not.toBeNull();
  });
});
