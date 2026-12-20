import { clamp, smoothstep } from '../utils/math.js';

export class EngineAudio {
  constructor({ onStatus = () => {} } = {}) {
    this.onStatus = onStatus;
    this.context = null;
    this.ready = false;
    this.engineOn = false;
    this.muted = false;
    this.volume = 0.68;
    this.camera = 'exterior';
    this.lastUpdate = 0;
    this.nodes = null;
    this.pendingSuspend = null;
  }

  async unlock() {
    if (!this.context) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) {
        this.onStatus('Web Audio is not available in this browser.');
        return false;
      }
      this.context = new AudioContextClass({ latencyHint: 'interactive' });
      this.createGraph();
    }
    if (this.context.state !== 'running') await this.context.resume();
    this.ready = this.context.state === 'running';
    if (this.ready) this.onStatus('Procedural engine audio ready');
    return this.ready;
  }

  createGraph() {
    const context = this.context;
    const master = context.createGain();
    master.gain.value = this.volume;
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -20;
    compressor.knee.value = 16;
    compressor.ratio.value = 3.2;
    compressor.attack.value = 0.012;
    compressor.release.value = 0.18;
    master.connect(compressor);
    compressor.connect(context.destination);

    const engineBus = context.createGain();
    engineBus.gain.value = 1;
    const lowpass = context.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 3400;
    lowpass.Q.value = 0.32;
    const exteriorGain = context.createGain();
    exteriorGain.gain.value = 0.8;
    engineBus.connect(lowpass);
    lowpass.connect(exteriorGain);
    exteriorGain.connect(master);

    const cabinFilter = context.createBiquadFilter();
    cabinFilter.type = 'lowpass';
    cabinFilter.frequency.value = 920;
    cabinFilter.Q.value = 0.72;
    const cabinConvolver = context.createConvolver();
    cabinConvolver.buffer = this.makeCabImpulse();
    const cabinGain = context.createGain();
    cabinGain.gain.value = 0;
    engineBus.connect(cabinFilter);
    cabinFilter.connect(cabinConvolver);
    cabinConvolver.connect(cabinGain);
    cabinGain.connect(master);

    const combustionGain = context.createGain();
    combustionGain.gain.value = 0;
    const fundamental = context.createOscillator();
    fundamental.type = 'sawtooth';
    fundamental.frequency.value = 32.5;
    const secondOrder = context.createOscillator();
    secondOrder.type = 'square';
    secondOrder.frequency.value = 67;
    secondOrder.detune.value = -4;
    const highHarmonic = context.createOscillator();
    highHarmonic.type = 'sawtooth';
    highHarmonic.frequency.value = 131;
    const harmonicMix = context.createGain();
    harmonicMix.gain.value = 0.2;
    fundamental.connect(harmonicMix);
    secondOrder.connect(harmonicMix);
    highHarmonic.connect(harmonicMix);
    harmonicMix.connect(combustionGain);
    combustionGain.connect(engineBus);
    fundamental.start();
    secondOrder.start();
    highHarmonic.start();

    const turboOscillator = context.createOscillator();
    turboOscillator.type = 'sine';
    turboOscillator.frequency.value = 210;
    const turboGain = context.createGain();
    turboGain.gain.value = 0;
    const turboFilter = context.createBiquadFilter();
    turboFilter.type = 'bandpass';
    turboFilter.frequency.value = 360;
    turboFilter.Q.value = 0.85;
    turboOscillator.connect(turboFilter);
    turboFilter.connect(turboGain);
    turboGain.connect(engineBus);
    turboOscillator.start();

    const engineNoise = context.createBufferSource();
    engineNoise.buffer = this.makeNoiseBuffer(1.6);
    engineNoise.loop = true;
    const engineNoiseFilter = context.createBiquadFilter();
    engineNoiseFilter.type = 'bandpass';
    engineNoiseFilter.frequency.value = 560;
    engineNoiseFilter.Q.value = 0.62;
    const engineNoiseGain = context.createGain();
    engineNoiseGain.gain.value = 0;
    engineNoise.connect(engineNoiseFilter);
    engineNoiseFilter.connect(engineNoiseGain);
    engineNoiseGain.connect(engineBus);
    engineNoise.start();

    const brakeNoise = context.createBufferSource();
    brakeNoise.buffer = this.makeNoiseBuffer(0.8, 817);
    brakeNoise.loop = true;
    const brakeFilter = context.createBiquadFilter();
    brakeFilter.type = 'highpass';
    brakeFilter.frequency.value = 1150;
    brakeFilter.Q.value = 0.6;
    const brakeGain = context.createGain();
    brakeGain.gain.value = 0;
    brakeNoise.connect(brakeFilter);
    brakeFilter.connect(brakeGain);
    brakeGain.connect(master);
    brakeNoise.start();

    this.nodes = {
      master, compressor, engineBus, lowpass, exteriorGain, cabinFilter, cabinGain,
      combustionGain, fundamental, secondOrder, highHarmonic, turboOscillator, turboGain,
      engineNoiseFilter, engineNoiseGain, brakeGain,
    };
    this.setCamera(this.camera, true);
    this.setMuted(this.muted, true);
  }

  makeNoiseBuffer(duration, seed = 173) {
    const context = this.context;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const channel = buffer.getChannelData(0);
    let value = seed >>> 0;
    for (let i = 0; i < length; i += 1) {
      value = (1664525 * value + 1013904223) >>> 0;
      channel[i] = (value / 4294967296) * 2 - 1;
    }
    return buffer;
  }

  makeCabImpulse() {
    const context = this.context;
    const length = Math.floor(context.sampleRate * 0.17);
    const impulse = context.createBuffer(2, length, context.sampleRate);
    for (let channelIndex = 0; channelIndex < 2; channelIndex += 1) {
      const channel = impulse.getChannelData(channelIndex);
      let seed = 401 + channelIndex * 59;
      for (let i = 0; i < length; i += 1) {
        seed = (1664525 * seed + 1013904223) >>> 0;
        const noise = (seed / 4294967296) * 2 - 1;
        channel[i] = noise * Math.pow(1 - i / length, 4.5) * 0.13;
      }
    }
    return impulse;
  }

  async startEngine() {
    if (!await this.unlock()) return false;
    if (this.engineOn) return true;
    this.engineOn = true;
    this.playIgnition();
    this.onStatus('Engine started — synthesized diesel idle');
    return true;
  }

  stopEngine() {
    if (!this.engineOn || !this.context) return;
    const now = this.context.currentTime;
    this.engineOn = false;
    this.nodes?.combustionGain.gain.setTargetAtTime(0, now, 0.16);
    this.nodes?.engineNoiseGain.gain.setTargetAtTime(0, now, 0.16);
    this.nodes?.turboGain.gain.setTargetAtTime(0, now, 0.12);
    this.playTransient({ startHz: 78, endHz: 33, duration: 0.38, gain: 0.11, type: 'sawtooth', filter: 430 });
    this.onStatus('Engine shut down');
  }

  playIgnition() {
    this.playTransient({ startHz: 38, endHz: 102, duration: 0.52, gain: 0.2, type: 'sawtooth', filter: 900 });
    const now = this.context.currentTime;
    this.nodes?.combustionGain.gain.setTargetAtTime(0.1, now + 0.38, 0.12);
    this.nodes?.engineNoiseGain.gain.setTargetAtTime(0.012, now + 0.4, 0.12);
  }

  playTransient({ startHz, endHz, duration, gain, type = 'sine', filter = 1200 }) {
    if (!this.context || this.context.state !== 'running') return;
    const context = this.context;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const toneFilter = context.createBiquadFilter();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(1, startHz), now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endHz), now + duration * 0.72);
    toneFilter.type = 'lowpass';
    toneFilter.frequency.value = filter;
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.exponentialRampToValueAtTime(gain, now + 0.035);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(toneFilter);
    toneFilter.connect(envelope);
    envelope.connect(this.nodes.master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
    oscillator.addEventListener('ended', () => {
      oscillator.disconnect();
      toneFilter.disconnect();
      envelope.disconnect();
    }, { once: true });
  }

  gearChange() {
    if (!this.context || this.context.state !== 'running') return;
    this.playTransient({ startHz: 140, endHz: 88, duration: 0.16, gain: 0.08, type: 'square', filter: 720 });
  }

  setCamera(camera, immediate = false) {
    const nextCamera = camera === 'interior' ? 'interior' : 'exterior';
    if (!immediate && this.camera === nextCamera) return;
    this.camera = nextCamera;
    if (!this.nodes || !this.context) return;
    const now = this.context.currentTime;
    const timeConstant = immediate ? 0.005 : 0.24;
    this.nodes.exteriorGain.gain.setTargetAtTime(this.camera === 'interior' ? 0.24 : 0.82, now, timeConstant);
    this.nodes.cabinGain.gain.setTargetAtTime(this.camera === 'interior' ? 0.78 : 0, now, timeConstant);
    this.nodes.cabinFilter.frequency.setTargetAtTime(this.camera === 'interior' ? 950 : 700, now, timeConstant);
  }

  setVolume(value) {
    this.volume = clamp(Number(value), 0, 1);
    if (this.nodes && this.context) this.nodes.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.context.currentTime, 0.035);
  }

  setMuted(muted, immediate = false) {
    this.muted = Boolean(muted);
    if (this.nodes && this.context) {
      this.nodes.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.context.currentTime, immediate ? 0.005 : 0.035);
    }
  }

  update({ rpm = 0, throttle = 0, brake = 0, speedKmh = 0, acceleration = 0, engineOn = this.engineOn } = {}) {
    if (!this.nodes || !this.context || this.context.state !== 'running') return;
    const now = this.context.currentTime;
    if (now - this.lastUpdate < 1 / 28) return;
    this.lastUpdate = now;
    const normalizedRpm = clamp((rpm - 600) / 1500, 0, 1);
    const load = clamp(throttle * 0.78 + Math.max(0, acceleration) * 0.025, 0, 1);
    const firingHz = Math.max(20, rpm / 60 * 3);
    const ramp = 0.085;
    this.nodes.fundamental.frequency.setTargetAtTime(firingHz, now, ramp);
    this.nodes.secondOrder.frequency.setTargetAtTime(firingHz * 2.03, now, ramp);
    this.nodes.highHarmonic.frequency.setTargetAtTime(firingHz * 4.08, now, ramp);
    this.nodes.turboOscillator.frequency.setTargetAtTime(170 + normalizedRpm * 390 + load * 210, now, 0.12);
    this.nodes.turboGain.gain.setTargetAtTime(engineOn ? 0.008 + load * 0.028 : 0, now, 0.12);
    this.nodes.combustionGain.gain.setTargetAtTime(engineOn ? 0.068 + normalizedRpm * 0.045 + load * 0.055 : 0, now, 0.09);
    this.nodes.engineNoiseFilter.frequency.setTargetAtTime(440 + normalizedRpm * 950 + load * 720, now, 0.14);
    this.nodes.engineNoiseGain.gain.setTargetAtTime(engineOn ? 0.008 + load * 0.024 : 0, now, 0.14);
    const brakeAmount = speedKmh > 2 ? clamp(brake * smoothstep(2, 16, speedKmh), 0, 1) : 0;
    this.nodes.brakeGain.gain.setTargetAtTime(brakeAmount * 0.045, now, 0.07);
    this.nodes.lowpass.frequency.setTargetAtTime(2100 + normalizedRpm * 1800, now, 0.18);
  }

  async suspend() {
    if (this.context?.state === 'running') await this.context.suspend();
  }

  async resume() {
    if (this.context?.state === 'suspended') await this.context.resume();
  }

  async dispose() {
    if (this.pendingSuspend) clearTimeout(this.pendingSuspend);
    if (this.context && this.context.state !== 'closed') await this.context.close();
    this.context = null;
    this.nodes = null;
  }
}
