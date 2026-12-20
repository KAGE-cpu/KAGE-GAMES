import * as THREE from 'three';
import { FIXED_STEP } from '../physics/constants.js';
import { VehicleDynamics } from '../physics/VehicleDynamics.js';
import { PlayerController } from '../physics/PlayerController.js';
import { KageTruck } from '../models/KageTruck.js';
import { createGarageWorld } from '../world/GarageWorld.js';
import { CameraRig } from '../world/CameraRig.js';
import { setRendererQuality } from '../world/Lighting.js';
import { EngineAudio } from '../audio/EngineAudio.js';
import { InputController } from '../input/InputController.js';
import { TiltSteering } from '../input/TiltSteering.js';
import { Hud } from '../ui/Hud.js';
import { createGameState, GEAR, MODE, cycleGear, isSafeToExit, transitionMode } from './GameState.js';
import { clamp, damp } from '../utils/math.js';

const PLAYER_DOOR_LOCAL = new THREE.Vector3(0.3, 0.25, -1.82);
const PLAYER_EXIT_LOCAL = new THREE.Vector3(0.2, -0.5, -2.15);
const MAX_CATCH_UP_STEPS = 6;
const MAX_FRAME_DELTA = FIXED_STEP * MAX_CATCH_UP_STEPS;

export class Game {
  constructor({ canvas, hudRoot, loadingStatus }) {
    this.canvas = canvas;
    this.hudRoot = hudRoot;
    this.loadingStatus = loadingStatus;
    this.state = createGameState();
    this.scene = new THREE.Scene();
    this.renderer = null;
    this.physics = null;
    this.world = null;
    this.vehicle = null;
    this.player = null;
    this.truck = null;
    this.garage = null;
    this.cameraRig = new CameraRig();
    this.input = new InputController(canvas);
    this.hud = new Hud(hudRoot, this.input, (action, value) => this.handleAction(action, value));
    this.tilt = new TiltSteering({ onStatus: (status) => this.hud.setSensorStatus(status) });
    this.audio = new EngineAudio({ onStatus: (status) => this.hud.showToast(status, 1700) });
    this.lastFrame = 0;
    this.accumulator = 0;
    this.uiTimer = 0;
    this.transitionTimer = 0;
    this.doorProximity = false;
    this.started = false;
    this.disposed = false;
    this.renderQuality = null;
    this.lastTelemetry = null;
    this.frameId = 0;
    this.resizeObserver = null;
    this.handleResize = () => this.resize();
    this.handleVisibility = () => this.onVisibilityChange();
    this.handleBlur = () => this.input.setEnabled(false);
    this.handleFocus = () => this.input.setEnabled(true);
    this.scratchDoorPosition = new THREE.Vector3();
    this.scratchWorldOffset = new THREE.Vector3();
    this.scratchQuaternion = new THREE.Quaternion();
    this.clusterUpdateTimer = 0;
  }

