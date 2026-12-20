# KAGE Truck Simulator — implementation plan

## Repository audit

The KAGE GAMES checkout is an otherwise empty repository: the only tracked file is `KAGE GAMES (test file)` (contents: `Hello`). There is no existing architecture, framework, renderer, dependency manifest, game system, asset directory, or deployment configuration to replace. The simulator will be isolated under `projects/kage-truck-simulator/`; the existing test file will be preserved.

The supplied 1672 × 941 image is the visual authority for the opening composition: a glossy black KAGE cab, blue/purple accents, luminous industrial garage, wet concrete, top-right speed/gear readout, left action rail, and two lower camera previews. It will guide proportions, palette, camera framing, and HUD layout; it will not be used as a rendered background or truck texture.

## Relevant KAGE SKILLS reviewed

From `KAGE-cpu/Skills` (MIT-licensed skills repository):

- `game-development/model-procedural-3d-cars` — measured hard points, silhouette-first modeling, coherent cockpit/lamps, wheel placement, and review in motion.
- `game-development/build-mobile-threejs-games` — landscape/touch-first HUD, reachable controls, orientation changes, and mobile QA.
- `game-development/build-ultra-realistic-game-interiors` — fixed comparison camera, scale, practical light, material order, and moving-camera review.
- `game-development/build-custom-car-garages` — reflective vehicle presentation and shared vehicle/garage conventions.
- `game-development/build-game-camera-controls` — independent camera target smoothing, readable follow views, bounds, and reduced-motion behavior.
- `game-development/build-game-audio-feedback` and `author-game-foley` — user-gesture audio unlock, state-driven cues, bounded nodes, and in-context listening.
- `game-development/build-retrofuturistic-3d-worlds`, `build-japanese-driving-towns`, and `author-game-levels` — route readability, scale, collision/visual separation, source-motivated lights, and fixed-view comparison.
- `game-development/design-glass-game-hud` — legible translucent controls over bright and dark gameplay.
- `game-development/optimize-threejs-games`, `test-playable-web-games`, and `ship-web-games` — representative mobile budgets, repeatable journey tests, and truthful release proof.
- `3d/3d-high-poly-models`, `3d/3d-high-resolution-textures`, `3d/3d-modular-buildings`, and `3d/3d-sky-background` — detail by camera distance, PBR/color-space correctness, structural architecture, and coherent sky/lighting.

The inspected skills repository has no dedicated truck-physics skill; vehicle dynamics will follow the Rapier vehicle-controller documentation and be validated independently.

## Technical approach

1. **Stack and boundaries:** standalone Vite + vanilla JavaScript, Three.js for the WebGL scene, Rapier 3D for the vehicle and collision/query layer, and the browser Web Audio API for responsive engine synthesis. Keep world, vehicle model, physics, input, audio, camera, and HUD in separate modules; avoid a second frontend framework.
2. **Visual vertical slice:** procedurally model one original cab-over 6×4 tractor, six steer/drive wheels, detailed grille/lights/mirrors/chassis, KAGE and 影 canvas-decal branding, matching cockpit, one lit service-bay garage, animated door, wet concrete, and one short curving road with a restrained landscape. Use shared PBR material definitions, motivated strip/practical lights, one-time environment capture/reflection support, and the reference's black/blue/violet palette. Use one WebGL renderer with a hero view and two live camera previews to echo the reference layout.
3. **Interaction and simulation:** implement an explicit on-foot / entering / cabin / driving state flow; Rapier character-controller movement and proximity/raycast entry interaction; a fixed-step Rapier vehicle-controller simulation with spring/raycast wheels, engine force, brake force, reverse, steering, gear selection, collision proxies, and road bounds. Mirror the same steering/speed/RPM state into the visible wheel, digital cluster, and HUD.
4. **Mobile controls:** landscape-first, responsive full-screen layout with a portrait rotate prompt; request motion permission from a user gesture where required; calibrate a neutral tilt baseline; dead-zone, sensitivity, and smoothing controls; always provide touch-steer and keyboard fallback. Request fullscreen/orientation lock only from a user gesture and degrade gracefully.
5. **Audio:** unlock from the engine-start gesture. Build a continuously controlled, layered Web Audio diesel-like engine (idle/combustion harmonics, intake/exhaust noise, load, RPM pitch, coast-down, start/stop, gear transient, brake, cabin filtering/reverb) rather than a constant clip. Verify audible parameter response; do not label it a recorded/professional engine. If it does not meet that bar, document an ElevenLabs SFX v3 generation prompt and loop/one-shot asset integration path as a follow-up.
6. **Deployment and quality:** production Vite static build, root-level Render Blueprint targeting the dedicated project folder, HTTPS-dependent sensor handling, no secrets/environment variables. Cap mobile pixel ratio and shadow cost, reuse geometry/materials, instance repeated props, and avoid costly per-frame allocations. Add automated tests for control/physics/state helpers; perform browser smoke and fixed 16:9 visual checks when a browser is available, otherwise provide a reproducible manual checklist and report unexecuted browser/device checks.

