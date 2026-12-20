import { clamp, damp, smoothstep } from '../utils/math.js';

const POWERED_WHEELS = new Set([2, 3, 4, 5]);
const BRAKE_FADE_SPEED_MPS = 0.5;
const STOP_SPEED_EPSILON_MPS = 0.025;
const WHEEL_ANCHORS = [
  { x: 2.05, y: -0.72, z: -1.04 },
  { x: 2.05, y: -0.72, z: 1.04 },
  { x: -1.9, y: -0.72, z: -1.04 },
  { x: -1.9, y: -0.72, z: 1.04 },
  { x: -2.98, y: -0.72, z: -1.04 },
  { x: -2.98, y: -0.72, z: 1.04 },
];

export class VehicleDynamics {
  constructor(world, R, initialPosition = { x: 0, y: 1.55, z: 0 }) {
    this.world = world;
    this.R = R;
    this.body = world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(initialPosition.x, initialPosition.y, initialPosition.z)
        .setLinearDamping(0.02)
        .setAngularDamping(0.6)
        .setCcdEnabled(true)
        .setCanSleep(false),
    );
    this.collider = world.createCollider(
      R.ColliderDesc.cuboid(3.45, 0.68, 1.18)
        .setDensity(900)
        .setFriction(0.72)
        .setRestitution(0)
        .setTranslation(-0.12, 0.08, 0),
      this.body,
    );
    this.vehicle = world.createVehicleController(this.body);
    this.vehicle.indexUpAxis = 1;
    // Rapier 0.21 exposes the forward axis as read-only; its default (local +X) matches this truck.

    for (let i = 0; i < WHEEL_ANCHORS.length; i += 1) {
      const anchor = WHEEL_ANCHORS[i];
      this.vehicle.addWheel(anchor, { x: 0, y: -1, z: 0 }, { x: 0, y: 0, z: 1 }, 0.34, 0.59);
      this.vehicle.setWheelSuspensionStiffness(i, 175);
      this.vehicle.setWheelSuspensionCompression(i, 25);
      this.vehicle.setWheelSuspensionRelaxation(i, 22);
      this.vehicle.setWheelMaxSuspensionTravel(i, 0.42);
      this.vehicle.setWheelMaxSuspensionForce(i, 95000);
      this.vehicle.setWheelFrictionSlip(i, 3.5);
      this.vehicle.setWheelSideFrictionStiffness(i, 1.1);
    }

