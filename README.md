# FURNACE NINE: The Glassmaker's Night Shift

Gather molten glass, blow and shape a vessel with five traditional tools, then anneal it into a cold specimen for the shelf. An interactive, fully procedural 3D glassblowing hotshop at night.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-f4a23c?logo=vercel&logoColor=white)](https://furnace-nine-glassworks.vercel.app)
[![CI](https://github.com/devtechedge/furnace-nine-glassworks/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/devtechedge/furnace-nine-glassworks/actions/workflows/ci.yml)
[![React 19](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-0.187-black?logo=three.js&logoColor=white)](https://threejs.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)](https://vite.dev/)
[![License](https://img.shields.io/badge/License-MIT-2f855a)](LICENSE)

---

## Live Demo

**https://furnace-nine-glassworks.vercel.app**

> **Status:** Static client-side build with no backend, accounts, cookies or environment variables. The simulation, procedural scene and synthesised audio run entirely in the browser. Finished vessels and the light or dark theme choice stay in `localStorage` on that device.

Open the hotshop and press **Gather molten glass**. The in-app **Help** panel lists every shortcut and setting.

---

## Screenshots

| Overview | Shaping bench |
| --- | --- |
| ![Workshop overview](docs/screenshots/desktop-1440x900-01-overview.png) | ![Blowing a gather on the shaping bench](docs/screenshots/desktop-1440x900-03-bench.png) |

| Finished gallery | Annealing reveal |
| --- | --- |
| ![Two-tier specimen shelf](docs/screenshots/desktop-1440x900-05-gallery.png) | ![Reveal card with a fresh specimen](docs/screenshots/desktop-1440x900-07-reveal.png) |

| Phone overview |
| --- |
| ![Phone layout at 390x844](docs/screenshots/mobile-390x844-01-overview.png) |

---

## Features

- **Guided shift or Free bench:** follow eight guided stages from gather to reveal, or unlock every furnace, tool and anneal control at once.
- **Heat you can read:** glass leaves Furnace Nine at 1180 °C, stiffens as it cools, recovers at the glory hole and anneals at 1x or 4x speed.
- **Shaping that changes the vessel:** pipe rotation, blow pressure and four intended form blueprints shape a 12-knot profile with Wood block, Jacks, Shears, Paddle and Marver.
- **Procedural night hotshop:** brick furnace, glory hole, shaping bench, tool wall, annealing lehr and specimen shelf are built in code alongside a shader night window, fire, smoke, sparks, haze and selective bloom.
- **Synthesised sound:** furnace rumble, glory-hole roar, blowing air, glassy tool ticks and an anneal chime are generated with Web Audio; no samples are downloaded.
- **Specimen shelf:** up to 12 finished vessels persist locally, classified by actual form and graded S to C, with JSON export, validated import and bounded share links.
- **Light and dark chrome:** a persisted sun and moon switch swaps the warm night palette for cool titanium silver, with token-only CSS and overlay scrollbars that reveal on pane hover or focus.
- **Built to stay usable:** keyboard equivalents, labelled dialogs, visible focus, reduced-motion defaults, a WebGL fallback gate and a dedicated portrait layout with a tabbed bottom sheet.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19.3, TypeScript 5.9 strict, Vite 8.4 |
| 3D | Three.js 0.187, React Three Fiber 9, Drei 10, selective `postprocessing` bloom and ACES tone mapping |
| State | Zustand 5 holding UI state and a throttled 10 Hz HUD snapshot over a pure TypeScript craft engine |
| Audio | Web Audio synthesis only, no sample files |
| Backend / Auth | None, static client-only app with no accounts or cookies |
| Device storage | Browser `localStorage` for settings, theme and up to 12 saved specimens |
| Tests | Vitest 5 for unit suites, Playwright 1.66 for desktop and phone browser flows |
| Hosting | Vercel static production deployment with CSP and security headers |
| CI | GitHub Actions, Node 22, npm cache, production build before Playwright |

---

## Quick Start

Requirements: Node.js 22.12 or newer, npm 10 or newer, and a browser with WebGL2.

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # strict typecheck and production bundle in dist/
npm run preview      # http://localhost:4173
```

Run the full local verification and browser suites:

```bash
npm run verify       # ESLint, strict typecheck, unit tests, production build
npm run test:e2e     # builds must be current; starts preview on port 4173
```

Pin a quality tier while testing with `?quality=high`, `?quality=medium` or `?quality=low`.

The unit suite covers 12 files and 109 tests across temperature, annealing, profile sampling, vessel topology, shaping, engine stages, specimen validation, share tokens, camera poses, guidance, shortcuts, store actions and theme helpers. Playwright runs 21 browser tests: 17 on desktop at 1440x900 and 4 on a touch phone project at 390x844. On Linux CI the browser suite uses SwiftShader and pins `?quality=low`; Windows hardware runs exercise the high tier.

Every model, texture, shader, icon, favicon and sound is original and generated inside this repository. There are no remote assets, web fonts, analytics, API keys or third-party runtime requests.

---

## License

MIT. See [LICENSE](LICENSE).
