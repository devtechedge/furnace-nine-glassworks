# Contributing to FURNACE NINE

Thanks for taking a look at the hotshop. Contributions that keep the craft
simulation honest, the scene readable and the bundle self-contained are
welcome.

## Getting started

Requirements: Node.js 22.12 or newer and npm 10 or newer. A browser with WebGL2
is needed to view the scene; Chromium is installed by Playwright for the
end-to-end suite.

```bash
npm install
npm run dev        # http://localhost:5173
npm run verify     # lint, typecheck, 111 unit tests across 12 files, production build
```

To run the browser suite, build first (Playwright previews `dist/`):

```bash
npm run build
npx playwright install chromium
npm run test:e2e   # 17 desktop tests plus 4 phone tests
```

Linux CI runners have no GPU and render through SwiftShader, so the desktop
specs pin `?quality=low` there, the tier the app's renderer probe selects for
software rasterisers. Local Windows GPU runs pin `?quality=high`. Set
`PW_SOFTWARE=1` before `npm run test:e2e` to check the software path locally.

## Project conventions

- **Pure simulation first.** Temperature, workability, shaping, annealing,
  metrics and specimen validation live in `src/geometry/` and
  `src/simulation/` as pure TypeScript. UI and scene files read from them; they
  never own physics rules.
- **No React state per frame.** Continuous motion runs through `useFrame` and
  mutable references. Zustand receives a throttled snapshot about 10 times a
  second from `SimulationDriver`.
- **Stable vessel topology.** The hero vessel is one indexed `BufferGeometry`.
  Profile edits rewrite position attributes and recompute normals in place. Do
  not allocate a new geometry per edit.
- **No external runtime assets.** Textures are painted on canvas, shaders and
  icons are inline, audio is synthesised with Web Audio. Keep it that way.
- **Tokens own every color.** Define semantic custom properties on `:root`,
  `[data-theme="dark"]` and `[data-theme="light"]` in `src/styles.css`. Component
  rules consume `var(--token)` values only, with no raw hex or `rgb()` colors.
  Dynamic reading colors also resolve to CSS custom properties.
- **Boot before paint.** `public/theme-boot.js` runs as a blocking classic
  script in the document head so a stored theme is applied before first paint.
  Keep its storage key, theme values and `theme-color` values in sync with
  `src/ui/theme.ts`; `src/tests/theme.test.ts` guards the contract.
- **Keep the interface warm and plain.** Copy uses sentence case, no em dashes,
  and describes craft actions rather than implementation machinery.

## Checks before opening a pull request

```bash
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:e2e
```

For visual changes, also refresh the documentation captures and commit the
updated images, including the mirrored social preview used by `og:image`:

```bash
npm run screenshots   # writes docs/screenshots and public/social-preview.png
```

Run `npm run build` again after screenshots so the preview and production
bundle include the refreshed `public/social-preview.png`.

## Commit style

Commits follow `type(scope): short imperative summary`, for example
`fix(simulation): keep marver centring from exceeding symmetry 1` or
`docs(readme): describe the annealing curve`. Keep changes focused and explain
the player-visible effect in the body when it is not obvious.

## Design boundaries

- Do not promise industrial accuracy. The model is deterministic and
  physically inspired, not a CFD or finite-element solver.
- Keep the five craft tools and eight guided stages meaningful: every control
  should change simulation state or move the scene in a visible way.
- Preserve WebGL fallbacks, keyboard guards while typing, reduced-motion
  behaviour, the persisted light and dark themes and the mobile bottom sheet
  when adding controls.
- Keep the CSP in `vercel.json` and `vite.config.ts` identical. Do not add
  inline scripts, remote fonts, remote images or third-party requests.
- New data import paths must validate through `validateSpecimen` or
  `parseSpecimenImport`.

By contributing, you agree that your changes are licensed under the MIT
License in this repository.
