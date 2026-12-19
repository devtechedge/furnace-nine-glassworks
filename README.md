# FURNACE NINE: The Glassmaker's Night Shift

**Shape the heat. Save the light.**

[Live hotshop](https://furnace-nine-glassworks.vercel.app) | [Controls](docs/CONTROLS.md) | [Architecture](docs/ARCHITECTURE.md) | [Visual QA](docs/VISUAL_QA.md) | [Security](SECURITY.md)

[![CI](https://github.com/devtechedge/furnace-nine-glassworks/actions/workflows/ci.yml/badge.svg)](https://github.com/devtechedge/furnace-nine-glassworks/actions/workflows/ci.yml)
[![Vercel production](https://img.shields.io/badge/live-furnace--nine--glassworks.vercel.app-f4a23c)](https://furnace-nine-glassworks.vercel.app)
[![License: MIT](https://img.shields.io/badge/license-MIT-f4a23c)](LICENSE)

FURNACE NINE is an interactive 3D glassblowing hotshop at night, rendered
entirely from code. A brick melting furnace glows on the left, a glory hole
waits beside the shaping bench, and an annealing lehr stands open on the right
under a cool blue window. On the end of a rotating steel blowpipe sits a soft
gather of molten glass that you gather, centre, blow, shape, reheat, finish and
anneal into a finished vessel that stays on the specimen shelf.

![FURNACE NINE workshop overview](docs/screenshots/desktop-1440x900-01-overview.png)

## Try it

Live production URL: **https://furnace-nine-glassworks.vercel.app**

No account, install or backend is needed. The first usable frame arrives
without a loading screen, and every piece you finish stays in your browser.

### The night shift

1. **Gather** molten glass from Furnace Nine.
2. **Centre** the gather on the steel marver while the pipe spins.
3. **Blow** through the blowpipe to inflate the hollow profile.
4. **Shape** with wooden block, jacks, shears, paddle and marver at the aim
   height on the vessel.
5. **Reheat** at the glory hole when the glass cools and stiffens.
6. **Finish** the neck and rim, then transfer the piece to the annealing lehr.
7. **Anneal** slowly at `1x` or flip to `4x` speed.
8. **Reveal** the finished vessel on the specimen shelf with its form, colour,
   dimensions, volume, score and grade.

Prefer to experiment? Switch to **Free bench** and every tool, furnace and anneal
control opens at once. Built-in guidance still tells you what the primary action
will do next.

### Specimen gallery

Every annealed vessel is saved to local storage and displayed on the two-tier
brick shelf as a cold glass piece with a nameplate. The gallery drawer lets you
focus a piece on the shelf, export one specimen or the whole archive as JSON,
import a file or pasted JSON with field-level validation, delete pieces and copy
a share link. Share links carry only the bounded shape blueprint in a versioned
`?piece=` token and are validated before anything touches the shelf.

## Screenshots

Captured from the production build in Chromium with hardware WebGL.

| Desktop `1440x900` | | |
| --- | --- | --- |
| ![Furnace interior](docs/screenshots/desktop-1440x900-02-furnace.png) | ![Blowing on the bench](docs/screenshots/desktop-1440x900-03-bench.png) | ![Annealing lehr](docs/screenshots/desktop-1440x900-04-lehr.png) |
| **Furnace Interior** | **Shaping Bench, blowing a gather** | **Annealing Kiln** |
| ![Finished gallery](docs/screenshots/desktop-1440x900-05-gallery.png) | ![Gallery drawer](docs/screenshots/desktop-1440x900-06-gallery-drawer.png) | ![Reveal card](docs/screenshots/desktop-1440x900-07-reveal.png) |
| **Finished Gallery shelf** | **Specimen gallery drawer** | **Reveal with fresh specimen** |

| Phone `390x844` | | |
| --- | --- | --- |
| ![Phone overview](docs/screenshots/mobile-390x844-01-overview.png) | ![Phone stage sheet](docs/screenshots/mobile-390x844-03-stage-sheet.png) | ![Phone readings](docs/screenshots/mobile-390x844-04-readings-sheet.png) |
| **Portrait overview** | **Stage sheet, centring** | **Readings tab** |
| ![Phone gallery](docs/screenshots/mobile-390x844-05-gallery.png) | ![Phone gallery drawer](docs/screenshots/mobile-390x844-06-gallery-drawer.png) | ![Screen at 1280x720](docs/screenshots/desktop-1280x720-02-bench.png) |
| **Gallery camera** | **Gallery sheet** | **Laptop `1280x720`** |

The HUD-free `1280x640` social card lives at
[`docs/screenshots/social-preview.png`](docs/screenshots/social-preview.png).

## Run locally

Requirements: Node.js 22.12 or newer, npm 10 or newer, and a browser with WebGL2.

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # tsc --noEmit && vite build -> dist/
npm run preview      # http://localhost:4173
```

Useful scripts:

| Command | Purpose |
| --- | --- |
| `npm run verify` | Lint, typecheck, unit tests and production build in sequence. |
| `npm run lint` | ESLint 10 with type-aware TypeScript and React hooks rules. |
| `npm run typecheck` | Strict TypeScript check, no emit. |
| `npm run test` | Vitest unit suite, 11 files and 97 tests. |
| `npm run test:e2e` | Playwright suite, 15 desktop tests and 3 phone tests against `dist/`. |
| `npm run screenshots` | Rebuild `docs/screenshots/` with real browser captures. |

Quality can be pinned for testing with `?quality=high`, `?quality=medium` or
`?quality=low`.

## Stack

- **Runtime:** React 19.3, TypeScript 5.9 in strict mode, Vite 8.4.
- **3D:** Three.js 0.187 through React Three Fiber 9 and Drei 10, with a small
  `postprocessing` stack for selective bloom, vignette and ACES tone mapping.
- **State:** Zustand 5 holding a throttled HUD snapshot and UI state while a
  pure TypeScript engine owns all craft simulation.
- **Audio:** Web Audio synthesis only. No sample files.
- **Tests:** Vitest 5 for unit suites, Playwright 1.66 for browser suites,
  `pngjs` for luminance audits in dev scripts.
- **No physics dependency.** Every deformation rule is explicit and tested.

## Simulation model

The craft model is deterministic and physically inspired. It is designed for
readable cause and effect, not industrial accuracy, and makes no claim to be a
CFD or finite-element solver.

- **Heat is time.** Glass leaves the furnace at `1180 °C` in a `1215 °C` chamber
  and cools toward a `26 °C` room, staying workable for roughly 40 seconds.
  Blowing and tool contact add extra cooling. Workability maps `560 °C` to
  `1120 °C` on a smoothstep curve. Below about `760 °C` the guidance warns;
  tools refuse to bite at the stiff floor until the vessel is reheated at the
  glory hole.
- **Rotation keeps it round.** Pipe spin runs from `0` to `110 rpm` with an
  ideal zone above roughly `34 rpm`. Slow spin lets the gather slump and adds
  wobble; steady spin heals it. Symmetry is `1 - wobble`.
- **Pressure fills the form.** Blow pressure targets `0` to `12 kPa`. Each of
  the four form blueprints has its own inflation envelope, so a bulbous vessel
  wants more air than an elongated one. Blowing grows both radii and height;
  the guided blow stage completes at `68%` fill or more.
- **Tools edit real knots.** Wood block, jacks, shears, paddle and marver each
  apply a smooth falloff around the pointer height on the twelve radial knots.
  Radii clamp between `0.05 m` and `0.42 m`, and height clamps to keep geometry
  valid and self-intersection free. Every pass costs a little heat.
- **Finish and anneal.** Transfer takes `2.4 s` and opens the lehr door. The
  anneal runs for `30 s` at `1x` or `7.5 s` at `4x`. The first `16%` equalises
  at a soak temperature tied to entry heat; the rest follows a relaxed cooling
  curve toward ambient. Entry heat drives anneal quality, and a cold entry
  raises a thermal stress warning.
- **Score and form.** The projected score blends symmetry, smoothness,
  inflation, stroke variety and anneal quality into an `S` to `C` grade. The
  finished piece is classified from its actual profile as a rounded bottle,
  narrow-necked vase, bulbous vessel, elongated artisan form or freeform vessel.

The full rules live in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Procedural glass vessel

The hero vessel is a single indexed `BufferGeometry` generated by
`VesselSurface`:

- `72` radial segments and `40` profile samples along the height, sampled from
  `12` editable radial knots.
- Exterior rings from base to rim, a rolled rim bead, interior rings down to a
  recessed floor, plus an exterior base fan and interior floor fan.
- Wall thickness tapers from base to rim while a minimum inner radius keeps the
  interior clean.

Topology, indices and UVs are allocated once. Every blow, tool pass, marver roll
or profile change rewrites the position attribute in place and recomputes
normals. Nothing is reallocated per frame. The glass uses
`MeshPhysicalMaterial` with transmission, index of refraction `1.47`, thickness,
colour-dependent attenuation, clearcoat and a generated environment map. Its
emissive colour, intensity, roughness and transmission are driven by the same
temperature value that drives workability, so the glass burns pale orange when
molten and clears into tinted, reflective amber, cobalt or sea-green glass as it
cools. The low quality tier swaps transmission for a lighter transparent
material so weaker GPUs still see tint, glow and reflections.

## Workshop and visual design

Everything in the building is built in code:

- **Architecture and props:** refractory brick furnace and hood, soot-darkened
  arch, glory hole, two-rail workbench with marver and carriage, tool wall,
  counter, jars, buckets, crates, glass fragments, stools, annealing lehr with
  sliding door and pressure dial, and a two-tier specimen shelf with engraved
  nameplates. Repeated arch bricks are instanced and materials are cached.
- **Night window:** a custom shader paints the arched window with a deep indigo
  gradient, drifting cloud bands, twinkling stars and a moon, providing the cool
  counterpoint to the warm workshop.
- **Procedural materials:** brick, wood grain, concrete, roughness maps, soot,
  glow sprites and labels are painted to canvases at startup with seeded
  variation.
- **Fire and atmosphere:** flames, embers, smoke puffs, sparks, localised haze
  cards and drifting dust motes are pooled or capped. High and medium tiers add
  selective bloom, vignette and ACES tone mapping; low skips the composer.
- **Sound:** furnace rumble, glory-hole roar, blowing air, glassy tool ticks and
  an anneal chime are synthesised on the fly with Web Audio and unlock on the
  first gesture.

## Controls

| Input | Action |
| --- | --- |
| Click / tap or `Space` | Contextual primary action: gather, blow, hold to centre, apply tool, toggle anneal speed, start new piece. |
| Press and hold pointer / `Space` | Blow, roll the marver, or repeat tool passes at the aim marker. |
| `A` / `D` | Slow down or speed up pipe rotation in `6 rpm` steps. |
| `1` to `5` | Select Wood block, Jacks, Shears, Paddle or Marver. |
| `C` | Cycle camera presets. |
| `G` | Open the specimen gallery. |
| `P` | Pause or resume the simulation. |
| `M` | Mute or unmute sound. |
| `H` | Open help and settings. |
| `Esc` | Close the topmost panel, drawer or inspection card. |
| Drag / wheel / right-drag | Orbit, zoom and pan with clamped damping. |
| Click a workshop object | Focus and open its inspection card. |

On phones, one finger orbits, two fingers pinch and pan, camera presets become a
scrollable chip row, and the bottom sheet holds Stage, Tools, Controls and
Readings tabs beneath a pinned primary action. Shortcuts ignore typing targets
and open modals. See [docs/CONTROLS.md](docs/CONTROLS.md) for the complete
reference.

## Architecture

| Area | Modules |
| --- | --- |
| Craft simulation | `src/simulation/`: constants, temperature, shaping, annealing, metrics, engine, specimen codec. |
| Editable profile and mesh | `src/geometry/`: radial knots and blueprints, `VesselSurface`, arch builders. |
| Materials and effects | `src/materials/`, `src/effects/`, `src/audio/`. |
| 3D scene | `src/scene/`: workshop, furnaces, bench, tools, blowpipe, vessel, lehr, shelf, camera rig, quality probe, frame driver. |
| State | `src/state/`: singleton engine bridge, persisted settings and specimens, pointer state. |
| Interface | `src/ui/`: HUD, stage tracker, tool rail, controls, readings, reveal card, inspector, gallery, help, toasts, shortcut guards. |
| Tests | `src/tests/` plus module tests; browser suites under `e2e/`. |

`SimulationDriver` clamps frame deltas to `2 s` and catches up in stable slices of
at most `50 ms`, so even a software rasteriser running at two frames per second
keeps the hotshop in real time. It publishes the React HUD snapshot at `10 Hz`,
smooths pipe travel and the lehr door in mutable state, feeds audio and updates
frame rate. The camera
rig resolves presets, inspection poses, per-slot shelf focus and portrait
framings through a pure pose module. Settings persist under
`furnace-nine:settings:v1`; up to `12` specimens persist under
`furnace-nine:specimens:v1` and are validated again on every boot.

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full diagram, rules
and interface notes.

## Performance, resilience and accessibility

- **Quality tiers:** high uses DPR up to `1.75`, shadows, multisampled bloom and
  full transmission; medium caps DPR at `1.25` with lighter post; low renders at
  DPR `1` without shadows, bloom or transmission.
- **Automatic selection:** `?quality=` wins first, then saved preference, then
  a renderer probe that sends software rasterisers to low. An unpinned FPS
  watchdog steps down at most twice when a `2.4 s` window averages under
  `23 fps` after warm-up.
- **Frame budget:** cached materials, instanced bricks, one points draw call for
  dust, pooled fire and spark meshes, a single hero vessel draw and no React
  state updates inside `useFrame`.
- **Resilience:** dual error boundaries, a WebGL capability gate with a plain
  unsupported screen, a context-lost overlay with reload action, storage guards
  for private browsing, and input validation on every import and share token.
- **Access:** labelled controls and dialogs, visible focus rings, `aria-pressed`
  and `aria-expanded` states, keyboard equivalent for every pointer action,
  44 px touch targets, reduced-motion defaults (calmer pipe spin, reduced
  transitions) and a dedicated phone layout that keeps the vessel in view
  without horizontal overflow.

## Testing and verification

- **Unit:** `npm run test` runs 11 Vitest files, 97 tests covering temperature,
  annealing, profile sampling, vessel topology, tool shaping, engine stages and
  reset, specimen validation and share tokens, camera poses, guidance copy,
  shortcut guards and store actions.
- **End-to-end:** `npm run test:e2e` runs 18 Playwright tests against the built
  preview. Desktop covers the complete guided shift, slow-rotation warning,
  persistence reload, free-bench loop, tools and settings, gallery export and
  import validation, share links, invalid links, clearing, keyboard guards,
  help quality and sound, reduced motion and 3D inspection card clicks through
  projected scene coordinates. Three phone tests at `390x844` with touch cover
  layout, tabs, camera chips, gallery, help, shelf focus and a full guided
  piece driven by taps and holds.
- **Build and CI:** `npm run verify` passes locally; GitHub Actions runs lint,
  typecheck, unit tests and build in one job, then Chromium end-to-end tests in
  a second job (`.github/workflows/ci.yml`). Linux runners have no GPU, so the
  browser suite pins low detail there (the same tier the app probe selects for
  software rasterisers) while local Windows GPU runs exercise high detail. Set
  `PW_SOFTWARE=1` to reproduce the software path locally.
- **Visual QA:** four documented refinement cycles and luminance audits are
  recorded in [docs/VISUAL_QA.md](docs/VISUAL_QA.md). Screenshots at `1440x900`,
  `1280x720` and `390x844` were inspected from real captures, and the capture
  run finishes with zero console errors.

Latest local verification before release:

```
lint ............ passed
typecheck ....... passed
unit tests ...... 11 files, 97 tests passed
e2e desktop ..... 15 tests passed
e2e phone ....... 3 tests passed
production build  passed (dist/ about 1.5 MB uncompressed across six files)
```

## Asset provenance

Every visual and audible element is original and generated inside the project:

- Geometry, textures, shaders, effects, icons and the favicon are authored in
  this repository and created at runtime or bundled from source.
- Sound is synthesised with the Web Audio API; there are no audio downloads.
- Typography uses local system font stacks, with no web font requests.
- There are no remote images, 3D models, HDRI files, CDNs, analytics or backend
  services. The app makes no third-party requests after loading its own bundle.
- No access tokens, API keys or credentials exist in source, commits or
  screenshots.

## Deployment

- **Production:** https://furnace-nine-glassworks.vercel.app on Vercel team
  `devtechedge1`, linked to `devtechedge/furnace-nine-glassworks`.
- **Build settings:** framework preset Vite, install `npm ci`, build
  `npm run build` (`tsc --noEmit && vite build`), output `dist`, pinned in
  `vercel.json`. No environment variables are required.
- **Status:** production deployment verified Ready and serving HTTP 200 with the
  current bundle hash. Pushes to `main` deploy through the Vercel Git
  integration.

## Repository layout

```
.
├── .github/workflows/ci.yml
├── docs/
│   ├── ARCHITECTURE.md
│   ├── CONTROLS.md
│   ├── VISUAL_QA.md
│   └── screenshots/
├── e2e/                  Playwright desktop and phone specs
├── public/favicon.svg
├── scripts/              screenshot capture and dev QA tools
├── src/
│   ├── audio/            Web Audio synthesis
│   ├── effects/          fire, smoke, haze, dust, post stack
│   ├── geometry/         vessel profile, hollow lathe, arch builders
│   ├── materials/        canvas textures, PBR cache, glass materials
│   ├── scene/            R3F workshop, camera, simulation driver
│   ├── simulation/       deterministic craft engine and specimen codec
│   ├── state/            Zustand store and pointer state
│   ├── tests/            unit tests for UI/state helpers
│   └── ui/               HUD, panels, gallery, help, shortcuts
├── CONTRIBUTING.md
├── LICENSE
├── SECURITY.md
├── index.html
├── playwright.config.ts
├── package.json
├── tsconfig.json
├── vite.config.ts
├── vercel.json
└── vitest.config.ts
```

## License

MIT. See [LICENSE](LICENSE). Contributions follow
[CONTRIBUTING.md](CONTRIBUTING.md); security notes live in
[SECURITY.md](SECURITY.md).
