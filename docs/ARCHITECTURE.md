# Architecture

FURNACE NINE is a single-page, client-only React 19 application rendered with
Three.js through React Three Fiber. All craft rules run in pure TypeScript and
all visuals are generated at runtime from code. There is no backend, no remote
asset host and no runtime environment configuration.

```
main.tsx -> App.tsx
             |- ErrorBoundary
             |- WebGLGate ............... checks for a WebGL context first
             |- ErrorBoundary
             |- HotshopScene ........... R3F <Canvas>, quality DPR, context-lost overlay
             |    |- SimulationDriver .. steps engine, pipe/lehr motion, HUD sync, audio, FPS watchdog
             |    |- CameraRig ........ OrbitControls, preset/inspection/focus pose easing
             |    |- Environment ...... procedural env lightformers, key lights, shadows
             |    |- Workshop ......... brick shell, night window shader, clock, roof
             |    |- Furnaces ......... melting furnace, glory hole, fire and heat effects
             |    |- Workbench ........ rails, marver, carriage, tools on the bench
             |    |- ToolWall ......... rack, counter, jars, tool models
             |    |- Blowpipe ......... animated pipe, yoke and pipe-held gather
             |    |- VesselMesh ....... hero vessel, editable profile, pointer aim marker
             |    |- AnnealingLehr .... kiln shell, sliding door, interior glow, dial
             |    |- SpecimenShelf .... two-tier shelf of archived vessels and nameplates
             |    |- Clutter ......... buckets, crates, moulds, glass fragments
             |    |- Atmosphere ....... haze cards and drifting dust motes
             |    `- Post ............... selective bloom, vignette, ACES tone mapping
             `- Hud ................... desktop panels / mobile sheet, drawer, modals, toasts
```

## Module map

| Path | Responsibility |
| --- | --- |
| `src/simulation/constants.ts` | Typed tuning table (`SIM`), tool/colour/form/stage identifiers and stage copy. |
| `src/simulation/math.ts` | Clamp, lerp, smoothstep, seeded PRNG and small helpers shared by all modules. |
| `src/simulation/temperature.ts` | Workability curve, Newton cooling, glory-hole heating, hot glow colour and labels. |
| `src/simulation/shaping.ts` | Profile edits for the five tools, radial clamp guards and pass outcomes. |
| `src/simulation/annealing.ts` | Lehr soak and cool-down curve, entry heat quality and stress labels. |
| `src/simulation/metrics.ts` | Fill, neck ratio, symmetry, smoothness, volume, projected score and grade. |
| `src/simulation/engine.ts` | Mutable `CraftEngine`: phase, stage, activities, cooling, blowing, marver, tools, transfer, anneal, reset. |
| `src/simulation/specimen.ts` | Specimen creation, field-by-field validation, import parsing, export shape, bounded share token codec. |
| `src/geometry/vesselProfile.ts` | Twelve editable radial knots, spline sampling, wall thickness, form blueprints and form classification. |
| `src/geometry/vesselGeometry.ts` | `VesselSurface`: fixed-topology hollow lathe with in-place position updates. |
| `src/geometry/arch.ts` | Arched slab and arch ring builders used by furnace, window and lehr. |
| `src/materials/textures.ts` | Canvas-painted brick, wood, concrete, metal roughness, glow and label textures. |
| `src/materials/materials.ts` | Cached PBR material library for brick, timber, iron, steel, brass, soot and glass tints. |
| `src/materials/glass.ts` | Hero and shelf `MeshPhysicalMaterial` setup plus thermal colour/transmission blending. |
| `src/effects/` | Flame, embers, smoke, sparks, flickering lights, haze, dust motes, post-processing and shared frame state. |
| `src/audio/audio.ts` | Web Audio synthesised furnace rumble, glory-hole roar, blowing air, tool ticks and anneal chime. |
| `src/scene/` | R3F components for every object, the workshop layout, camera poses, quality detection and the frame driver. |
| `src/state/store.ts` | Zustand store bridging UI intent to the singleton engine, persistence and toasts. |
| `src/state/pointer.ts` | Mutable pointer aim and held input flags read inside the frame loop. |
| `src/ui/` | HUD panels, stage tracker, tool rail, readings, reveal card, inspector, gallery drawer, help, toasts, keymaps, theme helpers and toggle. |
| `public/theme-boot.js` | Blocking classic script that applies the stored theme before first paint. |
| `public/robots.txt`, `public/social-preview.png` | Static crawler policy and open-graph preview mirror copied into `dist/`. |
| `src/tests/` | Unit tests for camera poses, guidance copy, shortcut guards, store actions and theme helpers. |