  async start() {
    if (this.started) return;
    this.started = true;
    window.addEventListener('resize', this.handleResize, { passive: true });
    window.addEventListener('orientationchange', this.handleResize, { passive: true });
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('focus', this.handleFocus);
    document.addEventListener('visibilitychange', this.handleVisibility);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.handleResize);
      this.resizeObserver.observe(this.canvas);
    }
    this.setLoading('Initializing WebGL renderer…');
    this.createRenderer();
    this.resize();

    this.setLoading('Loading Rapier physics…');
    const { createPhysicsWorld } = await import('../physics/PhysicsWorld.js');
    this.physics = await createPhysicsWorld();
    this.world = this.physics.world;

    this.setLoading('Building garage, road and lighting…');
    this.garage = createGarageWorld(this.scene, this.renderer, this.physics);
    this.vehicle = new VehicleDynamics(this.world, this.physics.R);
    this.truck = new KageTruck(this.scene);
    this.player = new PlayerController(this.world, this.physics.R, { x: 4.5, y: 1.05, z: -6.2 });
    this.player.yaw = 2.51;
    this.truck.syncBody(this.vehicle.telemetry());
    this.truck.updateSteering(0, this.vehicle.wheelRotation);
    this.state.doorProgress = this.garage.door.open;

    this.hud.update(this.getHudState(), true);
    this.setLoading('KAGE 6×4 · service bay ready');
    this.resize();
    this.lastFrame = performance.now();
    this.frameId = requestAnimationFrame((time) => this.frame(time));
  }

  createRenderer() {
    const coarse = matchMedia('(pointer: coarse)').matches;
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: !coarse && window.innerWidth > 760,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false,
      depth: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setClearColor(0x07101d, 1);
  }

  setLoading(message) {
    if (this.loadingStatus) this.loadingStatus.textContent = message;
  }

  resize() {
    if (!this.renderer) return;
    const bounds = this.canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(bounds.width));
    const height = Math.max(1, Math.round(bounds.height));
    this.renderQuality = setRendererQuality(this.renderer, width, height);
    this.cameraRig.resize(width, height, this.getCameraAspects(width, height));
  }

  getCameraAspects(width, height) {
    const interior = this.hudRoot.querySelector('.preview-interior')?.getBoundingClientRect();
    const road = this.hudRoot.querySelector('.preview-road')?.getBoundingClientRect();
    const previews = this.hudRoot.querySelector('.camera-previews')?.getBoundingClientRect();
    const heroHeight = Math.max(1, previews ? height - previews.height : height * 0.6);
    return {
      hero: width / heroHeight,
      interior: interior ? interior.width / Math.max(1, interior.height) : 16 / 9,
      chase: road ? road.width / Math.max(1, road.height) : 16 / 9,
    };
  }

  async handleAction(action, value) {
    if (this.disposed) return;
    try {
      switch (action) {
        case 'enter':
          this.enterTruck();
          break;
        case 'enterExit':
          if (this.state.mode === MODE.WALKING) this.enterTruck();
          else this.exitTruck();
          break;
        case 'exit':
          this.exitTruck();
          break;
        case 'engine':
          await this.toggleEngine();
          break;
        case 'drive':
          await this.driveForward();
          break;
        case 'selectGear':
          this.selectGear(value);
          break;
        case 'cycleGear':
          this.selectGear(cycleGear(this.state.gear));
          break;
        case 'camera':
          this.toggleCamera();
          break;
        case 'interiorFocus':
          this.setCamera('interior');
          break;
        case 'garageDoor':
          this.toggleGarageDoor();
          break;
        case 'tilt':
          await this.enableTilt();
          break;
        case 'calibrateTilt':
          this.calibrateTilt();
          break;
        case 'settings':
          this.state.settingsOpen = !this.state.settingsOpen;
          this.hud.update(this.getHudState(), true);
          break;
        case 'mute':
          this.state.muted = !this.state.muted;
          this.audio.setMuted(this.state.muted);
          this.hud.update(this.getHudState(), true);
          break;
        case 'volume':
          this.audio.setVolume(value);
          break;
        case 'sensitivity':
          this.tilt.setSensitivity(value);
          break;
        default:
          break;
      }
    } catch (error) {
      console.warn(`Action ${action} failed:`, error);
      this.hud.showToast(`Unable to ${String(action).replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)} right now.`);
    }
  }

  requestImmersiveLandscape() {
    if (window.innerWidth > window.innerHeight) return;
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    }
    window.screen?.orientation?.lock?.('landscape').catch?.(() => {});
  }

  enterTruck() {
    if (this.state.mode !== MODE.WALKING) return;
    if (!this.state.nearDriverDoor) {
      this.hud.showToast('Walk closer to the blue-lit driver door to enter.');
      return;
    }
    this.requestImmersiveLandscape();
    this.state = transitionMode(this.state, MODE.ENTERING);
    this.transitionTimer = 0;
    this.player.setActive(false);
    this.input.setEnabled(false);
    this.hud.showToast('Climbing into the KAGE cab…', 1000);
    this.hud.update(this.getHudState(), true);
  }

  finishEnter() {
    this.state = transitionMode(this.state, MODE.CABIN);
    this.state.camera = 'interior';
    this.vehicle.setGear(GEAR.NEUTRAL);
    this.state.gear = GEAR.NEUTRAL;
    this.input.setEnabled(true);
    this.audio.setCamera('interior');
    this.hud.update(this.getHudState(), true);
    this.hud.showToast('Cab secured · start the engine when ready.', 2300);
  }

  exitTruck() {
    if (![MODE.CABIN, MODE.DRIVING].includes(this.state.mode)) return;
    if (!isSafeToExit(this.vehicle.speedMps)) {
      this.hud.showToast('Bring the truck to a complete stop before exiting.');
      return;
    }
    if (this.state.engineOn) {
      this.state.engineOn = false;
      this.vehicle.setEngineOn(false);
      this.audio.stopEngine();
      this.state.gear = GEAR.NEUTRAL;
    }
    this.state = transitionMode(this.state, MODE.EXITING);
    this.state.camera = 'exterior';
    this.transitionTimer = 0;
    this.input.setEnabled(false);
    this.placePlayerAtDriverDoor();
    this.hud.showToast('Exiting cab…', 850);
    this.hud.update(this.getHudState(), true);
  }

  finishExit() {
    this.state = transitionMode(this.state, MODE.WALKING);
    this.player.setActive(true);
    this.input.setEnabled(true);
    this.hud.update(this.getHudState(), true);
    this.hud.showToast('On foot · approach the cab to re-enter.', 2200);
  }

  placePlayerAtDriverDoor() {
    const pose = this.vehicle.telemetry();
    this.scratchQuaternion.set(pose.rotation.x, pose.rotation.y, pose.rotation.z, pose.rotation.w);
    this.scratchWorldOffset.set(pose.position.x, pose.position.y, pose.position.z);
    this.scratchDoorPosition.copy(PLAYER_EXIT_LOCAL).applyQuaternion(this.scratchQuaternion).add(this.scratchWorldOffset);
    this.scratchDoorPosition.y = 1.05;
    this.player.teleport({ x: this.scratchDoorPosition.x, y: this.scratchDoorPosition.y, z: this.scratchDoorPosition.z });
    this.player.yaw = Math.PI + Math.atan2(pose.position.z - this.scratchDoorPosition.z, pose.position.x - this.scratchDoorPosition.x);
    this.player.pitch = -0.03;
  }

  async toggleEngine() {
    if (![MODE.CABIN, MODE.DRIVING].includes(this.state.mode)) {
      this.hud.showToast('Enter the cab before starting the engine.');
      return;
    }
    if (this.state.engineOn) {
      if (Math.abs(this.vehicle.speedMps) > 0.6) {
        this.hud.showToast('Stop the truck before shutting down the engine.');
        return;
      }
      this.state.engineOn = false;
      this.vehicle.setEngineOn(false);
      this.audio.stopEngine();
      this.state.gear = GEAR.NEUTRAL;
      if (this.state.mode === MODE.DRIVING) this.state = transitionMode(this.state, MODE.CABIN);
      this.hud.showToast('Engine off · parking brake applied.');
    } else {
      this.requestImmersiveLandscape();
      this.state.engineOn = true;
      this.state.gear = GEAR.NEUTRAL;
      this.vehicle.setEngineOn(true);
      await this.audio.startEngine();
    }
    this.hud.update(this.getHudState(), true);
  }

  async driveForward() {
    if (!this.state.engineOn) await this.toggleEngine();
    if (!this.state.engineOn) return;
    this.selectGear(GEAR.DRIVE);
    this.setCamera('exterior');
  }

  selectGear(gear) {
    if (![GEAR.REVERSE, GEAR.NEUTRAL, GEAR.DRIVE].includes(gear)) return;
    if (![MODE.CABIN, MODE.DRIVING].includes(this.state.mode)) {
      this.hud.showToast('Gear selection is available from the driver’s seat.');
      return;
    }
    if (!this.state.engineOn && gear !== GEAR.NEUTRAL) {
      this.hud.showToast('Start the engine before selecting a drive gear.');
      return;
    }
    if (Math.abs(this.vehicle.speedMps) > 1.35 && gear !== this.state.gear) {
      this.hud.showToast('Slow to a stop before changing gear.');
      return;
    }
    if (gear === this.state.gear) return;
    this.vehicle.setGear(gear);
    this.state.gear = gear;
    this.audio.gearChange();
    if (gear === GEAR.NEUTRAL && this.state.mode === MODE.DRIVING) {
      this.state = transitionMode(this.state, MODE.CABIN);
    } else if (gear !== GEAR.NEUTRAL && this.state.mode === MODE.CABIN) {
      this.state = transitionMode(this.state, MODE.DRIVING);
    }
    this.hud.update(this.getHudState(), true);
  }

  toggleCamera() {
    this.setCamera(this.state.camera === 'interior' ? 'exterior' : 'interior');
  }

  setCamera(camera) {
    this.state.camera = camera === 'interior' ? 'interior' : 'exterior';
    this.audio.setCamera(this.state.camera);
    this.hud.update(this.getHudState(), true);
  }

  toggleGarageDoor() {
    this.state.doorOpen = !this.state.doorOpen;
    this.garage.setDoorOpen(this.state.doorOpen);
    this.hud.showToast(this.state.doorOpen ? 'Garage door opening · exit path clear when raised.' : 'Garage door closing.');
    this.hud.update(this.getHudState(), true);
  }

  async enableTilt() {
    this.requestImmersiveLandscape();
    const enabled = await this.tilt.enableFromGesture();
    this.hud.setSensorStatus(this.tilt.status);
    if (enabled) this.hud.showToast('Tilt steering enabled · hold the phone level, then calibrate.');
    this.hud.update(this.getHudState(), true);
  }

  calibrateTilt() {
    if (!this.tilt.enabled) {
      this.hud.showToast('Enable tilt steering first. Touch steering is available now.');
      return;
    }
    const calibrated = this.tilt.calibrate();
    if (calibrated) this.hud.showToast('Steering centre calibrated.');
  }

  updateModeTransitions(dt) {
    if (this.state.mode !== MODE.ENTERING && this.state.mode !== MODE.EXITING) return;
    this.transitionTimer += dt;
    if (this.state.mode === MODE.ENTERING && this.transitionTimer >= 0.72) this.finishEnter();
    if (this.state.mode === MODE.EXITING && this.transitionTimer >= 0.55) this.finishExit();
  }

  updateProximity() {
    if (!this.player || !this.vehicle) return;
    const pose = this.vehicle.telemetry();
    this.scratchQuaternion.set(pose.rotation.x, pose.rotation.y, pose.rotation.z, pose.rotation.w);
    this.scratchDoorPosition.copy(PLAYER_DOOR_LOCAL).applyQuaternion(this.scratchQuaternion);
    this.scratchWorldOffset.set(pose.position.x, pose.position.y, pose.position.z);
    this.scratchDoorPosition.add(this.scratchWorldOffset);
    const playerPosition = this.player.body.translation();
    const horizontalDistance = Math.hypot(playerPosition.x - this.scratchDoorPosition.x, playerPosition.z - this.scratchDoorPosition.z);
    this.state.nearDriverDoor = horizontalDistance < 3.65;
  }

  updatePhysics(dt, controls) {
    this.accumulator = Math.min(this.accumulator + dt, FIXED_STEP * MAX_CATCH_UP_STEPS);
    let steps = 0;
    while (this.accumulator >= FIXED_STEP && steps < MAX_CATCH_UP_STEPS) {
      this.garage.update(FIXED_STEP);
      if (this.state.mode === MODE.WALKING) this.player.step(FIXED_STEP, controls, this.world);
      const activeDrive = this.state.mode === MODE.DRIVING && this.state.engineOn;
      this.vehicle.setControls({
        throttle: activeDrive ? controls.throttle : 0,
        brake: activeDrive ? controls.brake : 0,
        steer: activeDrive ? controls.steer : 0,
      });
      if (!activeDrive && (this.state.mode === MODE.EXITING || Math.abs(this.vehicle.speedMps) < 0.3)) {
        this.vehicle.setControls({ throttle: 0, brake: 1, steer: 0 });
      }
      this.vehicle.prepareStep(FIXED_STEP);
      this.world.step();
      this.accumulator -= FIXED_STEP;
      steps += 1;
    }
  }

  getHudState() {
    const telemetry = this.vehicle?.telemetry() || {
      speedKmh: 0, rpm: 0, gear: this.state.gear, engineOn: false, throttle: 0, brake: 0, steer: 0,
    };
    const outside = (telemetry.position?.x || 0) > 14;
    let modeLabel = 'WALK · SERVICE BAY';
    if (this.state.mode === MODE.ENTERING) modeLabel = 'ENTERING · KAGE CAB';
    if (this.state.mode === MODE.CABIN) modeLabel = 'CABIN · POWERTRAIN READY';
    if (this.state.mode === MODE.DRIVING) modeLabel = 'DRIVE · NORTH SERVICE ROAD';
    if (this.state.mode === MODE.EXITING) modeLabel = 'EXITING · SERVICE BAY';
    let message = 'WASD / arrows to walk · approach the driver’s door';
    if (this.state.mode === MODE.WALKING && this.state.nearDriverDoor) message = 'Driver door in reach · press ENTER TRUCK';
    if (this.state.mode === MODE.CABIN && !this.state.engineOn) message = 'Start engine · select D or R when ready';
    if (this.state.mode === MODE.CABIN && this.state.engineOn) message = 'Engine idling · choose D, N or R';
    if (this.state.mode === MODE.DRIVING && !outside && !this.state.doorOpen) message = 'Garage door is closed · open it before moving';
    if (this.state.mode === MODE.DRIVING && !outside && this.state.doorOpen) message = 'Hold throttle to roll out · steer with tilt or touch';
    if (this.state.mode === MODE.DRIVING && outside) message = 'North service road · accelerate, brake and steer';
    if (this.state.mode === MODE.ENTERING) message = 'Securing cab…';
    if (this.state.mode === MODE.EXITING) message = 'Stepping down from the cab…';
    return {
      mode: this.state.mode,
      modeLabel,
      message,
      speedKmh: telemetry.speedKmh || 0,
      rpm: telemetry.rpm || 0,
      gear: this.state.gear,
      engineOn: this.state.engineOn,
      camera: this.state.camera,
      doorOpen: this.state.doorOpen,
      doorProgress: this.garage?.door.open ?? 1,
      settingsOpen: this.state.settingsOpen,
      muted: this.state.muted,
      nearDriverDoor: this.state.nearDriverDoor,
      sensorStatus: this.tilt.status,
      tiltActive: Math.abs(this.tilt.value) > 0.025,
      outside,
    };
  }

  updateScene(controls, dt) {
    const telemetry = this.vehicle.telemetry();
    this.lastTelemetry = telemetry;
    this.truck.syncBody(telemetry);
    this.truck.updateSteering(telemetry.steer, telemetry.wheelRotation);
    this.clusterUpdateTimer += dt;
    if (this.clusterUpdateTimer >= 0.1) {
      this.clusterUpdateTimer = 0;
      this.truck.updateTelemetry({
        speedKmh: telemetry.speedKmh,
        rpm: telemetry.rpm,
        gear: telemetry.gear,
        engineOn: telemetry.engineOn,
        load: telemetry.load,
      });
    }
    this.truck.setLighting(this.state.engineOn, telemetry.brake > 0.1 && telemetry.speedKmh > 1);
    this.cameraRig.update(dt, {
      player: this.player,
      vehicle: this.vehicle,
      truck: this.truck,
      mode: this.state.mode,
      cameraMode: this.state.camera,
      input: controls,
    });
    this.audio.setCamera(this.state.camera);
    this.audio.update({
      rpm: telemetry.rpm,
      throttle: telemetry.throttle,
      brake: telemetry.brake,
      speedKmh: telemetry.speedKmh,
      acceleration: telemetry.acceleration,
      engineOn: this.state.engineOn,
    });
    if (this.state.mode === MODE.WALKING) this.updateProximity();
    this.state.speedMps = telemetry.speedMps;
    this.state.rpm = telemetry.rpm;
    this.state.throttle = telemetry.throttle;
    this.state.brake = telemetry.brake;
    this.state.steer = telemetry.steer;
    this.state.doorProgress = this.garage.door.open;
    this.uiTimer += dt;
    if (this.uiTimer > 0.11) {
      this.uiTimer = 0;
      this.hud.update(this.getHudState());
    }
  }

  frame(now) {
    if (this.disposed) return;
    const dt = Math.min((now - this.lastFrame) / 1000, MAX_FRAME_DELTA);
    this.lastFrame = now;
    this.updateModeTransitions(dt);
    const tiltSteer = this.tilt.update(dt);
    const controls = this.input.readControls(tiltSteer, this.state.mode);
    for (const action of this.input.consumeActions()) this.handleAction(action);
    if (this.state.mode === MODE.WALKING && controls.look.x !== 0) this.player.yaw -= controls.look.x * 0.003;
    if (this.state.mode === MODE.WALKING && controls.look.y !== 0) this.player.pitch = clamp(this.player.pitch - controls.look.y * 0.0025, -0.55, 0.42);
    this.updatePhysics(dt, controls);
    this.updateScene(controls, dt);
    this.renderViews();
    this.frameId = requestAnimationFrame((nextTime) => this.frame(nextTime));
  }

  renderViews() {
    if (!this.renderer || !this.world || !this.cameraRig) return;
    const renderer = this.renderer;
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (width < 1 || height < 1) return;
    const previews = this.hudRoot.querySelector('.camera-previews').getBoundingClientRect();
    const heroHeight = Math.max(1, height - previews.height);
    const interiorRect = this.hudRoot.querySelector('.preview-interior').getBoundingClientRect();
    const roadRect = this.hudRoot.querySelector('.preview-road').getBoundingClientRect();

    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, width, height);
    renderer.setClearColor(0x07101d, 1);
    renderer.clear(true, true, true);
    renderer.setScissorTest(true);
    const heroCamera = this.cameraRig.activeHeroCamera(this.state.mode, this.state.camera);
    renderer.setViewport(0, height - heroHeight, width, heroHeight);
    renderer.setScissor(0, height - heroHeight, width, heroHeight);
    renderer.render(this.scene, heroCamera);

    const interiorViewport = this.viewportFromRect(interiorRect, height);
    renderer.setViewport(interiorViewport.x, interiorViewport.y, interiorViewport.width, interiorViewport.height);
    renderer.setScissor(interiorViewport.x, interiorViewport.y, interiorViewport.width, interiorViewport.height);
    renderer.render(this.scene, this.cameraRig.interior);

    const roadViewport = this.viewportFromRect(roadRect, height);
    renderer.setViewport(roadViewport.x, roadViewport.y, roadViewport.width, roadViewport.height);
    renderer.setScissor(roadViewport.x, roadViewport.y, roadViewport.width, roadViewport.height);
    renderer.render(this.scene, this.cameraRig.chase);
    renderer.setScissorTest(false);
  }

  viewportFromRect(rect, canvasHeight) {
    return {
      x: Math.round(rect.left),
      y: Math.round(canvasHeight - rect.bottom),
      width: Math.max(1, Math.round(rect.width)),
      height: Math.max(1, Math.round(rect.height)),
    };
  }

  onVisibilityChange() {
    if (document.hidden) {
      this.audio.suspend();
      this.accumulator = 0;
    } else {
      this.lastFrame = performance.now();
      this.audio.resume();
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('focus', this.handleFocus);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.resizeObserver?.disconnect();
    this.input.dispose();
    this.tilt.dispose();
    this.hud.dispose();
    this.audio.dispose();
    this.truck?.dispose();
    this.player?.dispose();
    this.vehicle?.dispose();
    this.garage?.dispose();
    this.world?.free();
    this.renderer?.dispose();
  }
}
