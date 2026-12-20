# KAGE Truck Simulator · service-bay vertical slice

A mobile-first, browser-playable 3D truck-simulator preview built inside the existing KAGE GAMES repository. The supplied 1672 × 941 reference image guides the cab proportions, black/blue/violet palette, garage lighting, HUD hierarchy and camera-preview composition. It is retained at `docs/kage-truck-reference.png` for reference only; the game scene, truck, branding and interface are generated from original Three.js geometry, materials and canvas textures.

## What is included

- Original procedural KAGE 6×4 cab-over truck with six steer/drive wheels, chassis details, lamps, mirrors, a branded cockpit, live cluster and a separate interior camera.
- Lit service bay with wet-concrete breakup, animated overhead door, collision shell, outdoor apron and a compact curving service road.
- Walk-up / enter / start / select gear / drive / stop / exit flow, a fixed-step Rapier ray-cast vehicle controller, steering/braking/reverse, vehicle telemetry and live camera previews.
- Device-tilt steering with user-gesture permission and centre calibration, touch and keyboard fallbacks, safe-area-aware landscape UI, audio settings and a responsive synthesized diesel-like soundscape.
- Vite production build, automated state/input/tilt/vehicle/camera tests, and a Render Static Site Blueprint at the repository root (`/render.yaml`).

The model and environment are original procedural work. No Mercedes marks, third-party game assets or image-as-background rendering are used.

## Local development

Requires Node.js 22 or newer and npm.

```sh
cd projects/kage-truck-simulator
npm ci
npm run dev
```

Open the local URL printed by Vite. `localhost` is treated as a secure context for browser sensor APIs. On an actual phone, serve over HTTPS (the Arena preview or a secure local tunnel) to allow motion-sensor permission. Tap **TILT**, hold the phone in its neutral driving position, wait for sensor data, then tap **ZERO** / **CALIBRATE**. Touch steering remains available if the browser has no sensor or permission is declined.

### Controls

| Action | Keyboard | Touch / UI |
| --- | --- | --- |
| Walk / move | W/A/S/D or arrow keys | Hold the two lower-left arrows; **WALK** moves forward and **BACK** reverses |
| Look around on foot | Drag on the 3D canvas | — |
| Enter / exit | E | **ENTER TRUCK** / **EXIT TRUCK** |
| Start / stop engine | M | **START ENGINE** / **STOP ENGINE** |
| Select gears | Q cycles N → D → R; stop first to change direction | R / N / D selector in the lower-right live preview |
| Accelerate / brake while driving | W / S or ↑ / ↓; Space also brakes | Hold **THROTTLE** / **BRAKE** |
| Steer while driving | A / D or ← / → | Hold the lower-left arrows, or enable calibrated tilt steering |
| Change camera | C | **INTERIOR VIEW** / camera buttons; tap the left live preview to focus it |
| Open / close garage door | G | **OPEN GARAGE** / **CLOSE GARAGE** |
| Open controls and settings | Escape | Gear/settings button in the lower-right preview |

Walk close to the blue-lit driver door before entering. The transmission must be near a stop before changing between D and R, and the truck must be stopped before exiting. The garage door starts open; closing it leaves a physical door collider across the exit.

## Build and checks

```sh
npm test
npm run build
# or both in sequence
npm run check
```

### Browser QA and remaining device checks

Browser QA ran against the production Vite preview with Chromium 158, an 844 × 390 landscape viewport, DPR 1, and mobile/touch emulation. WebGL 2 initialized; the production build loaded the Rapier WASM and completed the tested scene/gameplay flow without page, console, or request errors. The four final captures are in `docs/qa/`.

Verified in emulation:

- A real held-W input moved the on-foot character from spawn into driver-door range; entry, engine start, interior/exterior camera switching, and the immediately clear exterior framing all worked.
- CDP touch events held and released the throttle/brake controls without opening the settings menu. 423 fixed physics steps with throttle reached about 21.9 km/h and 1,515 RPM; the instrumented engine-parameter targets rose under load. Brake input brought the truck below the exit threshold, neutral and exit completed, and the updated parking brake held the vehicle at 0 m/s.
- Tilt permission and gamma/calibration were **mocked** in Chromium: permission was granted by a stub and orientation events were injected. This verifies the app's control flow only, not real Android sensors or OS permission behavior.

Not verified on physical hardware: Android tilt permission/sensor behavior, real-device frame rate, and listening to the synthesized audio. AudioContext and target-parameter response were instrumented, but audible quality is unjudged. In particular, do not treat the procedural oscillator/noise sound as a recorded truck engine. If a more realistic licensed sound is required, the optional ElevenLabs SFX model, clip plan, generation notes, and integration path are documented below.