Pure simulation and geometry tests sit beside their modules under
`src/simulation/` and `src/geometry/`.

## Frame loop and timing

`SimulationDriver` owns the bridge between real time and the engine:

- Frame delta from R3F is clamped to `2 s`, then stepped in slices of at most
  `0.05 s`. A delayed frame, such as a half-second software rasteriser frame,
  catches up across several small steps so the craft model stays in real time
  instead of falling into slow motion or taking one unstable jump. Background
  tabs still resume without replaying a long backlog. The camera rig smooths
  pose transitions on the same capped frame time.
- A pointer hold records `performance.now()` when pressed. Each frame advances
  the unheld part first, then only the held suffix with `pointerHeld` active,
  so a tap that lands just before a delayed catch-up frame cannot replay held
  tool passes it never earned.
- Wall-clock time is tracked separately for smoothed FPS reporting and the
  quality watchdog. It is capped at `1 s` so returning to a background tab does
  not create a spike.
- The HUD snapshot is published through Zustand at `10 Hz`. React never
  re-renders on every frame; meshes, shaders, fire and glass materials read
  mutable engine and frame state directly inside `useFrame`.
- Pause freezes simulation time, effects, audio and the FPS watchdog while the
  interface remains responsive.
- Audio and pipe travel are fed from the same clamped step, so sounds and
  motion stay aligned with the glass.

## Craft simulation model

The model is deterministic and physically inspired. It is not a computational
fluid dynamics or finite-element solver, and it does not claim industrial
accuracy.

### Temperature and workability

- The gather enters the pipe at `1180 °C` from a `1215 °C` furnace.
- Ambient cooling is Newton cooling with `k = 0.012 /s`. Blowing adds
  `0.009 /s` and tool contact adds `0.012 /s`. A fresh gather stays comfortably
  workable for roughly 40 seconds before the glow fades and the tools stop biting.
- Workability maps temperature from `560 °C` (unyielding) to `1120 °C`
  (fully plastic) through a smoothstep curve.
- Below the stiff threshold around `760 °C` the guidance warns; below the
  working floor tools reject the pass with a toast asking for a reheat.
- Reheating at the glory hole approaches `1200 °C` with a `320 °C/s` rate over
  a fixed `2.8 s` animation.
- Emissive glow, clearcoat, roughness and transmission are driven from the same
  temperature value, so the glass visibly goes from pale molten orange to
  clear tinted glass as it cools.

### Blowing, rotation and symmetry

- Blow pressure is a target from `0` to `12 kPa`, smoothed by the engine.
  Each vessel blueprint defines its own inflation envelope; fill fraction is
  measured against that envelope, not just a radius scale.
- Blowing raises the profile radii toward the blueprint, grows `heightScale`
  and adds air cooling. Target pressure and steady spin produce cleaner,
  fuller forms.
- Low rotation (below roughly `34 rpm`) lets the gather slump and adds wobble.
  Steady rotation heals wobble. Symmetry equals `1 - wobble`.
- The guided blow stage completes when fill reaches `68%` or more.
- The marver pass centres the gather on the steel plate and helps completion of
  the guided centre stage.

### Tools

All five tools operate on the twelve radial knots through smooth local
falloffs around the pointer height `u`. Each pass clamps radii between
`0.05 m` and `0.42 m` and clamps height scale so geometry can never invert.

| Tool | Effect on profile | Heat cost | Guided role |
| --- | --- | --- | --- |
| Wood block | Smooths and rounds the belly band toward the local mean. | `13 °C` | Counts as a shaping pass. |
| Jacks | Pinches a narrower neck and draws the shoulder upward. | `15 °C` | Primary neck-finishing tool. |
| Shears | Trims and tidies the rim region. | `19 °C` | Finishes the lip during `finish`. |
| Paddle | Widens and flattens a selected band. | `13 °C` | Counts as a shaping pass. |
| Marver | Centres the gather and sets the base on the steel plate. | `8 °C` | Completes the centre stage. |

Guided shaping requires at least three shape passes with at least two distinct
tools among block, jacks, shears, paddle and marver. Finishing requires a neck
to belly ratio of `0.72` or less plus at least one pass since the last reheat.

### Annealing and scoring

- Transfer takes `2.4 s`, opens the lehr door and seats the vessel inside.
- The anneal runs for `30 s` at `1x`, or `7.5 s` at `4x`.
- The first `16%` of the cycle equalises at a soak temperature between the
  entry heat and `600 °C`; the rest relaxes toward ambient along a smooth
  `(1 - q)^2.2` curve.
