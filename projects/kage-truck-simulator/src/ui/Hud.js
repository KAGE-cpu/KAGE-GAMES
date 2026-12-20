import { bindHoldControls } from '../input/TouchControls.js';

const icon = {
  play: '<path d="M8 5v14l11-7z"/>',
  enter: '<path d="M4 12h12m-5-5 5 5-5 5M20 4v16"/>',
  engine: '<path d="M3 11h3l2-4h7l2 4h2v7H6l-3-3zM8 7V4h7v3M9 14h.01M14 14h.01"/>',
  camera: '<path d="M4 7h3l1.5-2h7L17 7h3a1 1 0 0 1 1 1v10H3V8a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',
  wheel: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.5"/><path d="M5 7.5 10 10m9-2.5L14 10m-2 4.5V20"/>',
  door: '<path d="M4 20V6l8-3 8 3v14M8 20v-8h8v8M4 9h16"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-1.8 1.8-.07-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1.03 1.55V20h-2.55v-.1a1.7 1.7 0 0 0-1.03-1.55 1.7 1.7 0 0 0-1.88.34l-.07.06-1.8-1.8.06-.06A1.7 1.7 0 0 0 8.1 15a1.7 1.7 0 0 0-1.55-1.03H6v-2.55h.55A1.7 1.7 0 0 0 8.1 10a1.7 1.7 0 0 0-.34-1.88L7.7 8.06l1.8-1.8.07.06a1.7 1.7 0 0 0 1.88.34 1.7 1.7 0 0 0 1.03-1.55V5h2.55v.1a1.7 1.7 0 0 0 1.03 1.55 1.7 1.7 0 0 0 1.88-.34l.07-.06 1.8 1.8-.06.06A1.7 1.7 0 0 0 19.4 10a1.7 1.7 0 0 0 1.55 1.03h.05v2.55h-.05A1.7 1.7 0 0 0 19.4 15z"/>',
  sound: '<path d="M4 10v4h3l5 4V6l-5 4zM16 9a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10"/>',
  exit: '<path d="M10 4H4v16h6M14 8l4 4-4 4m4-4H8"/>',
  brake: '<path d="M6 5h12l2 3v8l-2 3H6l-2-3V8zM12 9v4m0 3h.01"/>',
  pause: '<path d="M8 6v12M16 6v12"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
};

