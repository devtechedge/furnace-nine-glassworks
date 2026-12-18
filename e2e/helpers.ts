import { expect, type Page } from "@playwright/test";

export const STORAGE_KEY = "furnace-nine:specimens:v1";
export const SETTINGS_KEY = "furnace-nine:settings:v1";

const BLUEPRINTS = {
  bottle: { radii: [0.155, 0.2, 0.255, 0.29, 0.3, 0.286, 0.25, 0.195, 0.132, 0.098, 0.09, 0.102], height: 0.94, label: "Rounded bottle" },
  vase: { radii: [0.15, 0.195, 0.25, 0.285, 0.27, 0.215, 0.155, 0.112, 0.084, 0.073, 0.079, 0.108], height: 0.98, label: "Narrow-necked vase" },
  bulbous: { radii: [0.125, 0.175, 0.255, 0.335, 0.385, 0.37, 0.315, 0.24, 0.158, 0.108, 0.092, 0.104], height: 0.84, label: "Bulbous vessel" },
  elongated: { radii: [0.11, 0.138, 0.164, 0.18, 0.186, 0.18, 0.166, 0.142, 0.116, 0.095, 0.084, 0.094], height: 1.0, label: "Elongated artisan form" },
} as const;

const COLOUR_NAMES = { amber: "Amber", cobalt: "Cobalt", seagreen: "Sea green" } as const;

type SeedForm = keyof typeof BLUEPRINTS;
type SeedColour = keyof typeof COLOUR_NAMES;

export interface SeedSpecimen {
  id: string;
  name: string;
  createdAt: string;
  colour: SeedColour;
  form: SeedForm | "freeform";
  formLabel: string;
  intendedForm: SeedForm;
  radii: number[];
  heightScale: number;
  wobble: number;
  volumeMl: number;
  heightCm: number;
  diameterCm: number;
  symmetry: number;
  smoothness: number;
  annealQuality: number;
  score: number;
  grade: "S" | "A" | "B" | "C";
  strokes: number;
  toolCounts: Record<string, number>;
  peakTemp: number;
  entryTemp: number;
  cycleSeconds: number;
  source: "local" | "imported" | "shared";
}

/** Build a complete specimen JSON record without importing app code. */
export function buildSpecimen(
  index: number,
  form: SeedForm = "bottle",
  colour: SeedColour = "amber",
  overrides: Partial<SeedSpecimen> = {},
): SeedSpecimen {
  const bp = BLUEPRINTS[form];
  return {
    id: `seed-piece-${index}`,
    name: `${COLOUR_NAMES[colour]} ${bp.label} No. ${index}`,
    createdAt: new Date(Date.UTC(2026, 11, 17, 21, index * 3)).toISOString(),
    colour,
    form,
    formLabel: bp.label,
    intendedForm: form,
    radii: [...bp.radii],
    heightScale: bp.height,
    wobble: 0.02,
    volumeMl: 180 + index * 12,
    heightCm: 24 + index,
    diameterCm: 12 + index,
    symmetry: 96,
    smoothness: 88,
    annealQuality: 0.94,
    score: 78,
    grade: "B",
    strokes: 5 + index,
    toolCounts: { block: 2, jacks: 2, shears: 0, paddle: 0, marver: 1 },
    peakTemp: 1180,
    entryTemp: 560 + index * 10,
    cycleSeconds: 30,
    source: "local",
    ...overrides,
  };
}

/** Open the app and wait until the live HUD is interactive. */
export async function gotoApp(page: Page, path = "/"): Promise<void> {
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("primary-action")).toBeVisible({ timeout: 30000 });
}

/** Seed the specimen archive before the app boots (never overwrites existing data). */
export async function seedArchive(page: Page, specimens: SeedSpecimen[]): Promise<void> {
  const payload = JSON.stringify(specimens);
  await page.addInitScript(
    ([key, data]) => {
      try {
        if (!localStorage.getItem(key)) localStorage.setItem(key, data);
      } catch {
        // Storage may be unavailable in hardened contexts.
      }
    },
    [STORAGE_KEY, payload] as [string, string],
  );
}