- Anneal quality is derived from the entry temperature and peaks at an ideal
  entry of `560 °C`. Entering below `400 °C` is flagged as thermal stress risk.
- The projected craft score is a weighted blend of symmetry, smoothness,
  inflation, stroke variety and anneal quality, graded `S`, `A`, `B` or `C`.
- A finished piece is classified into rounded bottle, narrow-necked vase,
  bulbous vessel, elongated artisan form or a freeform vessel from its actual
  profile. Classification never mutates the geometry.

## Procedural glass vessel

`VesselSurface` builds one indexed `BufferGeometry` per live vessel:

- `72` radial segments, `40` profile samples along the height, derived from the
  `12` editable radial knots.
- Exterior rings from base to rim, a rolled rim bead at the lip, interior rings
  from rim to floor, a recessed exterior base fan and an interior floor fan.
- Wall thickness narrows from base to rim, and the interior profile keeps a
  minimum inner radius so the interior cannot cross itself.
- Topology, index buffer and UVs are allocated once. Profile changes only
  rewrite the position attribute in place and recompute vertex normals.
- Blowing, tools, the marver and specimen shapes all feed the same knot array,
  so the finished shelf vessel is a faithful cold copy of the worked glass.

The high and medium tiers use `MeshPhysicalMaterial` with transmission, IOR
`1.47`, thickness, colour-dependent attenuation, clearcoat and an environment
map generated in-scene. The low tier swaps transmission for a lighter
transparent physical material so software rasterisers still show tint, glow
and reflections.

## Workshop construction and art direction

- **Shell and details:** brick walls, concrete floor, timber roof trusses,
  arched furnace openings, hood and stack, workbench with two steel rails,
  marver, carriage, tool wall, counter cabinet, jars, buckets, crates and
  glass clutter are assembled from reusable three.js primitives and shared
  materials. Repeated arch bricks use instancing.
- **Night contrast:** a custom shader paints the arched rear window with a
  deep indigo gradient, drifting cloud bands, twinkling stars and a moon. A
  cool directional beam crosses the room while furnace, glory hole and lehr
  carry flickering warm light.
- **Materials:** brick, wood grain, concrete, metal roughness, soot and glow
  sprites are painted to canvases at startup with seeded variation. Every
  material is cached by its parameters and disposed with its owner.
- **Atmosphere:** flames, embers, smoke puffs and tool sparks are lightweight
  pooled meshes and sprites with capped counts. Haze cards sit over the hot
  openings and about 120 dust motes drift above the bench (`54` on low).
- **Post stack:** high and medium tiers add selective bloom, a gentle vignette
  and ACES filmic tone mapping. Low skips the composer entirely.
- **Sound:** Web Audio oscillators and noise buffers synthesise a furnace
  rumble, glory-hole roar, blow air hiss, glassy tool ticks and an anneal
  chime. The context starts on the first gesture and fails silently.
- **Camera:** five presets (Workshop Overview, Furnace Interior, Shaping Bench,
  Annealing Kiln, Finished Gallery), object inspection poses, a per-slot shelf
  focus pose and dedicated portrait framings for phones. Damped OrbitControls
  clamp distance and polar angle, and a manual drag cancels any in-flight ease.

## State, persistence and sharing

- `src/state/store.ts` holds UI state and a throttled `hud` snapshot. Actions
  call into the singleton `engine`; there is no duplicated physics state in
  React.
- Settings (`muted`, `quality`, `mode`, `selectedTool`) persist under
  `furnace-nine:settings:v1`.
- Up to `12` specimens persist under `furnace-nine:specimens:v1`. The newest
  piece sits first and the first twelve are physical pieces on the shelf.
- Exports write validated specimen records or a gallery array as JSON
  downloads. Imports accept either one specimen or an array, check every field
  and report item-level errors (for example an invalid radius at a specific
  index) instead of failing silently.
- Share links encode only the bounded shape blueprint: colour, intended form,
  12 radii, height scale, wobble, anneal quality and a trimmed name, wrapped in
  a versioned base64url payload. A token must match a strict character set and
  schema; invalid tokens warn and fall back to a clean bench.

## Interface architecture

- **Desktop:** a compact top bar (brand, guided/free switch, gallery badge,
  sound, pause, reset, help and the rightmost theme switch), a left
  stage/guidance column, a right tool rail, craft controls and live readings, a
  bottom camera dock, the primary action, the reveal card and contextual
  inspector panels.
- **Phone:** a compact top bar with the theme switch rightmost, stage strip,
  scrollable camera chips and a bottom sheet with four tabs: Stage, Tools,
  Controls and Readings. The primary action stays pinned in the sheet header.
  The sheet auto-opens on the reveal. Below 390 px the brand wordmark hides so
  the flame mark, mode switch and all action targets never collide.
