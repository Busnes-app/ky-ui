# Release notes

ky-ui is distributed as versioned source copies, not an npm publication. There
are currently no release tags. Record both `package.json`'s version and the source
commit; a version alone does not distinguish later tooling/documentation revisions.
The generated consumer `VERSION` file records the copied assets' hashes.

These summaries were reconstructed from public source history on 2026-10-26.
They do not claim notes were present at the original revisions. Before distributing
a new source copy, add its major changes, upgrade impact and source revision here;
bump the package version when shipped assets change. Include known vulnerability
identifiers when applicable. Pending PRs are not described as released fixes.

## Unreleased

### 0.23.0 — no code notice in the footer (pending)

Owner, 27 Dec 2026, replacing the rule of 21 Dec 2026: the box "Code not verified: you're
trusting <suite>'s server for this page." leaves every app page. It read like a fault, nobody
could act on it, and people stop seeing permanent warnings. The legal footer is now the links
row and the operator line. Removed: `codeNotice`, the `notice` option, `model.notice` and the
`.ky-code-notice` style. The app and static-site snippets keep their names and now hold the
same markup.

Added to both brand profiles: `strings.browserTrustLine`, `strings.phoneAppsLine` and
`strings.phoneSignInLine` (empty in Ky), the text each browser app shows in its encryption
settings as normal help text.

Upgrade impact: resync; drop imports of `codeNotice`, `notice` arguments and tests or build
checks that expect the box; add the text to the encryption settings (`phoneAppsLine` only where
the app has a phone app, `phoneSignInLine` after it only where that app signs in through the
Krotri Account page). A custom `--brand-config` profile needs the new strings. No dependency
change or assigned vulnerability ID.

### 0.22.1 — keyring storage opens again (pending)

`openKeyringStore` kept its first opening of IndexedDB for the life of the page. When that failed once,
or the browser closed the connection later, every call failed with `storage_unavailable` until a reload.
Both are now forgotten, and the next call opens the database again. Resync `keyring.js`; no API
change. No dependency change or assigned vulnerability ID.

### 0.22.0 — one legal footer renderer (pending)

Owner, 21 Dec 2026: the Krotri legal footer had been hand-copied from the README into six React
`LegalFooter.tsx` files, a Go template and an Angular component, and the copies drifted. New
export `legal-footer.js` (`@busnes/ky-ui/legal-footer`, dependency- and import-free) renders it
from the brand build: the links row **EULA · Privacy Policy** (brand `legal`, Krotri only), the
line `strings.operatorLine`, and the "Code not verified: you're trusting <suite>'s server for
this page." notice that every app page shows. `renderLegalFooter` returns a new element,
`fillLegalFooter` fills one a framework owns, `legalFooterHTML` returns the same markup as a
string, and `legalFooterModel`/`codeNotice` the checked parts; each throws on a missing line or
a non-https legal URL. `scripts/legal-footer.mjs` generates the static snippets: `legal-footer.html` (Ky) and
`legal-footer-krotri.html` for app pages such as Go templates, with the notice, and
`legal-footer-site.html` and `legal-footer-krotri-site.html` for static sites, which are not
app pages and never show it. Sync ships all four with the module and `legal-footer.d.ts`. `shell.css` gains `.ky-code-notice`,
KyIdentity's box. `check-brand.mjs --built` now fails a Krotri build whose built sign-in or
shell HTML (`ky-auth`/`ky-app`) lacks the exact links and operator line, or whose shell script
bundles lack them (U+00A0 included); the notice is not checked.

Upgrade impact: additive for the renderer. Resync, render the footer with `legal-footer.js`
or the snippet (README `### Legal footer`), and delete the product's `LegalFooter` copy and
local `.ky-code-notice` rule. A Krotri release job running `check-brand.mjs --built` on a
sign-in or shell page with a hand-made footer that differs from the brand now fails. No
dependency change or assigned vulnerability ID.

### 0.21.2 — Vault and Billing app marks (pending)

The app rail drew a letter badge for Krotri Vault and Billing. `appMarks` now has
`kyvault` and the billing portal's client `zentri-billing`, drawn on a 64-unit grid in
the suite palette (`marks/`, read by `scripts/appmarks.mjs`). Resync `appmarks.js`; no
API change. No dependency change or assigned vulnerability ID.

### 0.21.1 — memory-only keyring handoffs (pending)

Source change: `782202a`. Use `consumeHandoff({ persistKek: false, … })` when
unlock requires a fresh sign-in and the handoff key must never be written to IndexedDB.
An older cached key, if present, must be cleared before the handoff succeeds.
Resync `keyring.js` and `keyring.d.ts`; existing callers retain their cache behavior.
No dependency change or assigned vulnerability ID.

### 0.21.0 — one footer name and storage meter (pending)

