import { applyDeadZone, clamp, damp } from '../utils/math.js';

export class TiltSteering {
  constructor({ onStatus = () => {} } = {}) {
    this.onStatus = onStatus;
    this.enabled = false;
    this.available = false;
    this.rawGamma = null;
    this.baseline = null;
    this.value = 0;
    this.sensitivity = 0.055;
    this.deadZone = 0.07;
    this.lastEventAt = 0;
    this.handleOrientation = (event) => this.onOrientation(event);
  }

  async enableFromGesture() {
    if (!window.isSecureContext && location.hostname !== 'localhost') {
      this.onStatus('Tilt needs a secure HTTPS page. Touch steering remains available.');
      return false;
    }

    const orientation = window.DeviceOrientationEvent;
    if (!orientation) {
      this.onStatus('Device tilt is not available here. Use the touch steering buttons.');
      return false;
    }

    try {
      if (typeof orientation.requestPermission === 'function') {
        const permission = await orientation.requestPermission();
        if (permission !== 'granted') {
          this.onStatus('Tilt permission was not granted. Touch steering is ready.');
          return false;
        }
      }
      this.rawGamma = null;
      this.baseline = null;
      this.value = 0;
      this.lastEventAt = 0;
      this.available = false;
      window.addEventListener('deviceorientation', this.handleOrientation, { passive: true });
      this.enabled = true;
      this.onStatus('Tilt enabled. Waiting for sensor data; hold the phone level.');
      return true;
    } catch (error) {
      this.enabled = false;
      this.available = false;
      this.onStatus(`Tilt could not start (${error?.name || 'sensor error'}). Use touch steering.`);
      return false;
    }
  }

  onOrientation(event) {
    if (!Number.isFinite(event.gamma)) return;
    this.rawGamma = event.gamma;
    this.lastEventAt = performance.now();
    this.available = true;
  }

  calibrate() {
    if (!this.enabled || this.rawGamma === null) {
      this.onStatus('Tilt data has not arrived yet. Check sensor permission, then calibrate again.');
      return false;
    }
    this.baseline = this.rawGamma;
    this.value = 0;
    this.onStatus('Steering centre saved. Tilt left or right to steer.');
    return true;
  }

  setSensitivity(value) {
    this.sensitivity = clamp(Number(value) || 0.055, 0.025, 0.11);
  }

  update(deltaSeconds) {
    const stale = this.lastEventAt === 0 || performance.now() - this.lastEventAt > 900;
    const raw = this.enabled && !stale && this.baseline !== null && this.rawGamma !== null
      ? (this.rawGamma - this.baseline) * this.sensitivity
      : 0;
    this.value = damp(this.value, applyDeadZone(clamp(raw, -1, 1), this.deadZone), 8, deltaSeconds);
    return this.value;
  }

  get status() {
    if (!this.enabled) return 'TOUCH STEER';
    if (!this.available) return 'WAITING FOR SENSOR';
    if (this.baseline === null) return 'CALIBRATE TILT';
    return 'TILT READY';
  }

  dispose() {
    window.removeEventListener('deviceorientation', this.handleOrientation);
    this.enabled = false;
  }
}