- **Inspection:** clicking the furnace, glory hole, blowpipe, tool wall, vessel,
  lehr or shelf opens a contextual card and eases the camera to a close pose.
  Cards expose real actions such as gather, reheat, select tool, apply the
  selected tool, anneal speed and opening the gallery.
- **Shortcuts:** a pure keymap module decides which key is which action and when
  typing targets or open modals must block gameplay keys. The window-level hook
  handles keydown, keyup and blur so a lost focus never leaves the pipe blowing.
- **Resilience and access:** error boundaries wrap the canvas and app shell,
  `WebGLGate` shows a plain unsupported screen when no context exists, and a
  context-lost overlay offers a reload. Quality is chosen from the `?quality=`
  URL pin, then stored choice, then a renderer probe. A watchdog can step down
  from high to medium to low when unpinned quality runs below target frame rate,
  at most two steps. Reduced motion starts the pipe at a calmer rotation and
  shrinks interface transitions.

## Theme, chrome and security headers

- **Tokenized palettes:** semantic custom properties are declared on `:root`,
  `[data-theme="dark"]` and `[data-theme="light"]` at the top of
  `src/styles.css`. Dark is a warm night-shift palette; light is a cool
  titanium-silver palette with darkened text and dynamic reading tones. Every
  component rule below the reset consumes tokens, and unit tests assert there
  are no raw color literals in component rules or undefined `var(--...)` names.
- **Theme boot and toggle:** `public/theme-boot.js` is the first script in
  `index.html`, loads synchronously before the stylesheet paints, reads
  `furnace-nine:theme:v1` defensively and sets `data-theme`, `style.colorScheme`
  and `meta[name="theme-color"]`. `ThemeToggle` renders the rightmost action in
  the top bar with stacked sun and moon icons that cross-fade (opacity, scale
  and blur, 0.3 s), a 36 px hit target, and an action label that names the
  destination mode. `src/ui/theme.ts` holds the shared pure helpers and never
  throws when storage is unavailable.
- **Overlay scrollbars:** inside `@media (hover: hover)`, scrolling panes
  (`.hud-left`, `.hud-right`, `.drawer-list`, `.modal`, `.modal-scrim`,
  `.sheet-body`, `.inspector`, `.paste-box textarea`) use
  `scrollbar-width: thin`, transparent `scrollbar-color` and transparent WebKit
  thumbs until that pane is hovered or contains focus. WebKit scrollbar buttons
  stay hidden. Touch devices keep native scrollbars, and the document bar is
  never hover-gated.
- **Headers and metadata:** `vercel.json` applies CSP, nosniff, frame denial,
  referrer policy and permissions policy to every path, plus immutable caching
  for `/assets/`. `vite.config.ts` mirrors those headers in `vite preview` so
  Playwright enforces the same CSP. `index.html` ships canonical, Open Graph,
  Twitter card, color-scheme, favicon and theme-color metadata pointing at the
  production alias. The boot file is an external classic script so
  `script-src 'self'` holds with no inline JavaScript.

## Testing architecture

- **Unit tests (Vitest, 12 files, 111 tests):** temperature and annealing
  curves, profile sampling and wall thickness, vessel topology and in-place
  updates, shaping outcomes for each tool, engine stages and reset behaviour,
  specimen validation and share token round trips, camera pose resolution for
  desktop/phone/shelf focus, guidance copy, shortcut typing guards, store
  actions and the theme model, stylesheet token contract and boot-script sync.
- **End-to-end tests (Playwright, 21 tests):** real Chromium with hardware WebGL
  flags on Windows (`d3d11`) or SwiftShader on Linux CI. Desktop runs 17 tests
  covering the full guided shift, free bench craft loop, gallery
  import/export/share, help, settings persistence, reduced motion, shortcut
  guards, 3D inspection card clicks through projected screen coordinates, theme
  persistence before paint, icon cross-fade, hardened headers, share metadata
  and hover-reveal scrollbars. A separate phone project runs 4 tests at
  `390x844` with touch enabled and drives the bottom sheet, guided flow,
  gallery and theme persistence.
- **Visual QA tools:** `scripts/capture-screenshots.mjs` produces the
  documentation set including a light-theme overview and mirrors the social
  preview into `public/`, while `scripts/audit.mjs`, `scripts/views.mjs`,
  `scripts/flow.mjs` and `scripts/analyze.mjs` support luminance audits and
  flow captures. See [VISUAL_QA.md](./VISUAL_QA.md).