## Research references

- Three.js `WebGLRenderer`, PBR materials, color-space handling: <https://threejs.org/docs/pages/WebGLRenderer.html>, <https://threejs.org/docs/pages/MeshStandardMaterial.html>, <https://threejs.org/docs/pages/MeshPhysicalMaterial.html>
- Rapier JavaScript vehicle controller and scene queries: <https://rapier.rs/docs/user_guides/javascript/vehicle_controller/>, <https://rapier.rs/docs/user_guides/javascript/scene_queries/>
- Browser tilt permission and audio parameter automation: <https://developer.mozilla.org/en-US/docs/Web/API/DeviceOrientationEvent/requestPermission_static>, <https://developer.mozilla.org/en-US/docs/Web/API/AudioParam>, <https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices>
- SCS Software engineering notes on physics/coasting/engine load and cabin sound attenuation: <https://blog.scssoft.com/2026/01/158-update-physics-collisions-changes.html>, <https://blog.scssoft.com/2021/12/euro-truck-simulator-2-143-update.html>
- Render static-site setup and HTTPS: <https://render.com/docs/static-sites>
- If authored engine layers need replacement: ElevenLabs Sound Effects v3 model/API documentation: <https://elevenlabs.io/docs/overview/capabilities/sound-effects>, <https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert>

## Implementation and verification record — 2026-12-20

- The production build uses `@dimforge/rapier3d@0.21.0`; Vite emits Rapier's WASM as a separate hashed asset and lazy-loads the physics module. Browser QA executed the WASM-backed scene. `@dimforge/rapier3d-compat@0.21.0` remains development-only for Vitest physics integration tests.
- Final `npm ci && npm run check` result: 6 test files / 20 tests passed and the production Vite build succeeded. `npm audit` reported zero vulnerabilities. Coverage includes steering/input, tilt, game state, vehicle dynamics, safe exit-speed, low-speed braking and camera transitions.
- Mobile browser QA used Chromium 158 at 844 × 390, DPR 1, with touch emulation. WebGL 2 initialized, and no page, console or request errors were reported. Natural W input reached the driver-door proximity area; entry, engine start and the corrected exterior camera transition worked. CDP touch input held/released the accelerator and brake; 423 fixed steps reached about 21.9 km/h and 1,515 RPM. Parameter instrumentation showed the synthesized engine layer respond to load; output was not listened to.
- A stop/exit issue was found and fixed: sustained full braking previously pushed the truck into reverse at very low speed. Brake force now fades near zero and clamps horizontal velocity at a small stopped epsilon while braking; exit is rejected above 0.18 m/s and a full parking brake holds during the exit transition. A browser physics run ended at 0 m/s after exit.
- Tilt permission/orientation were stubbed in Chromium (permission granted by a mock; gamma and calibration injected). This verifies app flow only. Real Android sensor/permission behavior and physical-device performance remain untested. Listening to engine audio also remains outstanding; no generated clips are included. The README contains optional ElevenLabs SFX v3 prompts and workflow, not a judgment that generated audio is required.
- The four retained `docs/qa/mobile-*.png` captures show the walk-up, cabin idle, corrected exterior engine-on framing and exterior driving. The reference image remains reference-only. The Render Static Site Blueprint is provided at repository root but has not been imported; no deployment has occurred.