Based on 0.20.0. Owner, 10 Dec 2026: the same person showed as an email, an internal
`native-…` ID and a display name across the apps, and only KyDrive showed storage. New export
`account.js`: `accountName` (profile name, else email, else "Account", also for `null`; never a username or
ID) and `formatBytes`, plus `storageMeter(used, size)`, which returns the meter's text, fill
percentage and clamped ARIA values, or `null` for no meter. `shell.css` gains KyDrive's storage meter (`.ky-storage`,
`.ky-storage-bar`, `.ky-storage-fill`) above the account footer's divider. README: the name
and tooltip rule, and the meter's markup and figures (the org's suite-wide pool from
KyIdentity `GET /api/suite/storage?sub=` on hosted installs; the app's own figure or no meter
when self-hosted; cache about 60 s per org, or reuse the `POST /api/suite/storage` answer while it is under
about 60 s old).

Upgrade impact: additive. Resync to get `account.js`, `account.d.ts` and `shell.css`; then
render the name and the meter as the README shows and delete local equivalents (KyDrive's
`.sidebar-storage`/`.storage-bar`). No dependency or identifier change; no known vulnerability IDs.

Update notice line break (owner, 10 Dec 2026: "Krotri Mail was updated. Reload to use the new
/ version." broke mid-sentence): `update.js` now writes the two sentences as one plain-text
message with a newline, and `shell.css` gives `.ky-update-text` `white-space: pre-line` and
`text-wrap: pretty`, so each sentence starts its own line and no line is a lone word. Resync
`update.js` and `shell.css` together; the notice's text gains a `\n`.

### 0.20.0 — `@busnes/ky-ui/keyring` (pending)

Based on 0.19.3 (`d23d380`). Owner, 9 Dec 2026: one suite keyring for the hosted apps (KyIdentity
spec `2026-12-07-app-keyring-integration-design.md`, section 6.2 row 2). New export `keyring.js`:
the browser side of KyIdentity's `#kh=` handoff. It creates the X-Wing seed (10-minute TTL),
checks the authorize URL and `returnTo`, strips the fragment, opens the subkey with server-verified
coordinates, caches it as a non-extractable key in IndexedDB, and seals `keyring/1` envelopes. The
app injects its own X-Wing WASM; ky-ui ships none. `deriveSecret` is limited to the purposes
`master` and `backup`, which envelopes refuse, because both use the spec's one HKDF label.

Upgrade impact: additive. Resync to get `keyring.js` and `keyring.d.ts`; nothing else changes.
No dependency or identifier change; no known vulnerability IDs.

### 0.19.3 — legal footer in the main column (pending)

Based on 0.19.2. Owner, 9 Dec 2026: the EULA / Privacy Policy location differed between apps.
In an app shell, `.ky-legal-footer` is now the last child of `.ky-content`, never a sibling of
`.ky-app`; the sidebar keeps the full shell height. `shell.css` makes a `.ky-content` that holds
the footer a flex column, so the footer sits at the column's bottom when content is short.

Upgrade impact: resync `shell.css` and move the footer inside `.ky-content`. No dependency or
identifier change; no known vulnerability IDs.

### 0.19.2 — even app rail rows (pending)

Based on 0.19.1 (`2fd0ca3`). Owner, 6 Dec 2026: the Apps rail showed five marks and a lone
sixth on the next row. The rail list is now a grid of at most five columns that takes the
fewest rows and spreads the links evenly (6 is 3 + 3, 7 is 4 + 3, 11 is 4 + 4 + 3, up to 20
links), chosen by CSS from the number of links; order, the current-app ring and focus are unchanged.

Upgrade impact: resync `shell.css`. No markup, dependency or identifier change; no known
vulnerability IDs.

### 0.19.1 — Krotri operator line (pending)

Based on 0.19.0 (`652608b`). Owner, 5 Dec 2026: Krotri is a registered d/b/a, so Krotri's
`strings.operatorLine` is now "Krotri, built on Ky Technologies." (U+00A0 kept inside
`Ky Technologies`), replacing "Krotri is operated by busnes.app LLC. Built on Ky
Technologies." The `operator` field stays "busnes.app LLC", and the legal pages are
unchanged. Ky's line stays "Built on Ky Technologies."

Upgrade impact: resync the Krotri profile and rebuild anything that renders the operator
line (web dists, native string resources). Footer layout rules are unchanged. No
dependencies or stable identifiers change; no known vulnerability IDs.

### 0.19.0 — flavour slugs and full freshness report (pending)

Based on 0.18.0 (`4dee897`). The `brand` slug is `ky` in `brand.json` and `krotri` in
`brand-krotri.json`; both said `zentri`, which matched no themed pair in
`catalogForBrand`. `sync-consumers.mjs --check` now lists every stale or missing file in
every consumer before failing, instead of stopping at the first. A test pins both
flavours to the ky-launch#11 table: names, default theme and picker, operator line.

Upgrade impact: resync both profiles. Nothing generated changes except the copied JSON
and `VERSION`. No dependencies or stable identifiers change; no known vulnerability IDs.

### 0.18.0 — shared legal footer (pending)

Based on 0.17.0, source revision `7a0aea2`. Krotri's profile and generated inputs
carry the EULA and Privacy Policy URLs. Its operator line uses non-breaking spaces
inside the legal entity and technology names. Ky keeps its existing strings and
has no Krotri legal links. `shell.css` supplies a bottom-of-page legal footer with
responsive text that wraps, without clipping, only below its 10px-equivalent floor.

Upgrade impact: resync both profiles, rebuild generated brand resources, and replace
in-card legal lines with `.ky-legal-footer` after sign-in/first-run content and at
the end of the app shell. Links come from the selected build, not runtime tenant
settings. No dependencies or stable identifiers change; no known vulnerability IDs.

### 0.17.0 — profile theme defaults (pending)

Based on 0.16.0 (`0d721d7`). Both brand configs and their generated inputs now carry
`defaultTheme`. Ky stays on Busnes following the OS. Krotri starts on Heather when
available and on Busnes otherwise. A user's saved choice and an Identity suite-wide
override still take precedence.

Upgrade impact: resync the source copy, build both profiles with the same theme catalog,
and use the selected default only when the user and Identity have no choice. Use the
profile-filtered picker once the palette catalog lands. No dependency changes.

### 0.16.0 — Ky and Krotri build profiles (pending)

Based on 0.15.0 (`86e6249`). Ky is again the default for public and self-hosted builds.
Krotri is unchanged and selected only for our hosted multi-tenant builds and the specified
native store targets. Both profiles share the existing schema and stable IDs.

Upgrade impact: sync both profile pairs, select one at build time, and check the real build
output with `check-brand.mjs --built`. Hosted and store jobs must now opt in. Mail consumers
must keep reading both encrypted outer subjects. No dependency changes.

### 0.15.0 — Krotri (pending)

Based on 0.14.0. Owner decision of 2 Dec 2026: the suite is renamed **Krotri**. `brand.json`
sets `suite` to Krotri, every product name to "Krotri …" (the Vault extension's `short` to
Krotri), `site` to https://krotri.com, `encryptedMailSubject` to "[Encrypted] Email sent by
Krotri Mail" and `operatorLine` to "Krotri is operated by busnes.app LLC. Built on Ky
Technologies." The `brand` slug `zentri`, product IDs and launcher labels are unchanged.
`check-brand.mjs` now refuses any capitalised "Zentri", "Zentri.me" included.

Upgrade impact: resync the source copy and rebuild static branding from `brand-build.json`.
A consumer that still shows "Zentri.me" in user-facing source fails `check-brand.mjs` until
it reads the names from `brand.json`. Hosted links to zentri.me must move to krotri.com.

### 0.14.0 — Zentri.me display names (pending)

Source revision: [`d33ef6d`](https://github.com/Busnes-app/ky-ui/commit/d33ef6d2fd05646004d3b9301106d932851425e1).
The suite and all ten product names use Zentri.me. `brand.json` adds `launcherLabel`
for plain phone icon labels, shortens the Vault extension's `short` to Zentri.me,
and updates the encrypted mail subject. Identifiers, the operator line, palette and
icons are unchanged. `check-brand.mjs` now catches standalone old suite branding.

Upgrade impact: resync the source copy and rebuild the consumer's static branding
from the new `brand-build.json`. Enterprise configs must supply `launcherLabel` for
each product before generating or syncing. No dependency versions changed; the
existing development-only advisory GHSA-ghv9-86vm-4v8m remains outside the source copy.

### Development tooling (pending)

Tooling source revision: [`41343fc`](https://github.com/Busnes-app/ky-ui/commit/41343fc00ed5e039852cccb44ecd53b94d2963e4).
This maintenance entry is separate from the pending source-copy releases below.

- Update the development-only dependencies `@playwright/test` from 1.65.0 to
  1.65.1 and `eslint` from 10.14.0 to 10.15.0, with their lockfile dependencies.
- Pin CI's Playwright browser image to the matching 1.65.1 version and digest.

Upgrade impact: maintainers run `npm ci` to install the updated tools. Shipped
assets, package exports and source-copy version 0.11.0 are unchanged. Consumer
applications need no rebuild, reinstall or asset sync for this tooling update.

### 0.13.0 — Zentri brand config (pending)

Based on 0.12.0. Follows the owner-approved Zentri branding spec
(`docs/specs/2026-11-29-zentri-branding.md`, 29 Nov 2026). New `src/brand.json` (export
`./brand.json`): the Zentri name and short name per KyIdentity client ID, each product's
old names, and the shared strings (`operatorLine`, `technologyLine`,
`encryptedMailSubject`). New `src/check-brand.mjs`: run from a consumer's root with the
directories to scan, it fails on any old product name in tracked user-facing files outside
whole-line and block comments and tests (an inline `//` is still scanned), except the reasoned lines in `brand-allow.txt`. `sync-consumers.mjs`
copies both. `shell.css` adds `.ky-auth-legal`, the sign-in screen's last line. README
"Brand" gives the contract; the About example's "Developed by Busnes.app" becomes the
brand line.

Upgrade impact: additive for the CSS and files. An app adopts the brand in its own PR:
names from `brand.json`, `.ky-auth-legal` and the About line, `check-brand.mjs` in CI.

### 0.12.0 — Server default theme (pending)

Based on 0.11.0. Follows the owner decision of 2026-11-20: KyIdentity's administrator sets a
suite-wide default theme, every app applies it until the user picks one, and the user's
choice still wins. `themes.js` adds `setServerDefaultTheme(value)`, `serverDefaultTheme()`,
`chooseTheme(saved)` and `canonicalChoice(value)` (also on `window.kyThemes`). Resolution:
saved choice, then the server default, then Match system. The default is supplied by the host
app (from KyIdentity's public `GET /api/appearance`, fetched by its backend); ky-ui does not
fetch and does not persist it.

Upgrade impact: additive. An app that never calls `setServerDefaultTheme` resolves exactly
as before. To adopt, an app reads the default from KyIdentity on its backend, hands it to
the page, calls `setServerDefaultTheme` before applying, and resolves its stored value with
`chooseTheme`; its Appearance page should check the default's card when nothing is saved.

### 0.11.0 — Settings menu (pending)

Based on 0.10.0. Follows the owner decision of 2026-10-31: in KyPost, KyCalendar, KyNotes and
KyDrive the Settings gear opens a menu of that app's Settings sections instead of a page, so
KyPost's gear no longer lands on the password-checked Account tab. New `src/menu.js`
(+ `menu.d.ts`, export `./menu`): `initMenuButton(button)` and `initMenuButtons(root)`, a
dependency-free WAI-ARIA menu button. Enter, Space, a click or ArrowDown opens the menu on the
first item and ArrowUp on the last. Arrows wrap, Home, End and type-ahead move, Escape closes
it and returns focus to the gear, and Tab or a click outside closes it. Choosing an item puts
focus back on the gear. Both functions return a cleanup.
`shell.css` adds `.ky-menu` and `.ky-menu-list`: the About dialog's panel, line and overlay
shadow, and link `menuitem` rows of 40px (44px on `pointer: coarse`). The open section's row
gets the navigation tint and bar, and the focus ring sits inside the row. The menu opens upward
over the footer row and downward from the phone header, within 390px. `sync-consumers.mjs` copies
`menu.js` and `menu.d.ts`. README "Settings menu" gives the markup, each app's item list and the
KyPost rule (Account first, never opened automatically). `menu.spec.js` covers keyboard
open, move and close, focus return, Tab and outside-click closing, `aria-expanded`, row sizes,
direction and overflow at 390px and 1280px, and text contrast in all twelve halves.
Upgrade impact: additive. The 0.10 Settings link still renders; apps switch to the menu
markup and load `menu.js` (README "Upgrading from 0.10"). No known vulnerability IDs apply.

Update notice (same pending 0.11.0, version unchanged): new `src/update.js` (+ `update.d.ts`,
export `./update`), synced to consumers. `watchForUpdate({ name })` records the scripts and
stylesheets the page loaded with and, on focus, visibility, reconnecting or a visible-tab timer
at most every five minutes, re-fetches the entry document (`cache: 'no-store'`, no redirects)
and compares the URLs it names, parsing it with the browser's inert `DOMParser` (no regex
over the fetched HTML; comments are not elements). A different build shows `.ky-update` (`shell.css`): a polite
status panel with Reload and Dismiss; it never reloads by itself. Offline, errors, redirects
and asset-free pages stay quiet. `update.test.js` and `update.spec.js` (strict CSP fixture)
cover detection, quiet cases, Reload, Dismiss, offline, contrast and 40px targets.
Upgrade impact: additive; apps opt in with one call and serve the entry document with
`Cache-Control: no-cache`.

Hostile-review fixes (same pending 0.11.0, version unchanged): the desktop sidebar scrolls when
the window is too short for it (a landscape phone, a long admin menu), so Settings and Sign out
stay reachable; the Settings menu scrolls instead of running off a short screen or the top of the sidebar; the phone tab
fade applies only where scroll timelines are supported (Firefox faded the first tab); forced
colours outline the current navigation row and Settings tab. `applyTheme` in system mode no
longer pins an inline `color-scheme`, so native controls follow a later OS change, and with no
choice it reads the `storage` it was given. `watchForUpdate` ignores `<noscript>` assets (a
false notice), times a check out after 30 seconds, and shows nothing after its cleanup ran.
The sign-in example says "Continue with KyIdentity". Upgrade impact: none; re-sync.

Hostile-review pass 2 (same pending 0.11.0, version unchanged): named palettes now set
`--ink-muted` (`inkMuted`, ink 90% toward panel, gated at 4.5:1 on bg, panel, hover and sidebar
by `check-status-colours.mjs`), where it used to keep the Busnes value (1.6:1 on Nord Dark).
New `appHref(url)` in `appmarks.js` returns an app rail URL only when it is `http:` or `https:`;
the README rail contract now drops any other entry, so a `javascript:` URL from the suite
directory cannot run in a product's origin. `check:suite` works from a path with spaces or
accents. The assurance case lists the rail and update-notice trust boundaries. Upgrade impact:
re-sync; products that render the rail switch its `href` to `appHref(url)` and skip nulls.
`applyThemeVariables` now sets `--ink-muted` inline for named palettes, overriding a product's
own per-palette value; drop that value or keep it only for Busnes.

Hostile-review pass 3 (same pending 0.11.0, version unchanged): on a touch screen the sign-in
fields and the Color theme select are 16px, so iOS Safari no longer zooms the page in when one
is focused (they were 15px and 14px). The About dialog's version pill uses `--ink-strong` text
on its accent tint; accent text fell to 3.1:1 in Forest Dark and under 4.5:1 in Matter and
Nord. Upgrade impact: re-sync.

### 0.10.0 — account footer and Settings (pending)

Based on 0.9.0 (app rail). Follows the owner rules of 2026-10-31: KyDrive's original footer
everywhere, and Account, Phones & apps and Appearance move from the navigation into Settings.
`.ky-user` is one row: name and role on the left, each ellipsized, then `.ky-user-actions`
with an optional Settings link and Sign out as `.ky-icon-button`s (outlined, 16px icon,
40px, 44px on `pointer: coarse`, named by `aria-label` and `title`). The phone header holds
the same buttons in `.ky-mobile-actions`. An open Settings button (`aria-current="page"`)
takes the current navigation row's tint and bar. New `.ky-settings-tabs` in
`navigation.css`: one row of `.ky-nav-item` links under the page head, the open section
barred along its bottom, scrolling with the phone navigation's edge fade when it does not fit.
README documents the footer, the Settings layout and section order, which apps show the
Settings button (KyPost, KyCalendar, KyNotes, KyDrive) and the Settings navigation item
admin consoles keep. Browser specs cover the footer row, names and target sizes, focus
rings, the current state, long names in all twelve halves, the Settings layout, the phone
header and the old markup.
Upgrade impact: additive; no class is removed. A text `.ky-user-signout` form still
renders, on its own row under the name. `.ky-mobile-signout` changes from a borderless
icon to the outlined icon button. README "Upgrading from 0.9" lists the renames apps
should make. No known vulnerability IDs apply.

### 0.9.0 — app rail (pending)

Based on 0.8.0. Adds the app rail to `shell.css`: `.ky-app-rail` (a `nav` named "Apps"),
`.ky-app-rail-label` and one icon link per suite app, at the top of `.ky-sidebar-foot` on
desktop and repeated at the top of `.ky-content-foot` on phones. Links are 36px (40px on
phones) with 24px marks; the current app (`aria-current="page"`) gets a 2px accent ring and
the accent tint, hover the panel hover surface, focus the shared accent outline. Existing
tokens only. New `src/appmarks.js` (+ `appmarks.d.ts`, export `./appmarks`) exports
`appMarks`, data-URI marks keyed by KyIdentity client ID (kypost, kycalendar, kydrive,
kynotes, kymessage, kymessage-chat, kyidentity, kydns, kypulse, kyrecovery, kyyard; 40 KB),
and `appMark(id)`, which falls back to a letter badge. `scripts/appmarks.mjs`
(`npm run generate:appmarks`) rebuilds them from the Busnes.app-site masters.
`sync-consumers.mjs` copies both files and lists them in `VERSION`.
Upgrade impact: nothing changes until a product renders the rail from its server's
`/api/suite/apps` list (README `### App rail`). Its CSP needs `img-src data:`.
No known vulnerability IDs apply.

### 0.8.0 — status colours separate from the accent (pending)

Based on 0.7.1. Danger no longer looks like the Busnes rust accent: `--ky-danger-light`
`#b42318` → `#a8174e` and `--ky-danger-dark` `#ff8176` → `#ff8fb1` (cool crimson).
Warning moves off Matter's brown (`#875b12` → `#7a5f00`, `#e0b775` → `#ffd25e`) and dark
success off Ky's teal (`#7bc49c` → `#86efac`). Forest gets its own teal success
(`#00737a`, `#6ee0d0`) away from its green accent; Nord's own danger and success are a step
lighter (`#ecc4c8`, `#bcd4aa`) to read on their tint. No accent changes.
New tokens `--ky-danger-soft`, `--ky-warning-soft` and `--ky-success-soft` (12% of the status
over the active panel) and the `.ky-status` pill in `shell.css`: a word, a leading dot or
icon, `data-ky-status="danger|warning|success"` or neutral. `navigation.css` puts a pill in a
navigation row at its end. README documents the status vs action rule.
`scripts/check-status-colours.mjs` (in `npm run check`) gates all twelve halves; the browser
spec `status.spec.js` measures the rendered pills.
Upgrade impact: status colours change wherever products use `--danger`, `--warning` or
`--success`; contrast stays at least 4.5:1. Products adopt `.ky-status` for state badges and
drop local pill styles in a later step. No known vulnerability IDs apply.

### 0.7.1 — phone tab focus ring (pending)

On phones the nav row scrolls sideways and clipped the focus ring of the first tab. The ring now sits inside each tab (`outline-offset: -2px`). Upgrade impact: refresh the source copy. No known vulnerability IDs apply.
### Development tooling: minimatch 11 (pending, no version bump)

Pins the development-only `minimatch` (pulled in by ESLint) to ^11.0.1 through
`overrides`. ESLint 10.13 and 10.14 still ask for ^10, so updating ESLint does not
fix it. No shipped asset changes, so consumers need no re-sync. Fixes
GHSA-g3hv-75wg-m249 / CVE-2026-118764 (moderate: denial of service through
globparts amplification in minimatch before 11.0.1). `npm audit` now reports 0.

### 0.7.0 — shared app frame and drift fixes (pending)

Based on 0.6.0 (palette pairs). Adds KyCalendar's app frame to `shell.css`:
`.ky-app`, `.ky-sidebar`, `.ky-brand` (28px mark and name), `.ky-sidebar-foot`,
`.ky-content`, and the phone header `.ky-mobile-head` with an icon-only
`.ky-mobile-signout` and a page-end `.ky-content-foot` licence line. `navigation.css`
gives `.ky-nav-item` rows inside `.ky-nav` KyCalendar's geometry (40px rows, 16px
icons, `--ky-type-nav`), plain `.ky-nav-section` labels, and on phones a row of
sideways-scrolling tabs with a scroll-driven edge fade. New tokens
`--ky-content-inset` (32px; 16px at 720px and narrower) and `--ky-content-max` (72rem).
Sign-in: `.ky-auth-theme select` takes KyCalendar's picker look, the picker row keeps
40px when empty, and the brand sits at a fixed top offset instead of being centred,
so the card's height no longer moves it.
Upgrade impact: additive class names; a bare `.ky-nav-item` keeps state-only
styling. The sign-in brand moves by at most a few pixels at 900px high and stays put
on other card heights. Refresh the complete source copy, adopt the classes and delete
local equivalents (drift spec section B). No known vulnerability IDs apply.

### 0.6.0 — light/dark palette pairs (pending)

Based on 0.5.0 (shared shell). The catalog is twelve halves in six pairs,
exported as `THEME_PAIRS` (Busnes, Matter, Ocean, Forest, Ky, Nord); each catalog
entry names its `pair`. A saved half ID keeps a fixed mode. A saved pair ID
(`<name>-pair`) follows the OS: `findTheme` and `applyThemeVariables` resolve it by
`prefers-color-scheme`, and `watchChoice` now re-applies on every OS change (its
`hasChoice` argument is ignored). New `findPair`; new half `forest-light`.
Light Matter, Dark Matter, White Cliffs, Polished Ky, Patina Ky and Paper take the
pairs spec values. `paper` is renamed "Nord Light" (alias "Paper Clean") and uses the
shared status colors; `nord` is renamed "Nord" (alias "Nord Slate"); `patina` and
"Patina Ky (base)" are aliases of `patina-ky`. Removed: tropics, tropic-night, coffee,
cyber-punk, neon-purple, space, sky, sun, cyber and oled; saved values resolve to
nothing, so products fall back to Busnes following the OS. Pair previews show both
halves (`appearance.css`, generated `appearance-themes.css`).
Upgrade impact: refresh the complete source copy; products whose `apply` is not
idempotent or that list the catalog must adopt pairs. KyCalendar is the reference
consumer. No known vulnerability IDs apply.

### 0.5.0 — shared shell (pending)

Adds `shell.css`, exported as `@busnes/ky-ui/shell.css` and copied to consumers.
It holds KyCalendar's sign-in card, sidebar user block with "Sign out", licence line,
About dialog with an outlined Close, and page head, so all products can render the same
markup. README `## Shell` documents that markup and the required accessible names.
The sign-in card is 360px wide (KyCalendar: 400px). Upgrade impact: none until a product
adopts the markup. Refresh the source copy, then replace the local equivalents.
No known vulnerability IDs apply.

### Repository metadata — REUSE 3.3 (pending, no version bump)

Every file now states its license and copyright in machine-readable form
([REUSE](https://reuse.software/) 3.3): `REUSE.toml` labels the repository MIT,
(c) 2026 Busnes.app, `LICENSES/MIT.txt` holds the text, and CI runs `reuse lint`.
No shipped asset changes, so the package version stays 0.4.3. Upgrade impact: none.

### 0.4.3 — named-theme warning colors (pending)

Based on source `2900a49` (0.4.2). Named palettes now set and clear the warning
alias alongside danger and success, using the selected palette's scheme rather
than the OS. Previously the warning alias could be unset or inherit the opposite
scheme's color. The shared dark warning is slightly lighter to reach 4.5:1
on Nord's hover surface (previously 3.91:1). Busnes Dark uses the same token.
Upgrade impact: refresh the complete source copy and rebuild consumers. KyPulse
is the initial scoped consumer. Saved theme IDs, names and choices are unchanged.
The managed-variable TypeScript declaration includes the warning alias.
No known vulnerability IDs apply.

### 0.4.2 — named-theme status contrast (pending)

Based on source `f270e22`. Named palettes without status colors use the shared
danger/success defaults for the selected palette's scheme, including when the OS
uses the opposite scheme. Patina, Cyber, Nord and Paper status colors are adjusted
within their existing hue families to reach 4.5:1 on panel and hover surfaces.
Field borders derive from strong ink so all named palettes reach 3:1 against
their page and panel surfaces.
Upgrade impact: refresh the complete source copy and rebuild consumers. Theme IDs,
names, aliases, preview colors and saved choices are unchanged. The initial scoped
consumer is KyNotes; other products are pending their own UI passes. No known
vulnerability IDs apply.

### 0.4.1 — first-paint theme bootstrap (pending)

Based on 0.4.0 source `ab7a039`. Sync now generates `themes-browser.js`, a classic-script
copy of `themes.js` that defines `window.kyThemes` with the same exports. A synchronous
head script can then apply a saved named theme before first paint; KyDNS and KyRecovery
use it to restore their pre-0.4.0 first-paint guarantee. `themes.js` stays the only
catalog source. Upgrade impact: every consumer refreshes its complete copy; products that
keep deferred modules are unchanged. No known vulnerability IDs apply.

### 0.4.0 — fleet Appearance (pending)

Preview swatches have a hairline boundary so their sidebar remains visible when
it matches the surrounding panel. Border-box sizing retains their 48px height.
Shared description, name and mode styles wrap consistently. Products keep the
Appearance navigation link and remove the navigation theme dropdown.

Based on source `0962260`. Adds shared responsive Appearance theme-preview radio cards, with native keyboard selection, persistent selected indicators and product-owned theme catalogs/adapters. The consumer manifest now includes `appearance.css`; every consumer must refresh its complete source copy. Expands the active inventory to the existing Drive and Pulse interfaces. The common catalog retains all 22 named themes plus Match system; generated external CSS supplies previews without inline attributes. Existing named choices, keys and OS fallback remain product contracts. No known vulnerability IDs apply. Pending rollout and review evidence do not certify 9/10 or deployment.

### 0.3.0 — suite UI cohesion (pending)

Based on source `41daa93`. Adds shared typography, spacing, control geometry,
field-border and overlay tokens; aligns the font stack with the existing
self-hosted Space Grotesk. Existing palettes, theme keys and navigation remain.
Named palettes without a local hover token derive their navigation hover from
their own surface and ink, preserving readable hover when the OS theme differs.
Hover keeps the selected surface and accent rail instead of overriding selection.
KyCalendar and KyMessages join the active consumer inventory. Sync can target
selected consumers, preflighting all selected destinations before writing.

Upgrade impact: sync version 0.3.0 and adopt the new tokens in product-owned
layouts. The initial rollout targets KyPost, KyCalendar and KyMessages in isolated
worktrees; other consumers remain pending and suite freshness will fail until
their copies advance. The reusable `skills/ky-suite-ui` skill and dated council
evidence describe the design and its verification. No known vulnerability IDs
apply to these UI changes. This is unreleased work, with no deployment implied.

## 0.2.0 source updates

The revisions below retain the browser assets introduced in 0.2.0. Their changes
affect integration guidance, tooling, repository policy or licensing.

### [2026-10-25 — e7e3401](https://github.com/Busnes-app/ky-ui/commit/e7e3401)

Adds live Best Practices and Scorecard links, pins CI actions, publishes contributor,
security-reporting and assurance documentation, and corrects the private reporting
URL. This includes the contributing/assurance material introduced on 2026-10-23.

Upgrade impact: read the documented contribution/security process when proposing
changes. Badges show the current external results; displaying a badge does not
claim a passing certification. No application-asset rollout is required.

### [2026-10-16 — 83bbf16](https://github.com/Busnes-app/ky-ui/commit/83bbf16)

Adds the MIT license and declares it in package metadata.

Upgrade impact: carry the license notice with redistributed copies. Browser behavior
and the copied asset format are unchanged.

### [2026-10-11 — 59dd6bb](https://github.com/Busnes-app/ky-ui/commit/59dd6bb)

Removes archived KyMark and KyVault repositories from the active consumer inventory
so the public freshness check no longer attempts to clone them anonymously.

Upgrade impact: use the checked-in `consumers.json` for current release-copy targets.
This does not remove existing installations or their data and does not alter assets
already copied into other products.

### [2026-10-10 — 9393a5c](https://github.com/Busnes-app/ky-ui/commit/9393a5c)

Moves CI to Node 26 and adds OpenSSF Scorecard analysis. These are development and
repository-assurance changes, not a new browser dependency.

Upgrade impact: use the CI-supported Node version for local tooling/tests. Shipped
JavaScript remains dependency-free; consumer copies need no refresh for this change.

### [2026-09-25 — e39d468](https://github.com/Busnes-app/ky-ui/commit/e39d468)

Corrects integration guidance to load theme initialization from a same-origin external
module under `script-src 'self'`. Clarifies that deferred modules do not guarantee
saved-choice application before first paint, and that private consumer checks must
not execute mutable public upstream code beside private source.

Upgrade impact: follow the README's external bootstrap example; do not weaken CSP
with `unsafe-inline`. Keep the product's saved theme key and named-theme adapter,
and verify first-paint behavior in that product. Browser assets are unchanged.

### [2026-09-25 — 1f90713 / c02a295](https://github.com/Busnes-app/ky-ui/commit/c02a295)

Adds Chromium contract tests at desktop/mobile widths in both color schemes,
including theme persistence, cross-tab changes, restricted storage, keyboard focus
and dialogs. Adds a public-consumer freshness workflow and separates the private
KyForge comparison into its own reviewed workflow.

Upgrade impact: development verification now needs the locked Playwright dependency
and Chromium. Shared-fixture tests do not certify every product layout or live
authentication flow. Public and private freshness gates together cover the active
inventory; a green public job alone does not prove private-consumer freshness.

## [0.2.0 — 2026-09-25 — 032bcf3](https://github.com/Busnes-app/ky-ui/commit/032bcf3)

Completes the shared browser foundation: adjusts semantic palette contrast, adds a
warning token, and scopes compatibility aliases to Busnes themes so named product
palettes remain usable. Adds storage-safe preference helpers, OS/cross-tab listeners
and TypeScript declarations. Navigation styling becomes state-only, with a selected
surface/accent rail and explicit focus/disabled states. Consumer synchronization
preflights destinations, refuses symlinks, emits palette helpers plus a hashed
manifest, and supplies a local vendor-integrity check.

Upgrade impact: products must provide their own navigation geometry, spacing and
typography; those are no longer supplied by `.ky-nav-item`. Keep existing named
themes and saved choices. Refresh through the sync tool so CSS, helpers, generated
palettes and the `VERSION` manifest stay together; rebuild embedded product assets
and run that product's checks. A local integrity check proves the recorded copy,
not that a newer upstream release is unavailable. No user-data migration is needed.

## 0.1.0 — 2026-09-25

### [Versioned consumer copies — 7657866](https://github.com/Busnes-app/ky-ui/commit/7657866)

Adds a repeatable consumer-sync/check command, generated version/hash records,
updated Busnes palette values and compatibility aliases for existing product
variables. It preserves named themes rather than forcing the OS dark palette over
an explicit product theme.

Upgrade impact: inspect the palette change and alias precedence in each product.
Use the sync command to refresh the complete copy rather than hand-editing vendor
files. This is an earlier copy format; 0.2.0 expands the generated asset set and
strengthens destination checks.

### [Initial source — 89d85e7](https://github.com/Busnes-app/ky-ui/commit/89d85e7)

Introduces shared Busnes Light/Dark tokens, OS-aware theme selection and accessible
navigation states, with small JavaScript helpers and no runtime framework dependency.

Upgrade impact: integrate the shared assets through a product adapter; ky-ui does
not supply a router, page layout or application authorization. Prefer the current
integration guide rather than this revision's superseded bootstrap example.
