export const MODE = Object.freeze({
  WALKING: 'walking',
  ENTERING: 'entering',
  CABIN: 'cabin',
  DRIVING: 'driving',
  EXITING: 'exiting',
});

export const GEAR = Object.freeze({
  REVERSE: 'R',
  NEUTRAL: 'N',
  DRIVE: 'D',
});

export const EXIT_SPEED_LIMIT_MPS = 0.18;

export function isSafeToExit(speedMps) {
  return Number.isFinite(speedMps) && Math.abs(speedMps) <= EXIT_SPEED_LIMIT_MPS;
}

const TRANSITIONS = Object.freeze({
  [MODE.WALKING]: new Set([MODE.ENTERING]),
  [MODE.ENTERING]: new Set([MODE.CABIN, MODE.WALKING]),
  [MODE.CABIN]: new Set([MODE.DRIVING, MODE.EXITING]),
  [MODE.DRIVING]: new Set([MODE.CABIN, MODE.EXITING]),
  [MODE.EXITING]: new Set([MODE.WALKING, MODE.CABIN]),
});

export function createGameState() {
  return {
    mode: MODE.WALKING,
    engineOn: false,
    gear: GEAR.NEUTRAL,
    camera: 'exterior',
    doorOpen: true,
    settingsOpen: false,
    muted: false,
    speedMps: 0,
    rpm: 0,
    throttle: 0,
    brake: 0,
    steer: 0,
    nearDriverDoor: false,
    doorProgress: 1,
  };
}

export function canTransition(from, to) {
  return TRANSITIONS[from]?.has(to) ?? false;
}

export function transitionMode(state, nextMode) {
  if (state.mode === nextMode) return state;
  if (!canTransition(state.mode, nextMode)) {
    throw new Error(`Invalid game mode transition: ${state.mode} -> ${nextMode}`);
  }
  return { ...state, mode: nextMode, modeElapsed: 0 };
}

export function cycleGear(gear) {
  if (gear === GEAR.NEUTRAL) return GEAR.DRIVE;
  if (gear === GEAR.DRIVE) return GEAR.REVERSE;
  return GEAR.NEUTRAL;
}
