import { defineConfig, devices } from "@playwright/test";

// On Windows the local browser runs on the real ANGLE / D3D11 GPU path. Linux
// CI runners have no GPU, so they use the bundled SwiftShader rasteriser.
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
const launchArgs = process.platform === "win32" ? hardwareGL : softwareGL;

export default defineConfig({
  testDir: "./e2e",
  timeout: 180000,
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