    this.gear = 'N';
    this.engineOn = false;
    this.throttle = 0;
    this.brake = 1;
    this.steer = 0;
    this.smoothedSteer = 0;
    this.rpm = 0;
    this.speedMps = 0;
    this.previousSpeedMps = 0;
    this.accelerationMps2 = 0;
    this.load = 0;
    this.wheelRotation = new Array(WHEEL_ANCHORS.length).fill(0);
  }

  setEngineOn(isOn) {
    this.engineOn = Boolean(isOn);
    if (!this.engineOn) {
      this.throttle = 0;
      this.gear = 'N';
    }
  }

  setGear(gear) {
    if (!['R', 'N', 'D'].includes(gear)) return false;
    this.gear = gear;
    return true;
  }

  setControls({ throttle = 0, brake = 0, steer = 0 } = {}) {
    this.throttle = this.engineOn && this.gear !== 'N' ? clamp(throttle, 0, 1) : 0;
    this.brake = clamp(brake, 0, 1);
    this.steer = clamp(steer, -1, 1);
  }

  prepareStep(deltaSeconds) {
    const linearVelocity = this.body.linvel();
    const rotation = this.body.rotation();
    const forwardX = 1 - 2 * (rotation.y * rotation.y + rotation.z * rotation.z);
    const forwardZ = 2 * (rotation.x * rotation.z - rotation.w * rotation.y);
    const forwardSpeed = linearVelocity.x * forwardX + linearVelocity.z * forwardZ;
    const absoluteSpeed = Math.abs(forwardSpeed);
    const stopped = absoluteSpeed <= STOP_SPEED_EPSILON_MPS;
    const brakeScale = stopped ? 0 : clamp(absoluteSpeed / BRAKE_FADE_SPEED_MPS, 0, 1);
    if (this.brake > 0 && stopped) this.body.setLinvel({ x: 0, y: linearVelocity.y, z: 0 }, true);
    this.speedMps = stopped && this.brake > 0 ? 0 : forwardSpeed;
    this.accelerationMps2 = (this.speedMps - this.previousSpeedMps) / Math.max(deltaSeconds, 1e-4);
    this.previousSpeedMps = this.speedMps;

    const speedRatio = clamp(absoluteSpeed / 22, 0, 1);
    this.smoothedSteer = damp(this.smoothedSteer, this.steer, 7.5, deltaSeconds);
    const steeringLimit = 0.46 * (1 - speedRatio * 0.55);
    const steeringAngle = this.smoothedSteer * steeringLimit;

    this.vehicle.setWheelSteering(0, steeringAngle);
    this.vehicle.setWheelSteering(1, steeringAngle);
    const engineDirection = this.gear === 'D' ? 1 : this.gear === 'R' ? -1 : 0;
    const torqueBand = 0.62 + 0.38 * smoothstep(520, 1200, this.rpm || 700);
    const highRpmFade = 1 - 0.2 * smoothstep(1750, 2200, this.rpm || 700);
    const forwardLimit = this.gear === 'R'
      ? 1 - 0.88 * smoothstep(3.5, 7.5, Math.abs(forwardSpeed))
      : 1 - 0.86 * smoothstep(22, 29, Math.abs(forwardSpeed));
    const driveForce = engineDirection * 60000 * this.throttle * torqueBand * highRpmFade * forwardLimit;
    const coastForce = engineDirection === 0 || this.throttle > 0.02
      ? 0
      : -Math.sign(forwardSpeed || engineDirection) * Math.min(Math.abs(forwardSpeed) * 230, 1400);
    const perDrivenWheel = (driveForce + coastForce) / POWERED_WHEELS.size;

    for (let i = 0; i < WHEEL_ANCHORS.length; i += 1) {
      this.vehicle.setWheelEngineForce(i, POWERED_WHEELS.has(i) ? perDrivenWheel : 0);
      this.vehicle.setWheelBrake(i, this.brake * brakeScale * (i < 2 ? 7000 : 8600));
    }

    const engineLoad = this.throttle * (0.48 + 0.52 * (1 - speedRatio));
    this.load = damp(this.load, engineLoad, 4.5, deltaSeconds);
    const wheelRpm = Math.abs(forwardSpeed) / (2 * Math.PI * 0.59) * 60 * 4.2;
    const rpmTarget = this.engineOn
      ? clamp(650 + this.throttle * 520 + Math.min(wheelRpm, 980) * (this.gear === 'N' ? 0.05 : 0.48) + this.load * 180, 650, 2050)
      : 0;
    this.rpm = damp(this.rpm, rpmTarget, this.engineOn ? 3.2 : 5.5, deltaSeconds);

    this.vehicle.updateVehicle(deltaSeconds, this.R.QueryFilterFlags.EXCLUDE_DYNAMIC);
    for (let i = 0; i < WHEEL_ANCHORS.length; i += 1) {
      this.wheelRotation[i] = this.vehicle.wheelRotation(i) ?? this.wheelRotation[i];
    }
  }

  telemetry() {
    return {
      speedMps: this.speedMps,
      speedKmh: Math.abs(this.speedMps) * 3.6,
      signedSpeedKmh: this.speedMps * 3.6,
      rpm: this.rpm,
      throttle: this.throttle,
      brake: this.brake,
      steer: this.smoothedSteer,
      acceleration: this.accelerationMps2,
      load: this.load,
      gear: this.gear,
      engineOn: this.engineOn,
      position: this.body.translation(),
      rotation: this.body.rotation(),
      wheelRotation: this.wheelRotation,
    };
  }

  dispose() {
    this.world.removeVehicleController(this.vehicle);
    this.world.removeRigidBody(this.body);
  }
}

export { WHEEL_ANCHORS };
