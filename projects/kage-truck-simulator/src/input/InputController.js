import { clamp } from '../utils/math.js';

const ACTION_KEYS = new Map([
  ['KeyE', 'enterExit'],
  ['KeyC', 'camera'],
  ['KeyG', 'garageDoor'],
  ['KeyQ', 'cycleGear'],
  ['KeyM', 'engine'],
  ['KeyT', 'calibrateTilt'],
  ['Escape', 'settings'],
]);

export class InputController {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.edgeActions = new Set();
    this.pointer = null;
    this.lookDelta = { x: 0, y: 0 };
    this.touch = { left: false, right: false, throttle: false, brake: false, steerAxis: 0 };
    this.enabled = true;
    this.handleKeyDown = (event) => this.onKeyDown(event);
    this.handleKeyUp = (event) => this.onKeyUp(event);
    this.handlePointerDown = (event) => this.onPointerDown(event);
    this.handlePointerMove = (event) => this.onPointerMove(event);
    this.handlePointerUp = (event) => this.onPointerUp(event);
    this.handleContextMenu = (event) => event.preventDefault();

    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    canvas.addEventListener('pointermove', this.handlePointerMove);
    canvas.addEventListener('pointerup', this.handlePointerUp);
    canvas.addEventListener('pointercancel', this.handlePointerUp);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  onKeyDown(event) {
    if (!this.enabled || this.isEditableTarget(event.target)) return;
    const action = ACTION_KEYS.get(event.code);
    if (action && !event.repeat) this.edgeActions.add(action);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    this.keys.add(event.code);
  }

  onKeyUp(event) {
    this.keys.delete(event.code);
  }

  isEditableTarget(target) {
    return target instanceof HTMLElement && (
      target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
    );
  }

  onPointerDown(event) {
    if (!this.enabled || event.button > 0) return;
    this.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    this.canvas.setPointerCapture?.(event.pointerId);
  }

  onPointerMove(event) {
    if (!this.pointer || this.pointer.id !== event.pointerId) return;
    this.lookDelta.x += event.clientX - this.pointer.x;
    this.lookDelta.y += event.clientY - this.pointer.y;
    this.pointer.x = event.clientX;
    this.pointer.y = event.clientY;
  }

  onPointerUp(event) {
    if (this.pointer?.id === event.pointerId) this.pointer = null;
  }

  setTouchButton(name, isDown) {
    if (name in this.touch && name !== 'steerAxis') this.touch[name] = Boolean(isDown);
  }

  setTouchSteer(value) {
    this.touch.steerAxis = clamp(Number(value) || 0, -1, 1);
  }

  consumeActions() {
    const actions = [...this.edgeActions];
    this.edgeActions.clear();
    return actions;
  }

  readControls(tiltSteer = 0, mode = 'driving') {
    const has = (...codes) => codes.some((code) => this.keys.has(code));
    const steerLeft = has('KeyA', 'ArrowLeft');
    const steerRight = has('KeyD', 'ArrowRight');
    const keyboardSteer = Number(steerRight) - Number(steerLeft);
    const buttonSteer = Number(this.touch.right) - Number(this.touch.left);
    const hasManualSteer = Math.abs(keyboardSteer) > 0 || Math.abs(buttonSteer) > 0 || Math.abs(this.touch.steerAxis) > 0.01;
    const steer = clamp(
      (hasManualSteer ? this.touch.steerAxis + buttonSteer + keyboardSteer : tiltSteer),
      -1,
      1,
    );
    const forward = has('KeyW', 'ArrowUp') || this.touch.throttle;
    const brake = has('KeyS', 'ArrowDown', 'Space') || this.touch.brake;
    const walkingForward = Number(has('KeyW', 'ArrowUp')) - Number(has('KeyS', 'ArrowDown'))
      + Number(this.touch.throttle) - Number(this.touch.brake);
    const walkingRight = Number(has('KeyD', 'ArrowRight')) - Number(has('KeyA', 'ArrowLeft'))
      + (mode === 'walking' ? Number(this.touch.right) - Number(this.touch.left) : 0);
    const look = { x: this.lookDelta.x, y: this.lookDelta.y };
    this.lookDelta.x = 0;
    this.lookDelta.y = 0;

    return {
      throttle: forward ? 1 : 0,
      brake: brake ? 1 : 0,
      steer,
      walkingForward,
      walkingRight,
      look,
      tiltActive: !hasManualSteer && Math.abs(tiltSteer) > 0.025,
    };
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) {
      this.keys.clear();
      this.pointer = null;
      this.touch = { left: false, right: false, throttle: false, brake: false, steerAxis: 0 };
    }
  }

  dispose() {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerUp);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }
}
