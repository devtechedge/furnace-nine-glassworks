# Security policy

FURNACE NINE is a static, client-side web application. It has no backend,
database, accounts, cookies or server-side secrets. Everything a visitor makes
stays in their own browser.

## Reporting a concern

If you find a security or privacy issue, please open a private report through
GitHub's Security tab ("Report a vulnerability") on this repository rather than
a public issue. Include the browser, steps to reproduce and what you observed.

## Design notes

- **No remote assets at runtime.** The workshop, textures, shaders, icons,
  soundscape and interface are generated or bundled locally. The page makes no
  third-party requests after loading the app bundle.
- **Untrusted input stays bounded.** Imported JSON, pasted text and shared
  `?piece=` URLs are validated field by field before use. Profiles must hold
  exactly 12 finite radii inside the clamp range, names are trimmed and length
  capped, imports are capped at 12 specimens and 60,000 characters, and raw
  shared tokens must decode to schema version 1.
- **Local storage is treated as untrusted.** Saved settings, the specimen
  archive and `?quality=` values are re-validated on every boot. Invalid values
  fall back to defaults instead of throwing.
- **No HTML injection.** React escapes every specimen name and toast message.
  Exported files are generated with `Blob` downloads; imported files are read
  with `File.text()` and never executed.
- **No secrets.** The repository contains no tokens, keys or environment files.
  Vercel deploys need no runtime environment variables.

## Supported versions

The `main` branch receives fixes. The current major version is 1.x.