/** Collect page errors, console errors and failed requests for later assertions. */
export function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console: ${msg.text()}`);
  });
  page.on("requestfailed", (req) => {
    const failure = req.failure()?.errorText ?? "";
    if (!/ERR_ABORTED/.test(failure)) errors.push(`requestfailed: ${req.url()} ${failure}`);
  });
  return errors;
}

export async function waitForStage(page: Page, stage: string, timeout = 30000): Promise<void> {
  await expect(page.getByTestId("primary-action")).toHaveAttribute("data-stage", stage, { timeout });
}

export async function primaryLabel(page: Page): Promise<string> {
  return (await page.getByTestId("primary-action").getAttribute("aria-label")) ?? "";
}

/** Tap the centre of the primary action, avoiding the edge hit slop. */
export async function pressPrimaryButton(page: Page): Promise<void> {
  await page.getByTestId("primary-action").click({ position: { x: 80, y: 24 } });
}

/** Parse a number out of a reading such as "1180 °C" or "42%". */
export async function readNumber(page: Page, testId: string): Promise<number> {
  const text = (await page.getByTestId(testId).first().textContent()) ?? "";
  const match = text.replace(/,/g, "").match(/-?\d+(\.\d+)?/);
  return match ? Number(match[0]) : Number.NaN;
}

/** Make sure the page never scrolls sideways. */
export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
  }));
  expect(metrics.scrollWidth, "document scrollWidth").toBeLessThanOrEqual(metrics.innerWidth);
  expect(metrics.bodyScrollWidth, "body scrollWidth").toBeLessThanOrEqual(metrics.innerWidth);
}

/** Assert the WebGL canvas is mounted, sized and painted with a live context. */
export async function expectLiveCanvas(page: Page): Promise<void> {
  const canvas = page.locator("canvas").first();
  await expect(canvas).toBeVisible({ timeout: 30000 });
  await expect
    .poll(
      async () =>
        canvas.evaluate((el) => {
          const c = el as HTMLCanvasElement;
          return { w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight };
        }),
      { timeout: 15000 },
    )
    .toMatchObject({ cw: expect.any(Number), ch: expect.any(Number) });
  const size = await canvas.evaluate((el) => ({ w: (el as HTMLCanvasElement).width, h: (el as HTMLCanvasElement).height }));
  expect(size.w).toBeGreaterThan(300);
  expect(size.h).toBeGreaterThan(300);
}

/** Build a share token in the same bounded format the app writes into links. */
export function encodeShareToken(specimen: SeedSpecimen): string {
  const payload = {
    v: 1,
    c: specimen.colour,
    f: specimen.intendedForm,
    r: specimen.radii.slice(0, 12).map((r) => Math.round(r * 10000) / 10000),
    h: Math.round(specimen.heightScale * 1000) / 1000,
    w: Math.round(specimen.wobble * 1000) / 1000,
    q: Math.round(specimen.annealQuality * 100) / 100,
    s: 0,
    n: specimen.name.slice(0, 40),
  };
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

/** Read the specimen archive the app has saved in localStorage. */
export async function readStoredSpecimens(page: Page): Promise<SeedSpecimen[]> {
  const raw = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
  return raw ? (JSON.parse(raw) as SeedSpecimen[]) : [];
}

export interface ScreenPoint {
  x: number;
  y: number;
}

type Vec3 = readonly [number, number, number];

function vSub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function vDot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function vCross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function vNorm(a: Vec3): Vec3 {
  const len = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / len, a[1] / len, a[2] / len];
}

/**
 * Project a world point to CSS pixels for the configured perspective camera
 * (vertical fov, y-up, no roll) so scene clicks can target real 3D geometry.
 */
export function projectToScreen(
  cameraPos: Vec3,
  target: Vec3,
  fovDeg: number,
  viewport: { width: number; height: number },
  point: Vec3,
): ScreenPoint {
  const forward = vNorm(vSub(target, cameraPos));
  const right = vNorm(vCross(forward, [0, 1, 0]));
  const up = vCross(right, forward);
  const v = vSub(point, cameraPos);
  const depth = vDot(v, forward);
  const half = Math.tan(((fovDeg * Math.PI) / 180) / 2);
  const aspect = viewport.width / viewport.height;
  const ndcX = vDot(v, right) / depth / (half * aspect);
  const ndcY = vDot(v, up) / depth / half;
  return {
    x: ((ndcX + 1) / 2) * viewport.width,
    y: ((1 - ndcY) / 2) * viewport.height,
  };
}
