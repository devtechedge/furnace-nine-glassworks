# Security policy

FURNACE NINE is a static, client-side web application. It has no backend,
database, accounts, cookies, payments or server-side secrets. Everything a
visitor makes stays in their own browser.

## Reporting a concern

If you find a security or privacy issue, please use the repository's Security
tab and choose **Report a vulnerability** to open a private report. Do not open
a public issue for an exploitable finding. Include the browser and version,
steps to reproduce, the affected surface and what you observed or could read.

The `main` branch receives fixes. The current major version is 1.x.

## Threat model

| Concern | Posture |
| --- | --- |
| Spoofing | There are no accounts, sessions, cookies or tokens to steal. |
| Tampering | Local storage, imported JSON, pasted JSON and shared `?piece=` links are untrusted client input and are validated field by field before use. |
| Repudiation | Not applicable. There are no server-side actions or audit records. |
| Information disclosure | No secrets exist. Saved settings, theme and specimen records stay in the visitor's browser storage. |
| Denial of service | Imports are capped at 12 specimens and 60,000 characters, profile arrays must hold exactly 12 finite radii inside the clamp range, and share tokens must match a strict character set and schema version. |
| Elevation of privilege | No server, authentication or privileged execution path exists. |

## Controls

- **No remote assets at runtime.** Models, textures, shaders, icons, fonts and
  audio are generated or bundled locally. The page makes no third-party
  requests after loading its own bundle. There are no analytics, CDNs or web
  fonts.
- **Security headers.** Production on Vercel and the local preview server set a
  Content Security Policy: `default-src 'self'`, `script-src 'self'`,
  `style-src 'self' 'unsafe-inline'`, `img-src 'self' data: blob:`,
  `media-src 'self' blob:`, `font-src 'self'`, `connect-src 'self'`,
  `worker-src 'self' blob:`, `object-src 'none'`, `base-uri 'self'`,
  `form-action 'none'`, `frame-ancestors 'none'` and `manifest-src 'self'`.
  Responses also carry `X-Content-Type-Options: nosniff`,
  `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`
  and a restrictive `Permissions-Policy`. Hashed files under `/assets/` are
  served with a one-year immutable cache.
- **No inline or evaluated scripts.** The theme boot file is a small static
  classic script served from `/theme-boot.js`. It only reads one storage key
  and sets `data-theme`, `color-scheme` and the `theme-color` meta tag before
  first paint. CSP allows inline styles only because React writes dynamic
  reading colors and progress positions as style attributes.
- **Untrusted data stays bounded.** React escapes every specimen name and
  toast message. Exported files are generated with `Blob` downloads; imported
  files are read with `File.text()` and never executed. Invalid saved values
  fall back to defaults instead of throwing.
- **Share links are display data only.** A token carries a bounded shape
  blueprint and trimmed name. Treat a shared link as public content; do not put
  private information in a specimen name.
- **No secrets.** The repository contains no tokens, keys or environment files,
  and Vercel deployments need no runtime environment variables.

## Supply chain

Dependencies are pinned by `package-lock.json` and installed in CI with
`npm ci` on Node 22. GitHub Actions upload artifacts on test failure and run
only with `contents: read`. Dependabot checks npm and GitHub Actions weekly,
groups patch and minor updates, ignores major versions and never auto-merges.
At the time of writing, `npm audit --omit=dev` reports zero vulnerabilities.

## Out of scope and residual risk

- A compromised browser, extension, operating system or physical device can
  read that device's `localStorage`; this is outside the app's control.
- Edge availability and volumetric traffic attacks are handled by Vercel, not
  by application code.
- Same-origin scripts can read saved specimens and settings. This is a static
  single-origin app with no third-party scripts, so no cross-origin data path
  exists.
