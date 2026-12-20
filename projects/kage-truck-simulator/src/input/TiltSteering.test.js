import { afterEach, describe, expect, it, vi } from 'vitest';
import { TiltSteering } from './TiltSteering.js';

const originalWindow = globalThis.window;
const originalLocation = globalThis.location;

afterEach(() => {
  if (originalWindow === undefined) delete globalThis.window;
  else globalThis.window = originalWindow;
  if (originalLocation === undefined) delete globalThis.location;
  else globalThis.location = originalLocation;
  vi.restoreAllMocks();
});

function makeSensorEnvironment(requestPermission = undefined) {
  const listeners = new Map();
  class DeviceOrientationEventMock {}
  if (requestPermission) DeviceOrientationEventMock.requestPermission = requestPermission;
  globalThis.location = { hostname: 'localhost' };
  globalThis.window = {
    isSecureContext: true,
    DeviceOrientationEvent: DeviceOrientationEventMock,
    addEventListener: vi.fn((type, callback) => listeners.set(type, callback)),
    removeEventListener: vi.fn((type, callback) => {
      if (listeners.get(type) === callback) listeners.delete(type);
    }),
  };
  return listeners;
}

describe('tilt steering permission and calibration', () => {
  it('waits for real sensor data, calibrates the neutral angle, then smooths steering', async () => {
    const listeners = makeSensorEnvironment();
    const onStatus = vi.fn();
    const steering = new TiltSteering({ onStatus });

    expect(await steering.enableFromGesture()).toBe(true);
    expect(steering.status).toBe('WAITING FOR SENSOR');
    expect(window.addEventListener).toHaveBeenCalledWith('deviceorientation', expect.any(Function), { passive: true });

    listeners.get('deviceorientation')({ gamma: 8 });
    expect(steering.status).toBe('CALIBRATE TILT');
    expect(steering.calibrate()).toBe(true);
    expect(steering.status).toBe('TILT READY');

    listeners.get('deviceorientation')({ gamma: 18 });
    expect(steering.update(0.1)).toBeGreaterThan(0);
    expect(onStatus).toHaveBeenLastCalledWith('Steering centre saved. Tilt left or right to steer.');
    steering.dispose();
    expect(window.removeEventListener).toHaveBeenCalledWith('deviceorientation', expect.any(Function));
  });

  it('keeps touch steering available when the device denies tilt permission', async () => {
    makeSensorEnvironment(async () => 'denied');
    const onStatus = vi.fn();
    const steering = new TiltSteering({ onStatus });

    expect(await steering.enableFromGesture()).toBe(false);
    expect(steering.enabled).toBe(false);
    expect(steering.status).toBe('TOUCH STEER');
    expect(window.addEventListener).not.toHaveBeenCalled();
    expect(onStatus).toHaveBeenCalledWith('Tilt permission was not granted. Touch steering is ready.');
  });

  it('refuses sensor access outside HTTPS or localhost', async () => {
    makeSensorEnvironment();
    window.isSecureContext = false;
    globalThis.location.hostname = 'simulator.example';
    const onStatus = vi.fn();
    const steering = new TiltSteering({ onStatus });

    expect(await steering.enableFromGesture()).toBe(false);
    expect(window.addEventListener).not.toHaveBeenCalled();
    expect(onStatus).toHaveBeenCalledWith('Tilt needs a secure HTTPS page. Touch steering remains available.');
  });
});
