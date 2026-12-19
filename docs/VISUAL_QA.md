# Visual and functional QA

FURNACE NINE was checked in a real Chromium browser through Playwright at
`1440x900`, `1280x720` and `390x844`, using hardware WebGL flags on Windows
(`--use-angle=d3d11`) so frame pacing and bloom match a normal desktop GPU.
The documentation captures in `docs/screenshots/` are generated from the
shipping production build by `npm run screenshots`. The latest pass also covers
the persisted light theme, the rightmost theme switch, overlay scrollbars,
production-like security headers and share metadata.

## Captured viewports

| Set | Files | Notes |
| --- | --- | --- |
| Desktop `1440x900` | `desktop-1440x900-01-overview.png` through `08-light.png` | Guided overview in both dark and cool titanium-silver light themes, furnace interior, shaping bench mid-blow, annealing kiln, finished gallery shelf, gallery drawer and an anneal reveal. Seeded archive holds five pieces across all four forms and all three colours. |
| Desktop `1280x720` | `desktop-1280x720-01-overview.png`, `02-bench.png`, `03-gallery.png` | A second laptop viewport confirming panel fit, dock width and shelf framing. |
| Phone `390x844` | `mobile-390x844-01-overview.png` through `06-gallery-drawer.png` | Portrait overview with the theme switch rightmost, bench after gather, expanded Stage sheet, Readings tab, gallery camera and gallery sheet. Captured at exactly `390x844` pixels with touch enabled. |
| Social card | `social-preview.png` | `1280x640` HUD-free hero at 574 KB (587,771 bytes), under GitHub's 1 MB limit. A byte-identical copy lives at `public/social-preview.png` for the site's `og:image` and `twitter:image`. |

The capture script fails with a non-zero exit code if any page error or console
error appears during capture. The final run reported no console errors.

## Deliberate refinement cycles

Each cycle started from a captured frame, named specific weaknesses and made
targeted code or data changes before capturing again.

### Cycle 1: furnace framing and heat readability

- **Observed:** the first Furnace Interior preset was tight against the hood
  and over-weighted in bloom, hiding the arch brickwork while the glory hole
  and bench lost context.
- **Changes:** reframed `CAMERA_POSES.furnace` to step back and look slightly
  across the arch, trimmed furnace bloom and emissive intensity, added soot
  gradients and arch brick instancing, and rebalanced the window fill against
  the fire heat.
- **Result:** the brick arch, hood, glowing interior and surrounding tools read
  together in one frame, and the overview keeps visible cool night sky behind
  the warm workshop.

### Cycle 2: gallery shelf lighting and aisle camera

- **Observed:** the first shelf shots were dim and the pieces sat in flat
  orange light; the initial gallery camera crowded the kiln and cropped the
  upper tier.
- **Changes:** moved the gallery preset into the aisle behind the annealing
  lehr, added a dedicated warm shelf light with a soft pool on the brickwork,
  raised glass clearcoat and environment intensity for cold pieces, and gave
  each piece a dark nameplate with a brass pin and readable label.
- **Result:** all twelve slots are framed without obstruction, amber, cobalt
  and sea-green vessels separate clearly against the brick and each silhouette
  reads from overview and close views.

### Cycle 3: shelf focus pose and inspector replacement

- **Observed:** choosing "View on shelf" left the camera on the wide gallery
  pose so a single specimen could not be read; opening an inspection card also
  stacked over the stage column and duplicated controls.
- **Changes:** added a per-slot `focusPose` in `cameraPoses.ts` so clicking or
  viewing a specimen eases into the aisle at close range; replaced the old
  stage column with a single contextual `InspectorPanel`; tied focused pieces
  to projected raycast clicks on the real mesh and nameplate.
- **Result:** focused pieces fill the frame at an angle that reveals wall
  thickness, tint and the interior; E2E tests click real 3D points for furnace,
  glory hole, tool wall, vessel, lehr and shelf and exercise actions inside the
  cards.

### Cycle 4: phone framing, top bar and bottom sheet

- **Observed:** on `390x844` the desktop canvas looked small and the right-hand
  control panel was unusable; the furnace and lehr shots cropped the key
  features and the primary action scrolled away.
- **Changes:** added `MOBILE_PULLBACK = 1.34` plus dedicated portrait poses for
  furnace and lehr (`MOBILE_POSES`), a portrait shelf framing centred on the
  occupied columns, a compact top bar with icon-only sound/pause/reset/help, a
  scrollable camera chip row and a tabbed bottom sheet that pins the primary
  action and auto-opens on reveal.
- **Result:** the hot glass stays visible between the strip and sheet on every
  stage, touch targets are at least 44 px, tabs switch without horizontal
  overflow and the mobile Playwright project completes the guided flow with
  touch taps and holds.

### Cycle 5: theme toggle, chrome and hardening polish

- **Observed:** the hotshop only had a dark palette, native scrollbars stayed
  always on over HUD panes, share metadata was sparse, and production had no
  explicit CSP or security headers. Narrow phones under 390 px clipped the
  rightmost theme switch when the full wordmark stayed visible.
- **Changes:** moved every color onto `:root`, dark and light tokens; added a
  36 px rightmost sun and moon switch with a cross-fading icon pair, a blocking
  classic boot script for zero-flash reloads, cool titanium-silver light tokens
  with darkened readings, hover and focus-within overlay scrollbars, robots.txt,
  canonical, Open Graph and Twitter metadata, and mirrored CSP and security
  headers in Vercel and the preview server.
