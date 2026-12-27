# ky-ui

## Purpose

Provide the shared browser design language for Ky* web products: Busnes Light/Dark and control tokens, theme selection, accessible navigation states, and reusable design/review guidance.

## Ownership

- `src/tokens.css` owns Busnes palettes (Ky default), Heather palettes (Krotri-exclusive, active via `data-ky-brand="krotri"` or explicit `heather-*` theme), and shared visual tokens.
- `src/themes.js` owns the common catalog of fourteen halves in seven light/dark pairs (`THEME_PAIRS`: six pairs per brand via `pairsForBrand`/`catalogForBrand` — Busnes for Ky builds, Heather for Krotri builds, plus Matter, Keystone, Forest, Damson and Nord), named palettes, legacy aliases and CSSOM application helper. A saved half ID is a fixed mode; a saved pair ID (`<name>-pair`) follows the OS; removed IDs (including retired Ocean and Ky IDs) resolve to nothing so products fall back to the build's default. It also holds the page's server default theme (`setServerDefaultTheme`/`chooseTheme`: saved choice, then the host-supplied default, then Match system); ky-ui never fetches or persists it. `scripts/appearance-themes.mjs` generates `src/appearance-themes.css` previews from this catalog and Busnes tokens.
- `src/navigation.css` owns reusable selected, hover, focus, and responsive navigation states, plus KyCalendar's row geometry and phone tabs for items inside `.ky-nav`, and the Settings section tabs (`.ky-settings-tabs`).
- `src/shell.css` owns the shared app frame (sidebar, brand row, content inset, phone header), sign-in screen, app rail, account footer and its icon buttons, storage meter and Settings menu, licence line, About dialog and page head, geometry included, with KyCalendar as the reference; README `## Shell` is its markup contract.
- `src/appearance.css` owns the shared responsive Appearance radio-card grid and preview styling; products retain persistence adapters, compatibility exports and page composition.
- `src/menu.js` owns the menu button behaviour (WAI-ARIA pattern) for the Settings gear's section menu; `shell.css` owns its look (`.ky-menu`, `.ky-menu-list`).
- `src/appmarks.js` owns the suite app marks for the app rail, keyed by KyIdentity client ID, plus the letter-badge fallback. `scripts/appmarks.mjs` generates the `appMarks` table from `marks/<name>.svg` (64-unit masters for apps the site has no icon for: Vault, Billing), else the Busnes.app-site icon masters; the app list itself comes from each product's server.
- `src/theme.js` owns theme choice normalization, OS fallback, persistence, and application to a document.
- `src/keyring.js` owns the browser side of the suite-keyring `#kh=` handoff: seed and key cache, binding checks, `keyring/1` envelopes. The app injects its own X-Wing WASM; ky-ui ships no crypto WASM.
- `src/account.js` owns the account footer's words: the shown name (profile name, else email, else "Account"; never a username or ID) and `storageMeter`, every value the storage meter shows.
- `src/legal-footer.js` owns the legal footer every app shows (EULA · Privacy Policy from the brand's `legal`, then `strings.operatorLine`; no code warning), rendered from the brand build as DOM or static HTML; `scripts/legal-footer.mjs` generates the committed static snippets: `src/legal-footer.html` (Ky) and `src/legal-footer-krotri.html` for app pages (Go templates), and `src/legal-footer-site.html` and `src/legal-footer-krotri-site.html` for static sites, with the same markup. `shell.css` owns its look (`.ky-legal-*`). Consumers adopt it in their usual ky-ui sync and delete hand-copied footers; `check-brand.mjs --built` fails a Krotri sign-in or shell page without the exact links and line (U+00A0 included).
- The brand profiles own the browser trust text for each app's encryption settings, `strings.browserTrustLine`, `strings.phoneAppsLine` and `strings.phoneSignInLine` (empty in Ky); products show it as plain help text (README `### Legal footer`).
- `src/update.js` owns the stale-build check and its reload notice (styled in `src/shell.css`); it never reloads by itself.
- `consumers.json` lists the active product repositories and `ky-server-base`; `scripts/sync-consumers.mjs` validates their worktrees before copying shared assets, generated palette previews, the classic catalog copy `themes-browser.js` (from `src/themes.js`), and a version/hash manifest.
- Product repositories own their page layouts, routes, product-specific components, and backend assets.
- `skills/` owns the reusable suite design skill.
- `scripts/check-suite.mjs` checks public consumer default branches read-only with credential helpers disabled; no consumer code runs. Private consumers (`kyguard-server` and `zentri-billing`) are skipped there and run the same `--check` in their own CI. Archived products stay outside the active inventory; no cross-repository private token is used.

## Local Contracts

- REUSE: `REUSE.toml` labels every file MIT, (c) Busnes.app; `LICENSES/` holds the text.
  Third-party screenshots and owner reference images stay outside the repo.
  CI runs `reuse lint`.
- The default theme follows the operating system until a browser-local choice is saved.
- Products expose Appearance as a Settings section, without a compact theme dropdown in that navigation/sidebar or its phone-header presentation. Appearance description, theme name and mode text wrap consistently through shared styles.
- Explicit `busnes-light` and `busnes-dark` choices override the OS.
- Named palettes without explicit status colors select shared danger/success defaults and shared warning colors by their own scheme. Status text must retain 4.5:1 contrast on panel and hover surfaces in both OS schemes.
- Status never uses the accent. `scripts/check-status-colours.mjs` (part of `npm run check`) gates every half: status text and pill-on-tint contrast, CIEDE2000 distance between accent and status colours, and muted text (`--ink-muted`) contrast. Run it with `--table` after any palette or status change.
- Shared selectors are prefixed with `ky-` or use explicit `data-ky-*`/ARIA state to avoid product CSS collisions.
- Compatibility aliases map existing product variables to shared tokens. Product adapters retain saved theme keys and named palettes. A bare `.ky-nav-item` owns state styling only; products own geometry, except inside `.ky-nav` and the shell parts in `shell.css`.
- The selected page remains obvious without relying on color alone: use a surface change and an accent rail.
- This package is browser-facing and stays separate from the Go-only `ky-primitives` library.
- The legal footer is never hand-written in ky-ui fixtures, docs or consumers: change the brand profile or `legal-footer.js`, rerun `npm run generate:legal-footer`, and keep the README snippet equal to the generated one. The licence line stays in the sidebar, outside the footer.
- Integration examples use same-origin external scripts compatible with `script-src 'self'`; deferred modules do not promise saved-choice application before first paint. Products that promise it load the generated classic `themes-browser.js` (`window.kyThemes`) and their adapter synchronously in the head, building pickers after `DOMContentLoaded`.

## Work Guidance

- Keep the shipped primitives dependency-free. Playwright is a development-only dependency for browser verification.
- Add tokens and interaction primitives here; keep product composition and layout local to each product.
- Type, spacing, control, field-border and overlay tokens are shared alongside the palette. Self-host Space Grotesk in consumers; the font stack does not fetch a font.
- `--consumer=<inventory name>` scopes both sync and check to the named consumers. Preflight every selected destination before any write; use an explicit worktree map for a partial rollout.
- Run `npm run sync:consumers -- --root=<suite worktree root>` for a release copy, and `npm run check:consumers -- --root=<suite worktree root>` before merging consumer changes.
- Before distributing a source copy, update `CHANGELOG.md` with major changes,
  upgrade impact, source revision and known vulnerability IDs; bump the package
  version when shipped assets change. Keep pending changes separate.

## Verification

Run `npm run check` (ESLint recommended checks with zero warnings, then unit tests) and `npm run test:browser` from this directory (install Chromium first, as described in README). Fix lint findings or document a narrowly scoped false positive beside its suppression. For a rollout, also run `npm run check:consumers -- --root=<suite worktree root>` after syncing the consumer copies; `npm run check:suite` checks public default branches.

## Child DOX Index

- `browser/AGENTS.md` owns the shared primitive browser fixture and regression checks (not product integration coverage).
- `skills/AGENTS.md` owns the suite design skill and its references.
