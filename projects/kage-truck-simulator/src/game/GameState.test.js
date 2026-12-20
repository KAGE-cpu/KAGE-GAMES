import { describe, expect, it } from 'vitest';
import { canTransition, createGameState, cycleGear, GEAR, isSafeToExit, MODE, transitionMode } from './GameState.js';

describe('game state and transmission rules', () => {
  it('starts on foot with the engine off and neutral selected', () => {
    expect(createGameState()).toMatchObject({ mode: MODE.WALKING, engineOn: false, gear: GEAR.NEUTRAL });
  });

  it('allows the walk-up, enter, drive, stop and exit journey', () => {
    let state = createGameState();
    for (const mode of [MODE.ENTERING, MODE.CABIN, MODE.DRIVING, MODE.CABIN, MODE.EXITING, MODE.WALKING]) {
      expect(canTransition(state.mode, mode)).toBe(true);
      state = transitionMode(state, mode);
      expect(state.mode).toBe(mode);
    }
  });

  it('rejects unsupported mode transitions', () => {
    expect(() => transitionMode(createGameState(), MODE.DRIVING)).toThrow(/Invalid game mode transition/);
  });

  it('only allows exiting within the stopped-speed tolerance', () => {
    expect(isSafeToExit(0.18)).toBe(true);
    expect(isSafeToExit(-0.18)).toBe(true);
    expect(isSafeToExit(0.181)).toBe(false);
    expect(isSafeToExit(-0.4)).toBe(false);
    expect(isSafeToExit(Number.NaN)).toBe(false);
  });

  it('cycles neutral, drive, reverse and back to neutral', () => {
    expect(cycleGear(GEAR.NEUTRAL)).toBe(GEAR.DRIVE);
    expect(cycleGear(GEAR.DRIVE)).toBe(GEAR.REVERSE);
    expect(cycleGear(GEAR.REVERSE)).toBe(GEAR.NEUTRAL);
  });
});
