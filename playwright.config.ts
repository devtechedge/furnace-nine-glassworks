import { defineConfig, devices } from "@playwright/test";

/**
 * On Windows the local browser runs on the real ANGLE / D3D11 GPU path. Linux
 * CI runners have no GPU, so they use the bundled SwiftShader rasteriser. Set
 * PW_SOFTWARE=1 to reproduce that software path locally.
 */
const software = process.platform !== "win32" || process.env.PW_SOFTWARE === "1";
const softwareGL = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
  "--enable-webgl",
  "--ignore-gpu-blocklist",
];
const hardwareGL = [
  "--use-gl=angle",
  "--use-angle=d3d11",
  "--ignore-gpu-blocklist",
  "--enable-webgl",
  "--enable-gpu-rasterization",
];
const launchArgs = software ? softwareGL : hardwareGL;

export default defineConfig({
  testDir: "./e2e",
  // Software rasteriser runs include shader compile and trace overhead on the
  // same CPU that renders every frame, so they get a longer per-test budget.
  timeout: software ? 300000 : 180000,
  expect: { timeout: 20000 },
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:4173",
    channel: "chromium",
    launchOptions: { args: launchArgs },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
  },
  projects: [
    {
      name: "desktop",
      testIgnore: /mobile\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: "mobile",
      testMatch: /mobile\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        hasTouch: true,
        isMobile: true,
      },
    },
  ],
  webServer: {
    command: "npm run preview",
    url: "http://localhost:4173",
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
});