function svg(name) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${icon[name] || icon.wheel}</svg>`;
}

function actionButton(action, name, label, cls = '') {
  return `<button class="rail-button ${cls}" type="button" data-action="${action}" aria-label="${label}">${svg(name)}<span>${label}</span><b class="button-state"></b></button>`;
}

export class Hud {
  constructor(root, input, onAction) {
    this.root = root;
    this.input = input;
    this.onAction = onAction;
    this.touchDisposer = null;
    this.lastUiUpdate = 0;
    root.innerHTML = `
      <div class="top-ui safe-top">
        <div class="brand-lockup" aria-label="KAGE Games Studio">
          <span class="brand-slash" aria-hidden="true"></span>
          <strong>KAGE</strong><em>影</em>
          <small>GAMES STUDIO · TRUCK DIVISION</small>
        </div>
        <nav class="command-rail" aria-label="Truck actions">
          ${actionButton('enter', 'enter', 'ENTER TRUCK', 'rail-primary')}
          ${actionButton('engine', 'engine', 'START ENGINE')}
          ${actionButton('drive', 'wheel', 'DRIVE')}
          ${actionButton('camera', 'camera', 'INTERIOR VIEW')}
          ${actionButton('garageDoor', 'door', 'OPEN GARAGE')}
          ${actionButton('exit', 'exit', 'EXIT TRUCK')}
        </nav>
      </div>

      <div class="telemetry glass-panel safe-top" aria-label="Vehicle telemetry">
        <div class="speed-readout"><strong data-speed>00</strong><span>KM/H</span></div>
        <div class="gear-readout"><span data-gear>N</span><small>GEAR</small></div>
        <div class="telemetry-divider"></div>
        <div class="rpm-readout"><span data-rpm>0000</span><small>RPM</small></div>
        <div class="engine-indicator"><i data-engine-dot></i><span data-engine-state>ENGINE OFF</span></div>
      </div>

      <div class="scene-caption" aria-live="polite">
        <span class="live-dot"></span><span data-mode>WALK · SERVICE BAY</span>
        <span class="caption-divider"></span><span data-message>Approach the driver's door to enter</span>
      </div>

      <div class="camera-previews" aria-label="Live camera previews">
        <section class="preview-frame preview-interior" aria-label="Live interior camera">
          <div class="preview-caption">${svg('camera')}<span>INTERIOR CAMERA</span><b data-interior-state>POWERTRAIN OFF</b></div>
          <div class="preview-bottom"><span>DRIVER SEAT · CAB OVER</span><span>KAGE 影</span></div>
          <button class="preview-focus" type="button" data-action="interiorFocus" aria-label="View interior camera"></button>
        </section>
        <section class="preview-frame preview-road" aria-label="Live exterior follow camera">
          <div class="preview-caption">${svg('wheel')}<span data-road-label>TILT TO DRIVE</span><b data-speed-mini>0 KM/H</b></div>
          <div class="preview-bottom"><span data-location>GARAGE · NORTH EXIT</span><span data-route>ROUTE 01</span></div>
          <div class="steering-controls" aria-label="Touch steering">
            <button class="drive-control steer-control" type="button" data-hold="left" aria-label="Steer left">‹</button>
            <button class="drive-control steer-control" type="button" data-hold="right" aria-label="Steer right">›</button>
          </div>
          <div class="pedal-controls" aria-label="Accelerator and brake">
            <button class="drive-control brake-control" type="button" data-hold="brake"><span>▤</span><small>BRAKE</small></button>
            <button class="drive-control accelerator-control" type="button" data-hold="throttle"><span>Ⅱ</span><small>THROTTLE</small></button>
          </div>
          <div class="gear-selector" role="group" aria-label="Select driving gear">
            <button type="button" data-gear="R" aria-label="Reverse gear">R</button>
            <button type="button" data-gear="N" aria-label="Neutral gear">N</button>
            <button type="button" data-gear="D" aria-label="Drive gear">D</button>
          </div>
          <button class="mini-camera" type="button" data-action="camera" aria-label="Switch camera">${svg('camera')}</button>
          <button class="mini-menu" type="button" data-action="settings" aria-label="Open controls and settings">${svg('settings')}</button>
        </section>
      </div>

      <div class="right-quick-actions" aria-label="Quick controls">
        <button type="button" data-action="tilt" title="Enable tilt steering">${svg('wheel')}<span>TILT</span></button>
        <button type="button" data-action="calibrateTilt" title="Calibrate the steering centre">◎<span>ZERO</span></button>
        <button type="button" data-action="settings" title="Controls and settings">${svg('settings')}</button>
      </div>

      <div class="settings-backdrop" data-settings-backdrop hidden>
        <section class="settings-card glass-panel" role="dialog" aria-modal="true" aria-labelledby="settings-title">
          <header><div><span class="eyebrow">KAGE DRIVER ASSIST</span><h2 id="settings-title">Controls & setup</h2></div><button type="button" data-action="settings" class="settings-close" aria-label="Close settings">${svg('close')}</button></header>
          <div class="setting-row sensor-row"><div><strong>Tilt steering</strong><small data-sensor-status>Touch steering is ready.</small></div><button type="button" data-action="tilt" class="outline-action">ENABLE</button></div>
          <div class="setting-row"><div><strong>Steering centre</strong><small>Hold the phone level before calibrating.</small></div><button type="button" data-action="calibrateTilt" class="outline-action">CALIBRATE</button></div>
          <label class="range-row"><span>Steering sensitivity</span><input type="range" min="0.025" max="0.11" step="0.005" value="0.055" data-sensitivity><b data-sensitivity-value>55%</b></label>
          <label class="range-row"><span>Audio level</span><input type="range" min="0" max="1" step="0.05" value="0.68" data-volume><b data-volume-value>68%</b></label>
          <div class="setting-footer"><button type="button" data-action="mute" class="outline-action">MUTE AUDIO</button><span>WASD / ARROWS · E ENTER · C CAMERA · G DOOR</span></div>
        </section>
      </div>
      <div class="toast" role="status" aria-live="polite" hidden></div>
    `;

    this.speed = root.querySelector('[data-speed]');
    this.speedMini = root.querySelector('[data-speed-mini]');
    this.gear = root.querySelector('.gear-readout [data-gear]');
    this.rpm = root.querySelector('[data-rpm]');
    this.engineState = root.querySelector('[data-engine-state]');
    this.engineDot = root.querySelector('[data-engine-dot]');
    this.mode = root.querySelector('[data-mode]');
    this.message = root.querySelector('[data-message]');
    this.interiorState = root.querySelector('[data-interior-state]');
    this.roadLabel = root.querySelector('[data-road-label]');
    this.location = root.querySelector('[data-location]');
    this.sensorStatus = root.querySelector('[data-sensor-status]');
    this.settingsBackdrop = root.querySelector('[data-settings-backdrop]');
    this.toast = root.querySelector('.toast');
    this.enterButton = root.querySelector('[data-action="enter"]');
    this.engineButton = root.querySelector('[data-action="engine"]');
    this.driveButton = root.querySelector('[data-action="drive"]');
    this.exitButton = root.querySelector('[data-action="exit"]');
    this.cameraButtons = root.querySelectorAll('[data-action="camera"], [data-action="interiorFocus"]');
    this.doorButton = root.querySelector('[data-action="garageDoor"]');
    this.gearButtons = root.querySelectorAll('.gear-selector button[data-gear]');
    this.bindEvents();
    this.touchDisposer = bindHoldControls(root, input);
  }

  bindEvents() {
    this.handleClick = (event) => {
      const gearButton = event.target.closest('button[data-gear]');
      if (gearButton) {
        event.preventDefault();
        this.onAction('selectGear', gearButton.dataset.gear);
        return;
      }
      const actionButton = event.target.closest('[data-action]');
      if (!actionButton || actionButton.disabled) return;
      event.preventDefault();
      this.onAction(actionButton.dataset.action);
    };
    this.handleRange = (event) => {
      const inputElement = event.target;
      if (inputElement.matches('[data-volume]')) {
        this.root.querySelector('[data-volume-value]').textContent = `${Math.round(Number(inputElement.value) * 100)}%`;
        this.onAction('volume', Number(inputElement.value));
      } else if (inputElement.matches('[data-sensitivity]')) {
        this.root.querySelector('[data-sensitivity-value]').textContent = `${Math.round(Number(inputElement.value) * 1000)}%`;
        this.onAction('sensitivity', Number(inputElement.value));
      }
    };
    this.root.addEventListener('click', this.handleClick);
    this.root.addEventListener('input', this.handleRange);
  }

  update(data, force = false) {
    const now = performance.now();
    if (!force && now - this.lastUiUpdate < 90) return;
    this.lastUiUpdate = now;
    const speed = Math.round(Math.abs(data.speedKmh || 0));
    this.speed.textContent = String(speed).padStart(2, '0');
    this.speedMini.textContent = `${speed} KM/H`;
    this.gear.textContent = data.gear || 'N';
    this.rpm.textContent = String(Math.round(data.rpm || 0)).padStart(4, '0');
    this.engineState.textContent = data.engineOn ? (data.mode === 'driving' ? 'POWERTRAIN LIVE' : 'ENGINE IDLING') : 'ENGINE OFF';
    this.engineDot.classList.toggle('is-on', data.engineOn);
    this.mode.textContent = data.modeLabel;
    this.message.textContent = data.message;
    this.interiorState.textContent = data.engineOn ? 'DASHBOARD ACTIVE' : 'POWERTRAIN OFF';
    const onFoot = data.mode === 'walking';
    this.roadLabel.textContent = onFoot ? 'WALK CONTROLS' : data.tiltActive ? 'TILT STEERING' : 'TOUCH STEERING';
    this.root.querySelector('[data-hold="throttle"] small').textContent = onFoot ? 'WALK' : 'THROTTLE';
    this.root.querySelector('[data-hold="brake"] small').textContent = onFoot ? 'BACK' : 'BRAKE';
    this.location.textContent = data.outside ? 'NORTH SERVICE ROAD' : 'GARAGE · NORTH EXIT';
    this.sensorStatus.textContent = data.sensorStatus;

    this.enterButton.disabled = data.mode !== 'walking' || !data.nearDriverDoor;
    this.enterButton.querySelector('span').textContent = data.mode === 'walking'
      ? data.nearDriverDoor ? 'ENTER TRUCK' : 'APPROACH DRIVER DOOR'
      : data.mode === 'entering' ? 'ENTERING CAB…' : 'TRUCK OCCUPIED';
    this.engineButton.disabled = !['cabin', 'driving'].includes(data.mode);
    this.engineButton.querySelector('span').textContent = data.engineOn ? 'STOP ENGINE' : 'START ENGINE';
    this.engineButton.classList.toggle('is-running', data.engineOn);
    this.driveButton.disabled = !data.engineOn || !['cabin', 'driving'].includes(data.mode);
    this.driveButton.querySelector('span').textContent = data.mode === 'driving' ? 'DRIVING' : 'SELECT DRIVE';
    this.exitButton.disabled = !['cabin', 'driving'].includes(data.mode);
    this.gearButtons.forEach((button) => {
      const isSeated = ['cabin', 'driving'].includes(data.mode);
      button.disabled = !isSeated || (!data.engineOn && button.dataset.gear !== 'N');
    });
    this.doorButton.querySelector('span').textContent = data.doorProgress < 0.98 && data.doorOpen
      ? 'OPENING GARAGE…'
      : data.doorOpen ? 'CLOSE GARAGE' : 'OPEN GARAGE';
    this.doorButton.classList.toggle('is-active', data.doorOpen);
    this.cameraButtons.forEach((button) => {
      const label = data.camera === 'interior' ? 'EXTERIOR VIEW' : 'INTERIOR VIEW';
      if (button.matches('.rail-button')) button.querySelector('span').textContent = label;
    });
    this.gearButtons.forEach((button) => {
      button.classList.toggle('is-selected', button.dataset.gear === data.gear);
      button.hidden = !['cabin', 'driving'].includes(data.mode);
    });
    this.root.classList.toggle('is-driving', data.mode === 'driving');
    this.root.classList.toggle('is-seated', data.mode === 'cabin' || data.mode === 'driving');
    this.settingsBackdrop.hidden = !data.settingsOpen;
    this.root.querySelector('[data-action="mute"]').textContent = data.muted ? 'UNMUTE AUDIO' : 'MUTE AUDIO';
  }

  setSensorStatus(status) {
    if (this.sensorStatus) this.sensorStatus.textContent = status;
  }

  showToast(message, duration = 2500) {
    if (!this.toast) return;
    this.toast.textContent = message;
    this.toast.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { this.toast.hidden = true; }, duration);
  }

  dispose() {
    this.root.removeEventListener('click', this.handleClick);
    this.root.removeEventListener('input', this.handleRange);
    this.touchDisposer?.();
    clearTimeout(this.toastTimer);
  }
}
