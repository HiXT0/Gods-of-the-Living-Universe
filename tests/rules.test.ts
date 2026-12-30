import { describe, it, expect } from 'vitest';
import {
  GAME_CONFIG,
  SPECIES_TRAITS,
  DOMAIN_COUNTERS,
  ABILITIES,
  DILEMMAS,
  SITE_BY_ID,
  createInitialState,
  dispatch,
  getPlayerView,
  getTrustBand,
  getClockParts,
} from '../src/rules';
import type { GameState } from '../src/rules';

function startGame(domain: 'water' | 'fire' | 'wisdom' = 'water', asCreator = false, seed = 42): GameState {
  const s = createInitialState({ seed });
  return dispatch(s, {
    type: 'START_GAME',
    domain,
    name: asCreator ? 'CreatorTest' : 'GodlingTest',
    seed,
    startAsCreator: asCreator,
  }).state;
}

describe('Plan v7 core rules', () => {
  it('starts Godlings with NO people, NO species, and 50 Aether', () => {
    const s = startGame('water', false);
    const p = s.gods[s.humanGodId];
    expect(p.isCreator).toBe(false);
    expect(p.people).toBeNull();
    expect(p.species).toBeNull();
    expect(p.aether).toBe(50);
    expect(GAME_CONFIG.aetherStart).toBe(50);
    expect(GAME_CONFIG.aetherCap).toBe(100);
    expect(Object.keys(s.gods)).toHaveLength(GAME_CONFIG.totalGods);
  });

  it('gives a Creator starting people (200 pop, 50 food/knowledge/cooperation/trust) when bonded', () => {
    const s = startGame('water', true);
    const p = s.gods[s.humanGodId];
    expect(p.isCreator).toBe(true);
    expect(p.people).not.toBeNull();
    expect(p.people!.population).toBe(200);
    expect(p.people!.food).toBe(50);
    expect(p.people!.knowledge).toBe(50);
    expect(p.people!.cooperation).toBe(50);
    expect(p.people!.trust).toBe(50);
    expect(p.people!.proxy).toBeNull();
    expect(getTrustBand(34)).toBe('Hostile');
    expect(getTrustBand(35)).toBe('Wary');
    expect(getTrustBand(70)).toBe('Devoted');
  });

  it('has exactly the 4 Plan v7 Age directions: explore, grow, learn, defend', () => {
    const s = startGame('water', true);
    for (const dir of ['explore', 'grow', 'learn', 'defend'] as const) {
      const res = dispatch(s, { type: 'SET_AGE_DIRECTION', godId: s.humanGodId, direction: dir });
      expect(res.ok).toBe(true);
      expect(res.state.gods[s.humanGodId].people!.ageDirection).toBe(dir);
    }
  });

  it('sets all 9 domain abilities to cost 20 Aether and implements the 3 domain counters', () => {
    expect(ABILITIES).toHaveLength(9);
    for (const ab of ABILITIES) {
      expect(ab.cost).toBe(20);
    }
    expect(DOMAIN_COUNTERS.water).toBe('fire');
    expect(DOMAIN_COUNTERS.fire).toBe('wisdom');
    expect(DOMAIN_COUNTERS.wisdom).toBe('water');
    expect(GAME_CONFIG.aetherMiracleCost).toBe(20);
    expect(GAME_CONFIG.aetherExploreCost).toBe(10);
    expect(GAME_CONFIG.aetherAppointProxyCost).toBe(30);
    expect(GAME_CONFIG.aetherDeclareWarCost).toBe(50);
  });

  it('starts Orbs empty (0 Spark), max 100, recharges +5/day, small 40, major 80, max 4 traits', () => {
    const s = startGame('water', true);
    const orbId = s.gods[s.humanGodId].bondedOrbId!;
    const orb = s.orbs[orbId];
    expect(orb.spark).toBe(0);
    expect(GAME_CONFIG.sparkMax).toBe(100);
    expect(GAME_CONFIG.sparkRechargePerDay).toBe(5);
    expect(GAME_CONFIG.sparkSmallChangeCost).toBe(40);
    expect(GAME_CONFIG.sparkMajorChangeCost).toBe(80);
    expect(GAME_CONFIG.speciesTraitsInitial).toBe(3);
    expect(GAME_CONFIG.speciesTraitsMax).toBe(4);

    // Advance 1 day -> +5 Spark on bonded Orb
    const afterDay = dispatch(s, { type: 'ADVANCE_TIME', minutes: 1440 }).state;
    expect(afterDay.orbs[orbId].spark).toBe(5);

    // Small change blocked below 40 Spark
    const traitToSoften = afterDay.gods[s.humanGodId].species!.traitIds[0];
    const blockedSmall = dispatch(afterDay, {
      type: 'EVOLVE_SPECIES_SMALL',
      godId: s.humanGodId,
      drawbackTraitId: traitToSoften,
    });
    expect(blockedSmall.ok).toBe(false);

    // Small change succeeds at 40 Spark
    const s40 = structuredClone(afterDay);
    s40.orbs[orbId].spark = 40;
    const okSmall = dispatch(s40, {
      type: 'EVOLVE_SPECIES_SMALL',
      godId: s.humanGodId,
      drawbackTraitId: traitToSoften,
    });
    expect(okSmall.ok).toBe(true);
    expect(okSmall.state.orbs[orbId].spark).toBe(0);
  });

  it('forbids combining Heat lover and Cold lover traits (and enforces 20 traits total)', () => {
    expect(SPECIES_TRAITS).toHaveLength(20);
    const s = startGame('water', true);
    const res = dispatch(s, {
      type: 'DESIGN_SPECIES',
      godId: s.humanGodId,
      name: 'Paradox Kin',
      habitat: 'highland',
      bodyPlan: 'biped',
      traitIds: ['heat_lover', 'cold_lover', 'swift'],
    });
    expect(res.ok).toBe(false);
    expect(res.error ?? '').toMatch(/heat|cold|combin/i);
  });

  it('enforces Plan v7 Aether economy: cap 100, receive limit 20/day, Creator upkeep 5/day', () => {
    const s = startGame('water', false);
    const hid = s.humanGodId;
    const capState = dispatch(s, { type: 'DEV_GRANT_AETHER', godId: hid, amount: 200 }).state;
    expect(capState.gods[hid].aether).toBe(100);

    // Transfer limit 20/day
    const giverId = Object.keys(s.gods).find((id) => id !== hid)!;
    const s2 = structuredClone(s);
    s2.gods[giverId].aether = 80;
    const t1 = dispatch(s2, { type: 'TRANSFER_AETHER', fromGodId: giverId, toGodId: hid, amount: 20 });
    expect(t1.ok).toBe(true);
    const t2 = dispatch(t1.state, { type: 'TRANSFER_AETHER', fromGodId: giverId, toGodId: hid, amount: 1 });
    expect(t2.ok).toBe(false);

    expect(GAME_CONFIG.aetherGodlingAutoPerDay).toBe(6);
    expect(GAME_CONFIG.aetherGodlingDeedsCapPerDay).toBe(4);
    expect(GAME_CONFIG.aetherCreatorAutoPerDay).toBe(12);
    expect(GAME_CONFIG.aetherCreatorBeliefCapPerDay).toBe(8);
    expect(GAME_CONFIG.aetherCreatorPeopleUpkeepPerDay).toBe(5);
  });

  it('enforces Orb contest rules: only Godlings bid, secret bids hidden in PlayerView, 50% refund, 20 finder share', () => {
    let s = startGame('water', false);
    const hid = s.humanGodId;
    s = dispatch(s, { type: 'DEV_START_CONTEST' }).state;
    expect(s.activeContest).not.toBeNull();
    const contest = s.activeContest!;
    const orb = s.orbs[contest.orbId];
    const otherGodId = Object.keys(s.gods).find((id) => id !== hid)!;
    orb.finderGodId = otherGodId;
    s.gods[hid].aether = 60;
    s.gods[otherGodId].aether = 60;
    s.gods[otherGodId].isCreator = false;
    s.gods[otherGodId].bondedOrbId = null;

    s = dispatch(s, { type: 'PLACE_BID', godId: hid, amount: 30 }).state;
    s = dispatch(s, { type: 'PLACE_BID', godId: otherGodId, amount: 20 }).state;

    // Secret bid hiding in PlayerView
    const view = getPlayerView(s, hid);
    expect(view.activeContest?.myBids.some((b) => b.godId === hid && b.amount === 30)).toBe(true);
    expect(view.activeContest?.myBids.some((b) => b.godId === otherGodId)).toBe(false);
    expect(view.activeContest?.otherBidCount).toBeGreaterThanOrEqual(1);

    // Creator cannot bid directly in Orb Hour
    const creatorId = Object.keys(s.gods).find((id) => id !== hid && id !== otherGodId)!;
    s.gods[creatorId].isCreator = true;
    const creatorBid = dispatch(s, { type: 'PLACE_BID', godId: creatorId, amount: 10 });
    expect(creatorBid.ok).toBe(false);

    // Advance 30 minutes to finish all 3 rounds
    const ended = dispatch(s, { type: 'ADVANCE_TIME', minutes: 30 });
    expect(ended.state.activeContest).toBeNull();
    expect(GAME_CONFIG.runnerUpRefundRate).toBe(0.5);
    expect(GAME_CONFIG.losingFinderShare).toBe(20);
    expect(GAME_CONFIG.maxClaimSpendAether).toBe(150);
  });

  it("enforces Creator's draw (<=20 once per Orb per season) and 7-day wait after giving up an Orb", () => {
    const s = startGame('water', true);
    const hid = s.humanGodId;
    const ownOrbId = s.gods[hid].bondedOrbId!;
    const freeOrbId = Object.values(s.orbs).find((o) => o.id !== ownOrbId && o.status !== 'bonded')!.id;
    s.orbs[freeOrbId].spark = 50;
    s.orbs[freeOrbId].siteFound = true; // a Creator must find it first

    // Draw 20 from free Orb into own Orb succeeds once
    const d1 = dispatch(s, { type: 'CREATOR_DRAW_SPARK', godId: hid, orbId: freeOrbId });
    expect(d1.ok).toBe(true);
    expect(d1.state.orbs[freeOrbId].spark).toBe(30);
    expect(d1.state.orbs[ownOrbId].spark).toBe(20);

    // Second draw on same Orb rejected
    const d2 = dispatch(d1.state, { type: 'CREATOR_DRAW_SPARK', godId: hid, orbId: freeOrbId });
    expect(d2.ok).toBe(false);

    // Give up own Orb -> 7-day wait & becomes Godling
    const rel = dispatch(d1.state, { type: 'GIVE_UP_ORB', godId: hid, orbId: ownOrbId });
    expect(rel.ok).toBe(true);
    expect(rel.state.gods[hid].isCreator).toBe(false);
    const { day } = getClockParts(s.totalMinutes);
    expect(rel.state.gods[hid].creatorCooldownUntilDay).toBeGreaterThanOrEqual(day + 7);
  });

  it('enforces war rules: 50 Aether cost, 48h notice, +10 counter bonus, 3-day weakened & Remnant Faith', () => {
    let s = startGame('water', false);
    const hid = s.humanGodId;
    const targetId = Object.keys(s.gods).find((id) => id !== hid)!;
    s.gods[hid].aether = 80;
    s.gods[targetId].domain = 'fire'; // Water counters Fire!
    s.gods[targetId].aether = 80;
    s.gods[targetId].creatorBondedDay = -10;

    const warRes = dispatch(s, { type: 'DECLARE_WAR', attackerId: hid, defenderId: targetId, stake: 'tribute' });
    expect(warRes.ok).toBe(true);
    expect(warRes.state.gods[hid].aether).toBe(30); // 80 - 50
    expect(warRes.state.wars[0].noticeEndsTotalMinutes).toBe(s.totalMinutes + 48 * 60);

    // God in one war cannot be attacked again immediately
    const secondId = Object.keys(s.gods).find((id) => id !== hid && id !== targetId)!;
    const blocked = dispatch(warRes.state, { type: 'DECLARE_WAR', attackerId: secondId, defenderId: targetId, stake: 'tribute' });
    expect(blocked.ok).toBe(false);

    expect(GAME_CONFIG.warDefeatWeakenedDays).toBe(3);
    expect(GAME_CONFIG.remnantFaithAetherPerDay).toBe(3);
    expect(GAME_CONFIG.domainCounterWarBonus).toBe(10);
  });

  it('enforces absence cap (25%/Age) and protected leave (once/season, <=10 days, 48h notice)', () => {
    const s = startGame('water', true);
    const hid = s.humanGodId;

    const clamped = dispatch(s, { type: 'SCHEDULE_PROTECTED_LEAVE', godId: hid, days: 15 });
    expect(clamped.ok).toBe(true);
    const cg = clamped.state.gods[hid];
    expect(cg.protectedLeaveUntilDay! - cg.protectedLeaveScheduledDay!).toBe(GAME_CONFIG.protectedLeaveMaxDays);

    const okLeave = dispatch(s, { type: 'SCHEDULE_PROTECTED_LEAVE', godId: hid, days: 5 });
    expect(okLeave.ok).toBe(true);

    const again = dispatch(okLeave.state, { type: 'SCHEDULE_PROTECTED_LEAVE', godId: hid, days: 2 });
    expect(again.ok).toBe(false);

    // Without leave, absence pop loss capped at 25% per Age
    let noLeave = startGame('water', true);
    // Keep food neutral so this test isolates absence losses rather than starvation.
    // Stop before day 7: at 7 days away the Orb is correctly released and people
    // are stored on the Orb, leaving the former Creator as a Godling with no people.
    noLeave.gods[hid].people!.food = 40;
    noLeave = dispatch(noLeave, { type: 'ADVANCE_TIME', minutes: 6 * 1440 }).state;
    expect(noLeave.gods[hid].people).not.toBeNull();
    expect(noLeave.gods[hid].people!.population).toBeGreaterThanOrEqual(10);
    expect(noLeave.gods[hid].people!.absencePopLostThisAge).toBeLessThanOrEqual(
      Math.floor(200 * GAME_CONFIG.absenceMaxPopLossFractionPerAge)
    );
  });

  it('provides Godling dilemmas (wild life, sites, rival peoples/gods) and Creator dilemmas', () => {
    const godlingDilemmas = DILEMMAS.filter((d) => d.role === 'godling' || d.role === 'any');
    const creatorDilemmas = DILEMMAS.filter((d) => d.role === 'creator' || d.role === 'any');
    expect(godlingDilemmas.some((d) => d.id === 'dg_dry_river')).toBe(true);
    expect(godlingDilemmas.length).toBeGreaterThanOrEqual(4);
    expect(creatorDilemmas.some((d) => d.id === 'dc_dry_river')).toBe(true);
    expect(creatorDilemmas.length).toBeGreaterThanOrEqual(6);
  });

  it('keeps hidden Orb coordinates out of PlayerView', () => {
    const s = startGame('water', false);
    const hid = s.humanGodId;
    const hiddenOrb = Object.values(s.orbs).find((o) => o.status === 'hidden')!;
    hiddenOrb.siteId = 'iron_ridge'; // neither a deep-water nor volcanic site
    const view = getPlayerView(s, hid);
    const vo = view.orbs.find((o) => o.id === hiddenOrb.id)!;
    expect(vo.siteId).toBeNull();
  });

  it('applies Water and Fire passive sensing without exposing those Orbs to other domains', () => {
    const s = startGame('water', false, 777);
    const orb = s.orbs.orb_1;
    const fireGodId = s.godOrder.find((id) => s.gods[id].domain === 'fire')!;
    const wisdomGodId = s.godOrder.find((id) => s.gods[id].domain === 'wisdom')!;

    orb.siteId = 'lantern_shoals';
    expect(SITE_BY_ID[orb.siteId].biome).toBe('water');
    expect(getPlayerView(s, s.humanGodId).orbs.find((item) => item.id === orb.id)?.siteId).toBe('lantern_shoals');
    expect(getPlayerView(s, fireGodId).orbs.find((item) => item.id === orb.id)?.siteId).toBeNull();

    orb.siteId = 'cinder_peak';
    expect(getPlayerView(s, fireGodId).orbs.find((item) => item.id === orb.id)?.siteId).toBe('cinder_peak');
    expect(getPlayerView(s, wisdomGodId).orbs.find((item) => item.id === orb.id)?.siteId).toBeNull();
  });

  it('computes season end after 42 days with Plan v7 titles', () => {
    let s = startGame('water', false);
    s = dispatch(s, { type: 'ADVANCE_TIME', minutes: GAME_CONFIG.seasonDays * 1440 }).state;
    expect(s.seasonEnded).toBe(true);
    expect(Object.keys(s.seasonTitles).length).toBeGreaterThanOrEqual(4);
  });

  it('follows the intended loop: Godling -> explore -> Orb Hour contest -> Creator -> species -> civilization', () => {
    let s = startGame('water', false, 99);
    const hid = s.humanGodId;
    const god = s.gods[hid];

    expect(god.isCreator).toBe(false);
    expect(god.people).toBeNull();
    expect(god.species).toBeNull();
    expect(god.aether).toBe(50);
    expect(god.progressionStage).toBe('godling_explore');
    expect(Object.values(s.orbs).some((orb) => orb.clueDay === 1 && orb.clueRevealed)).toBe(true);

    // A clue alone must not start a contest; a Godling must find the Orb itself.
    s = dispatch(s, { type: 'ADVANCE_TIME', minutes: 18 * 60 }).state;
    expect(s.activeContest).toBeNull();

    const targetOrb = Object.values(s.orbs).find((orb) => orb.status === 'hidden')!;
    const targetSite = s.sites[targetOrb.siteId];
    expect(targetSite.exploredBy).not.toContain(hid);
    const exploration = dispatch(s, {
      type: 'EXPLORE_SITE',
      godId: hid,
      siteId: targetOrb.siteId,
    });
    expect(exploration.ok).toBe(true);
    s = exploration.state;
    expect(s.orbs[targetOrb.id].finderGodId).toBe(hid);

    // The find happened after today's Orb Hour, so the next daily Orb Hour opens it.
    s = dispatch(s, { type: 'ADVANCE_TIME', minutes: 24 * 60 }).state;
    expect(s.activeContest?.orbId).toBe(targetOrb.id);
    expect(s.activeContest?.round).toBe(1);

    const bid = dispatch(s, { type: 'PLACE_BID', godId: hid, amount: 30 });
    expect(bid.ok).toBe(true);
    s = dispatch(bid.state, { type: 'ADVANCE_TIME', minutes: 30 }).state;
    expect(s.gods[hid].isCreator).toBe(true);
    expect(s.gods[hid].progressionStage).toBe('species_design');
    expect(s.gods[hid].people).not.toBeNull();
    expect(s.gods[hid].species!.traitIds).toHaveLength(0);

    const traits = SPECIES_TRAITS
      .filter((trait) => trait.allowedHabitats.length === 0 || trait.allowedHabitats.includes('wetland'))
      .filter((trait) => trait.id !== 'heat_lover' && trait.id !== 'cold_lover')
      .slice(0, 3)
      .map((trait) => trait.id);
    const designed = dispatch(s, {
      type: 'DESIGN_SPECIES',
      godId: hid,
      name: 'Tidekin',
      habitat: 'wetland',
      bodyPlan: 'amphibious',
      traitIds: traits,
    });
    expect(designed.ok).toBe(true);
    expect(designed.state.gods[hid].progressionStage).toBe('early_civilization');
    expect(designed.state.orbs[targetOrb.id].carriesSpecies).toBe(true);
  });

  it('shows Wisdom the next scheduled Orb clue one hour before it becomes public', () => {
    const wisdom = startGame('wisdom', false, 321);
    const water = startGame('water', false, 321);
    const dayTwoOrb = Object.values(wisdom.orbs).find((orb) => orb.clueDay === 2)!;
    const wisdomEarly = dispatch(wisdom, { type: 'ADVANCE_TIME', minutes: 23 * 60 }).state;
    const waterAtSameTime = dispatch(water, { type: 'ADVANCE_TIME', minutes: 23 * 60 }).state;
    expect(getPlayerView(wisdomEarly, wisdom.humanGodId).orbs.find((orb) => orb.id === dayTwoOrb.id)?.clueRevealed).toBe(true);
    expect(getPlayerView(waterAtSameTime, water.humanGodId).orbs.find((orb) => orb.id === dayTwoOrb.id)?.clueRevealed).toBe(false);
    expect(wisdomEarly.orbs[dayTwoOrb.id].clueRevealed).toBe(false);
  });

  it('answers the drought scene: rain refills the valley and resolves the dilemma; wells leave the river dry', () => {
    const rainStart = startGame('water', true, 42);
    expect(rainStart.gods[rainStart.humanGodId].activeDilemmaId).toBe('dc_dry_river');
    const rained = dispatch(rainStart, {
      type: 'USE_ABILITY',
      godId: rainStart.humanGodId,
      abilityId: 'w_rain',
      targetSiteId: 'drying_riverbed',
    });
    expect(rained.ok).toBe(true);
    const afterRain = rained.state.gods[rainStart.humanGodId];
    expect(rained.state.sites.reed_village.riverRefilled).toBe(true);
    expect(rained.state.sites.drying_riverbed.plantsRecovered).toBe(true);
    expect(rained.state.sites.reed_village.emptyHutIndex).toBeNull();
    expect(afterRain.aether).toBe(30);
    expect(afterRain.people!.food).toBe(64);
    expect(afterRain.people!.trust).toBe(56);
    expect(afterRain.people!.knowledge).toBe(47);
    expect(afterRain.dilemmasResolved).toContain('dc_dry_river');
    expect(afterRain.activeDilemmaId).not.toBe('dc_dry_river');

    const wellsStart = startGame('fire', true, 42);
    const wells = dispatch(wellsStart, {
      type: 'RESOLVE_DILEMMA',
      godId: wellsStart.humanGodId,
      dilemmaId: 'dc_dry_river',
      choiceId: 'b',
    });
    expect(wells.ok).toBe(true);
    const afterWells = wells.state.gods[wellsStart.humanGodId];
    expect(wells.state.sites.reed_village.riverRefilled).toBe(false);
    expect(afterWells.people!.food).toBe(58);
    expect(afterWells.people!.knowledge).toBe(56);
    expect(afterWells.people!.trust).toBe(42);
    expect(afterWells.people!.cooperation).toBe(46);
    expect(afterWells.people!.lastReactionReason).toMatch(/promises/i);
  });

  it('does not place Creator Orbs at already explored starter sites', () => {
    const s = startGame('wisdom', false, 123);
    const starterSites = ['reed_village', 'drying_riverbed', 'reed_basin'];
    for (const orb of Object.values(s.orbs)) {
      expect(starterSites).not.toContain(orb.siteId);
    }
  });
});