The production build uses `@dimforge/rapier3d` and loads its WASM as a separate, hashed asset alongside a lazy physics module; the browser run executed the WASM-backed scene. The `@dimforge/rapier3d-compat` package is development-only and runs the physics integration tests under Node. The reference PNG is not included in the production build. Run `npm run preview` to serve the generated `dist/` directory.

## Render setup (not deployed)

The root-level `render.yaml` defines a static site scoped to `projects/kage-truck-simulator`:

- Build: `npm ci && npm run build`
- Publish directory: `dist`
- Sensor `Permissions-Policy` permits same-origin motion sensors so tilt steering can be explicitly requested on HTTPS.

To configure it manually, create a Render **Static Site** with that root directory, build command and publish directory. No server, secrets, environment variables or client-to-localhost API are required. **No Render service has been created or deployed as part of this task.**

## Engine audio: current implementation and optional recorded layers

The current prototype generates engine idle, load harmonics, turbo-like whine, brake noise and start/stop/gear transients with Web Audio oscillators, filters and noise buffers. It is RPM/load responsive and changes filtering for the interior camera, but it is **procedural synthesis, not a recorded truck engine**. No sound files have been generated or added; audible quality was not judged because the QA run instrumented Web Audio parameters but did not include listening.

If later listening finds the procedural sound below the realism bar, a suitable generator to evaluate is ElevenLabs text-to-sound-effects with `eleven_text_to_sound_v3`; see [ElevenLabs Sound Effects](https://elevenlabs.io/docs/overview/capabilities/sound-effects) and the [Text-to-Sound Effects API](https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert). This is a future recommendation, not an audio-quality verdict: no generated clips are part of this build.

Generate each asset separately as an unbranded fictional sound effect. Check the service's current output options, commercial-use terms and license before using generated audio in a release.

| Suggested file | Target length | Use |
| --- | ---: | --- |
| `engine-idle.wav` | 8–10 s, loopable | Warm 650–800 RPM idle |
| `engine-mid-load.wav` | 8–10 s, loopable | 900–1,400 RPM acceleration / cruise |
| `engine-high-load.wav` | 8–10 s, loopable | 1,400–2,100 RPM heavy pull |
| `engine-start.wav` | 2–3 s, one-shot | Starter crank, ignition and settle |
| `engine-stop.wav` | 1–2 s, one-shot | Fuel cut and natural diesel spin-down |
| `gear-shift.wav` | 0.3–0.8 s, one-shot | Subtle transmission engagement transient |

Use these complete prompts one at a time. If the service offers duration controls, set the target in the table; otherwise request the duration in the prompt and trim afterward.

**Idle loop — `engine-idle.wav`**

> Create an 8-to-10-second realistic close-miked sound effect of an original modern heavy-duty inline-six turbo-diesel truck engine idling steadily at 700 RPM inside a quiet industrial service garage. Deep, evenly spaced compression pulses, a subtle injector rattle, low exhaust resonance and restrained cooling-fan whine. Stable idle with only slight natural variation. Clean mono recording, no speech, music, traffic, horns or other vehicles. No artificial reverb. Make the ending suitable for a short crossfade into the beginning of a seamless loop. Fictional unbranded engine; do not imitate any named vehicle, manufacturer or existing recording.

**Mid-load loop — `engine-mid-load.wav`**

> Create an 8-to-10-second realistic close-miked sound effect of an original modern heavy-duty inline-six turbo-diesel truck engine under steady medium load, rising smoothly from about 900 to 1,400 RPM and settling into a restrained cruise. Deep rhythmic combustion pulses become denser and slightly brighter with RPM; add subtle injector rattle, moderate turbo airflow and low exhaust resonance. Natural continuous engine sound, not a gear change. Clean mono recording, no speech, music, road noise, horns or other vehicles; no artificial reverb. Keep the ending suitable for crossfading into the beginning of a loop. Fictional unbranded engine; do not imitate a named vehicle or existing recording.

**High-load loop — `engine-high-load.wav`**

> Create an 8-to-10-second realistic close-miked sound effect of an original modern heavy-duty inline-six turbo-diesel truck engine pulling a heavy load, accelerating smoothly between about 1,400 and 2,100 RPM. Stronger low combustion pulses, fuller exhaust growl, more pronounced but restrained turbo whine and injector rattle; let the pitch and intensity rise naturally without clipping. Continuous engine under load, not a start, shift or passing vehicle. Clean mono recording, no speech, music, horns or other vehicles; no artificial reverb. Make the ending suitable for a short crossfade into a seamless loop. Fictional unbranded engine; do not imitate a named vehicle or existing recording.

**Start one-shot — `engine-start.wav`**

> Create a 2-to-3-second realistic sound effect of starting an original modern heavy-duty inline-six turbo-diesel truck engine in a quiet service garage: brief starter motor crank, a few uneven compression turns, ignition catching, then the engine settling into a steady low idle. Clear beginning and natural decay into idle; not a loop. Close, dry recording with subtle mechanical detail. No speech, music, alarm, horn or other vehicles. Fictional unbranded engine; do not imitate a named vehicle or existing recording.

**Stop one-shot — `engine-stop.wav`**

> Create a 1-to-2-second realistic sound effect of an original modern heavy-duty inline-six turbo-diesel truck engine shutting down: fuel cut, falling RPM, a few diminishing compression pulses and a short natural mechanical spin-down to silence. Clear ending, not a loop. Close, dry recording with subtle injector and exhaust detail. No speech, music or other vehicles. Fictional unbranded engine; do not imitate a named vehicle or existing recording.

**Gear engagement one-shot — `gear-shift.wav`**

> Create a subtle 0.3-to-0.8-second close-miked sound effect of a heavy truck transmission engaging one gear: a short mechanical clunk with a soft air-actuated hiss and slight chassis resonance. One clean isolated transient, not a sequence and not a loop. Keep it quiet and restrained so it can sit under an engine sound. No speech, music, alarms or horns. Fictional unbranded truck; do not imitate a named vehicle or existing recording.

If offered, export WAV at 48 kHz / 24-bit. For the three loops, trim silence, choose a stable loop region, audition several repeats, and apply a short boundary crossfade; generated audio may not be seamless by itself. Do not loop the start/stop/shift one-shots. Convert only if needed, for example: `ffmpeg -i input.wav -ar 48000 -ac 1 -c:a pcm_s24le output.wav`. Keep original exports and the license/usage record outside Git until approved; place approved final assets under `public/audio/engine/`.

Integration steps for a future sample-backed `EngineAudio` layer:

1. Fetch each same-origin file after the user presses **START ENGINE**, call `decodeAudioData`, and cache the resulting `AudioBuffer`s in the existing `AudioContext`.
2. Run the three engine loops with `AudioBufferSourceNode.loop = true`; start at a shared audio time and maintain continuous phase.
3. Drive loop gains with `AudioParam.setTargetAtTime` using the existing `rpm` and `load` values (idle → mid-load → high-load crossfades); preserve the current synthesis as a low-level fallback while buffers load or fail.
4. Keep start/stop/gear effects as one-shots; continue switching the exterior/cabin low-pass, gain and short cabin convolution when the camera changes. Stop/disconnect sources on shutdown/dispose and retain the master volume/mute/compressor controls.

## Technical references

- KAGE Skills: mobile Three.js games, procedural vehicles, garage/interior modeling, camera controls, game audio/foley, HUD, optimization and playable-web-game testing (reviewed from the MIT-licensed `KAGE-cpu/Skills` repository).
- Three.js renderer and physically based materials: [WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer.html), [MeshStandardMaterial](https://threejs.org/docs/pages/MeshStandardMaterial.html), [MeshPhysicalMaterial](https://threejs.org/docs/pages/MeshPhysicalMaterial.html).
- Rapier JavaScript vehicle controller and scene queries: [vehicle controller](https://rapier.rs/docs/user_guides/javascript/vehicle_controller/), [scene queries](https://rapier.rs/docs/user_guides/javascript/scene_queries/).
- Browser sensors and Web Audio: [DeviceOrientation permission](https://developer.mozilla.org/en-US/docs/Web/API/DeviceOrientationEvent/requestPermission_static), [AudioParam](https://developer.mozilla.org/en-US/docs/Web/API/AudioParam), [Web Audio best practices](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices).
- Render static hosting: [Static Sites](https://render.com/docs/static-sites).

## Verification and release boundary

- **Automated:** `npm ci && npm run check` passed: 6 test files, 20 tests, and a production Vite build. `npm audit` reported 0 vulnerabilities.
- **Browser-emulated:** Chromium 158, 844 × 390 landscape, DPR 1, touch emulation, WebGL 2; visual and gameplay flow, natural W walk-up, touch pedal hold/release, the camera framing, physics and mocked tilt flow were checked. The captures live in `docs/qa/`.
- **Instrumented, not audibly verified:** Web AudioContext running and RPM/load targets changing were inspected in the emulator; no one listened to the sound output. The procedural audio is not a recording.
- **Not device-tested:** real Android orientation sensors/permission prompts, physical-phone GPU/frame rate, and listening on speakers/headphones. Do not treat mocked tilt as Android verification.
- **Not deployed:** `render.yaml` is configuration only. No Render service, production URL or deployment has been created.
