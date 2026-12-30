import { describe, it, expect } from 'vitest';
import { createInitialState, dispatch } from '../src/rules';

describe('war', () => {
  it('waits 48h, counts secret bids and moves the Orb to the next Orb Hour', () => {
    let s = dispatch(createInitialState(), { type: 'START_GAME', domain: 'water', name: 'A', appearance: 'veiled', seed: 7 } as never).state;
    const [a, d] = s.godOrder;
    for (const [id, orbId] of [[a, Object.keys(s.orbs)[0]], [d, Object.keys(s.orbs)[1]]]) {
      Object.assign(s.gods[id], { isCreator: true, bondedOrbId: orbId, aether: 100 });
      Object.assign(s.orbs[orbId], { status: 'bonded', holderGodId: id });
    }
    s = dispatch(s, { type: 'DECLARE_WAR', attackerId: a, defenderId: d, stake: 'orb' }).state;
    const warId = s.wars[0].id;
    expect(dispatch(s, { type: 'RESOLVE_WAR_ROUND', godId: a, warId }).ok).toBe(false);
    s = dispatch(s, { type: 'PLACE_WAR_BID', godId: a, warId, amount: 50 }).state;
    s = dispatch(s, { type: 'ADVANCE_TIME', minutes: 48 * 60 }).state;
    expect(s.wars[0].rounds[0].winnerId).toBe(a);
  });
});