- **Result:** theme choice survives reload before first paint, light panels
  keep readable contrast, scrollbars stay out of the way until a pane is active,
  touch keeps native bars, and the top bar fits without overlap at `390x844`,
  `375x844` and `360x844`. Desktop and phone browser tests now exercise the
  toggle, headers, metadata and scrollbar states alongside the original 15
  desktop flows.

## Luminance and layout checks

`scripts/audit.mjs` captured each viewport with and without the HUD, decoded
the pixels with `pngjs` and reported luminance percentiles, warm/cool pixel
shares, regional brightness and DOM layout metrics. Representative overview
frames from the original audit runs, kept only to confirm the dark,
warm-dominant art direction stayed intact:

| Viewport | Frame | Mean luminance | p99 | Warm share | Cool share | Dark fraction |
| --- | --- | --- | --- | --- | --- | --- |
| `1440x900` | HUD | 0.155 | 0.776 | 0.775 | 0.038 | 0.069 |
| `1440x900` | Scene | 0.152 | 0.728 | 0.778 | 0.079 | 0.121 |
| `1280x720` | HUD | 0.153 | 0.773 | 0.761 | 0.044 | 0.077 |
| `390x844` | HUD | 0.193 | 0.797 | 0.772 | 0.056 | 0.028 |
| `390x844` | Scene | 0.149 | 0.728 | 0.727 | 0.064 | 0.137 |

The measurements confirm the intended art direction: a dark, warm-dominant
frame with a small bright hot core and a consistent cool accent from the night
window. They are not used as a score, only as a sanity check for excess bloom,
crushed blacks or clipped highlights.

## Functional verification

### Guided and free craft flow

- The guided Playwright flow gathers, centres, blows to the fill target,
  shapes with multiple tools, reheats, narrows and finishes the neck, transfers,
  anneals at `4x`, saves the specimen and starts a new piece.
- A slow-rotation warning test confirms that low spin triggers guidance and
  clears when rotation is raised.
- The free-bench test gathers, holds to blow and watches fill rise, reheats,
  transfers, toggles anneal speed with the primary action, reveals a saved
  piece, starts fresh and toggles pause and sound.
- **Unit tests (12 files, 111 tests):** tool geometry changes, radial clamping,
  temperature-driven workability, reheat recovery, marver centring, annealing
  curves, theme parsing and toggle helpers, the CSS token contract and the
  boot-script sync check.
- **Browser tests (21 tests: 17 desktop, 4 phone):** theme toggle labels and icon
  cross-fade, light palette values, reload persistence before paint, CSP and
  security headers, Open Graph and Twitter tags, robots and social preview
  responses, hover and focus-within scrollbar reveal, plus the four phone tests
  including a 36 px theme target and no horizontal overflow.

### Persistence and input safety

- Seeded archives export as JSON, delete cleanly and survive a page reload from
  `localStorage`.
- Pasting invalid JSON, invalid radii or importing oversized lists shows
  specific validation errors and leaves the archive unchanged.
- Share links round-trip through `?piece=`, restore a shelf piece and clean the
  address bar; malformed tokens warn and start with a clean bench.
- Keyboard shortcuts ignore typing targets, pause while help or the gallery is
  open and restore reduced-motion defaults.
- Desktop and phone specs assert `scrollWidth <= innerWidth` on each captured
  layout; no horizontal overflow appeared at `1440x900`, `1280x720` or
  `390x844`. Focused width probes at `360`, `375` and `385` also confirmed the
  top bar does not overlap or clip the theme switch.

### Rendering health

- Every E2E spec collects page errors and console errors and asserts the list
  is empty; all specs passed.
- `expectLiveCanvas` confirms the canvas exists, has non-zero dimensions and a
  live WebGL context connected to the experience.
- Build output splits three.js, postprocessing and React vendor chunks; the
  production build completed without warnings beyond chunk size notes. The
  current `dist/` bundle is about 1.5 MB uncompressed across six files,
  served as static files with no remote asset requests.
- The WebGL gate, error boundary, context-lost overlay, quality watchdog and
  reduced-motion path were exercised through unit tests and manual browser
  checks.
- **Software rasteriser parity:** Linux CI has no GPU, so `playwright.config.ts`
  launches Chromium through SwiftShader there and the desktop specs pin
  `?quality=low`, the tier the app probe selects for software renderers. Local
  Windows GPU runs pin `?quality=high`; `PW_SOFTWARE=1` reproduces the CI path
  on a desktop GPU machine. Under that slow path the glass originally cooled
  past the stiff floor while the phone flow was still picking its third tool,
  so ambient cooling was relaxed to `k = 0.012 /s` (a gather stays workable for
  roughly `40 s`), the frame driver catches up to `2 s` of simulation in `50 ms`
  slices, the camera rig smooths poses on the same capped frame time so world
  clicks land after slow frames, the phone shaping
  step keeps the Tools sheet open while tapping the pinned action, pointer
  holds are timestamped so a tap that lands before a delayed catch-up frame
  only counts for the time it was really down, and the suite records rendered
  toast text so a brief notice still counts when the main thread is starved.
  Both projects pass on the software path as well as on hardware.

## Reproduce

```bash
npm run build
npm run screenshots     # refresh docs/screenshots and public/social-preview.png
npm run build           # include the refreshed public social preview in dist/
npx playwright test --project=desktop
npx playwright test --project=mobile
npm run verify
```

For the luminance audit and flow captures used during development:

```bash
node scripts/audit.mjs --url http://localhost:4173/?quality=high --w 1440 --h 900 --name overview
node scripts/views.mjs --hud --w 1440 --h 900
node scripts/flow.mjs
node scripts/analyze.mjs artifacts/views/*.png
```
