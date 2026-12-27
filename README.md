# ky-ui

[![OpenSSF Best Practices](https://www.bestpractices.dev/projects/15918/badge)](https://www.bestpractices.dev/projects/15918)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/Busnes-app/ky-ui/badge)](https://scorecard.dev/viewer/?uri=github.com/Busnes-app/ky-ui)

`ky-ui` is the dependency-free shared browser foundation for the Ky* web products. It provides
the Busnes Light/Dark design tokens, OS-aware theme selection, the shared app shell, and
accessible navigation primitives.

It deliberately does not provide a framework, router, component runtime, or product page
layouts. Each server self-hosts Space Grotesk, keeps its own composition, and imports the
shared CSS/JS primitives.

## What it provides

- **Design tokens & themes** (`tokens.css`, `theme.js`, `themes.js`, `themes-browser.js`): Busnes Light/Dark plus six light/dark theme pairs, type/spacing/control tokens, status tints, and optional [server default theme](#server-default-theme).
- **Appearance picker** (`appearance.css`, `appearance-themes.css`): responsive native radio-card theme selector ([Appearance](#appearance)).
- **Shared app shell** (`shell.css`, `navigation.css`, `menu.js`, `appmarks.js`, `update.js`): [app frame](#app-frame), [sign-in](#sign-in), [account footer](#account-footer-and-licence-line), [Settings menu](#settings-menu) & [Settings page](#settings-page), [app rail](#app-rail), [About dialog](#about-dialog), [page head](#page-head), [update notice](#update-notice), and [status pills](#status-vs-action).
- **Brand** (`brand.json`, `brand-krotri.json`, `check-brand.mjs`): build-time display names and a CI check for wrong-brand output ([Brand](#brand)).
- **Legal footer** (`legal-footer.js`, `legal-footer.html`, `legal-footer-krotri.html`): the EULA · Privacy Policy links and operator line, rendered from the brand build ([Legal footer](#legal-footer)).
- **Design guidance**: the reusable [Ky suite UI skill](skills/ky-suite-ui/SKILL.md).

See [CHANGELOG.md](CHANGELOG.md) for per-version additions and upgrade impact,
[CONTRIBUTING.md](CONTRIBUTING.md) for contribution rules, and
[docs/ASSURANCE-CASE.md](docs/ASSURANCE-CASE.md) for the threat model and trust boundaries.

## Use

Serve these files from the application's own origin. Put this markup in the
document head; it works with `script-src 'self'`:

```html
<link rel="stylesheet" href="/assets/ky-ui/tokens.css">
<link rel="stylesheet" href="/assets/ky-ui/navigation.css">
<script type="module" src="/assets/theme-init.js"></script>
```

Create the product-owned `/assets/theme-init.js` (or put this code in the
product's existing external entry bundle):

```js
import { applyTheme } from "/assets/ky-ui/theme.js";
applyTheme();
```

Do not add `unsafe-inline` to the script policy for theme initialization.
Modules are deferred: putting this tag in the head does not guarantee that a
saved theme is applied before first paint. Check saved-choice first paint in the
product; server-render a validated theme attribute when that preference is
available to the server, or load the generated `ky-ui/themes-browser.js` and a
product-owned classic script synchronously in the head. `themes-browser.js` defines
`window.kyThemes` with the `themes.js` exports; build pickers after `DOMContentLoaded`.
The token stylesheet follows the OS before an override is applied. Existing products
should retain their adapter, saved key and named themes rather than replace them with
this minimal default-key example.

Product CSS should map its existing local variables to the `--ky-*` tokens during migration,
then delete the duplicate token definitions once all consumers are moved.

`tokens.css` is the palette source and `themes.js` the catalog source. Generated
`themes-browser.js` is the catalog as a classic script. Generated `palettes.ts` and
`palettes-browser.js` support swatches and consumers that require literal values without
duplicating maintained palettes. Product adapters use `readChoice` and `saveChoice` with
their existing storage keys. Navigation uses `.ky-nav-item` plus ARIA state or existing
active/selected classes and product colors; spacing and orientation stay local.

### Syncing consumers

Refresh the checked-in consumer copies with
`npm run sync:consumers -- --root=/path/to/suite-worktrees`. `consumers.json` names the active
web products, including private `kyguard-server` and `zentri-billing`, and `ky-server-base`. For differently named checkouts, pass
`--paths=/path/to/paths.json` (a JSON object mapping repository names to absolute checkout
paths). For a focused release copy, pass `--consumer=<inventory name>` once per selected
product to either sync or check; every selected destination is validated before any write,
and unselected checkouts stay untouched.

Each copy includes CSS, theme preference helpers, generated palette previews and `VERSION`
with SHA-256 hashes. `npm run check:consumers -- --paths=/path/to/paths.json` compares copies
to the source. Each consumer runs `node path/to/ky-ui/check-vendor.mjs` in CI to detect
accidental local edits (it checks the recorded copy; fleet freshness is checked separately
by `npm run check:suite`). Bump the package version when releasing changes.


## Appearance

Import `appearance.css` and `appearance-themes.css` after product field/control
styles. `themes.js` supplies the common catalog of twelve halves, `THEME_PAIRS`
(six light/dark pairs: Busnes, Matter, Ocean, Forest, Ky, Nord) plus Match system; keep
the product's existing storage key and legacy-choice adapter; the shared stylesheet supplies the
same card geometry and keyboard-visible selection across React and server-rendered
pages. Use native radios inside labels, rather than implementing a custom keyboard
widget. Each picker needs its own radio group name.

```html
<fieldset class="ky-appearance">
  <legend class="ky-appearance-legend">Theme</legend>
  <div class="ky-appearance-grid">
    <label class="ky-appearance-option">
      <input class="ky-appearance-radio" type="radio" name="appearance" value="busnes-light">
      <span class="ky-appearance-preview" data-ky-preview="busnes-light" aria-hidden="true"></span>
      <span class="ky-appearance-name">Busnes Light</span>
      <small class="ky-appearance-mode">Light</small>
    </label>
  </div>
</fieldset>
```

Set `data-ky-preview` to the canonical theme ID; generated preview CSS owns its
four color properties, with Busnes values read directly from `tokens.css`. Run
`npm run generate:appearance` after a catalog or token change; tests verify the
output. `findTheme` resolves canonical IDs, names and legacy aliases. A saved half ID
is a fixed mode. A saved pair ID such as `ocean-pair` follows the OS: `findTheme` and
`applyThemeVariables` resolve it to the half for `prefers-color-scheme`, and
`watchChoice` re-applies on every OS change, so the product's apply must be
idempotent. A pair card's `data-ky-preview` is the pair ID and shows both halves.
Removed IDs return undefined, so products fall back to Busnes following the OS.
`applyThemeVariables` sets or clears named product variables through the CSSOM;
products retain theme attributes, persistence and OS-following behavior.
The product's existing external script or React handler applies changes immediately
and persists with its existing key. Keep an existing system-mode option reachable;
selecting a card records an explicit browser-local choice. Sync checked state when
another tab or OS-following changes the effective theme. Explain browser-local
persistence on the Appearance page; do not imply account-wide synchronization.

The native radio, border and focus outline carry selection without relying only on
color. The grid fits five cards in a 1000px content region and reflows on phones.
The cards sit directly on the page, without a shadowed container.

Keep the Appearance navigation link and remove the compact theme dropdown from
the navigation/sidebar, including its phone-header presentation. Descriptions use
`ky-appearance-description` and the same copy and 72ch width across products. Theme
names and mode labels wrap normally, without product-specific nowrap or clipping.

### Server default theme

KyIdentity's administrator picks one suite-wide default theme. It applies to every user who
has not saved a choice; a saved choice, Match system included, always wins. There is no lock.
The order is: the saved choice (when the catalog knows it), then the configured suite
default, then the build profile's `defaultTheme`, then Match system (Busnes following the OS).

```js
import { canonicalChoice, chooseTheme, setServerDefaultTheme } from './ky-ui/themes.js';

const suiteChoice = suiteDefaultTheme === 'system' ? undefined : canonicalChoice(suiteDefaultTheme);
setServerDefaultTheme(suiteChoice ?? brand.defaultTheme);
applyProductTheme(chooseTheme(readChoice(PRODUCT_THEME_KEY)));
```

`suiteDefaultTheme` comes from KyIdentity's public `GET /api/appearance`
(`{"defaultTheme":"nord-pair"}`). Identity returns `system` when the admin clears the
suite setting; that means use the profile default, not that the user saved Match system.
`brand` is the selected profile or its generated inputs. The app's own backend fetches
Identity's setting and hands it to the page: server-render it into an attribute such as
`<html data-ky-default-theme="nord-pair">` for first paint, or serve it from a same-origin route. ky-ui never fetches, so no product needs a cross-origin
`connect-src`, and the value only ever selects a catalog entry. `setServerDefaultTheme`
canonicalises names and aliases, returns the ID it kept or null, and is kept for the page
only. Saving a choice keeps using the product's own key. `chooseTheme` with no server
default set returns exactly what the saved value resolved to before 0.12.0, so an app
that never calls `setServerDefaultTheme` is unchanged. The same functions are on
`window.kyThemes` in `themes-browser.js`.

## Shell

`shell.css` gives every product the same app frame (sidebar, brand row, content
and phone header), sign-in screen, app rail, account footer, licence line, About dialog,
page head, Settings layout, status pills and update notice, with KyCalendar's geometry. Import it after `tokens.css` and
`navigation.css`. Unlike a bare `.ky-nav-item`, these classes own layout as well as
state, so render the markup below as written, in React or a Go template, delete
local equivalents and keep product CSS off these classes. Icons are optional,
decorative and `aria-hidden="true"`; navigation icons are 16px.

### App frame

```html
<div class="ky-app">
  <header class="ky-sidebar">
    <div class="ky-mobile-head">
      <div class="ky-brand"><img src="/app-icon.png" width="28" height="28" alt=""><span>KyNotes</span></div>
      <div class="ky-mobile-actions">
        <div class="ky-menu">…</div> <!-- The Settings menu, as in the account footer. -->
        <form method="post" action="/logout">
          <button class="ky-icon-button" type="submit" aria-label="Sign out" title="Sign out"><svg aria-hidden="true">…</svg></button>
        </form>
      </div>
    </div>
    <nav class="ky-nav" aria-label="Primary">
      <a class="ky-nav-item" href="/notes" aria-current="page"><svg aria-hidden="true">…</svg><span>Notes</span></a>
      <p class="ky-nav-section">Administration</p>
      <a class="ky-nav-item" href="/people"><svg aria-hidden="true">…</svg><span>People</span></a>
    </nav>
    <div class="ky-sidebar-foot">
      <nav class="ky-app-rail" aria-label="Apps">…</nav>
      <div class="ky-user">…</div>
      <footer><button class="ky-license-link" type="button" commandfor="ky-about" command="show-modal">&copy; 2026 &middot; MIT License</button></footer>
    </div>
  </header>
  <main class="ky-content">
    <header class="ky-page-head">…</header>
    …
    <footer class="ky-content-foot">
      <nav class="ky-app-rail" aria-label="Apps">…</nav>
      <button class="ky-license-link" type="button" commandfor="ky-about" command="show-modal">&copy; 2026 &middot; MIT License</button>
    </footer>
  </main>
</div>
```

- **Brand row:** `.ky-brand` is a 28px mark and the app name, nothing else: no
  sub-label, chip or count under it. At 1440x900 the brand row is centred at y=44
  and the first navigation row at y=108, as in KyCalendar.
- **Navigation rows:** inside `.ky-nav`, a `.ky-nav-item` is 40px tall with 44px
  pitch, 16px start padding, a 16px icon, an 8px gap and `--ky-type-nav` text.
  Wrap the label in a `span`. Mark the current page with `aria-current="page"`;
  only that row gets the accent bar and tint. Icons follow the label colour; do not
  tint them. `.ky-nav-section` is a plain text label: no chevron, nothing collapses.
- **Content:** `.ky-content` starts `--ky-content-inset` (32px, 16px on phones) from
  the sidebar, so x=272 at desktop widths, and is at most `--ky-content-max` (72rem)
  wide plus the inset. `.ky-page-head` spans the full content width. A full-bleed
  page such as a calendar may set `max-width: none` on its own `.ky-content`.
- **Phones (720px and narrower):** the sidebar becomes a sticky header. Its first
  row is the brand and `.ky-mobile-actions`: the same icon buttons as the account
  footer, Settings (where the app shows it) then Sign out. The navigation becomes one row of icon-and-label tabs that
  scrolls sideways, with the hidden edge faded (a scroll-driven animation; browsers
  without one scroll unfaded). Section labels, user name, role and the sidebar
  licence line are hidden; `.ky-content-foot` repeats the app rail and the licence
  line at the end of the page instead, never under the tabs. On desktop it is hidden.

### Sign-in

```html
<main class="ky-auth">
  <div class="ky-auth-theme">
    <select aria-label="Color theme"><option value="system">Match system</option>…</select>
  </div>
  <div class="ky-auth-body">
    <div class="ky-auth-brand">
      <img src="/app-icon.png" width="56" height="56" alt="">
      <h1>Krotri Notes</h1>
      <p>Your notes, on your own server.</p>
    </div>
    <form class="ky-auth-card" method="post" action="/login">
      <div class="ky-auth-field">
        <label for="login-username">Username</label>
        <input id="login-username" name="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" required>
      </div>
      <div class="ky-auth-field">
        <label for="login-password">Password</label>
        <input id="login-password" name="password" type="password" autocomplete="current-password" required>
      </div>
      <p class="ky-auth-check" data-ky-state="passed" aria-live="polite"><svg aria-hidden="true">…</svg><span>Browser check passed</span></p>
      <button class="ky-auth-submit" type="submit">Sign in</button>
      <a class="ky-auth-link" href="/forgot">Forgot your password?</a>
      <!-- Only when SSO is configured: -->
      <hr class="ky-auth-divider">
      <a class="ky-auth-sso" href="/sso/login">Continue with KyIdentity</a>
    </form>
    <p class="ky-auth-help">Notes are encrypted in this browser before they reach the server.</p>
  </div>
  <!-- The legal footer from legal-footer.js or the static snippet, as below. -->
</main>
```

- The app name is the page's only `h1`. The mark has `alt=""`, because the name follows it.
- Every field is a `.ky-auth-field` holding a `label` whose `for` matches the input's unique `id`. Do not rely on placeholders.
- `.ky-auth-theme select` is KyCalendar's picker: field border, 14px text, a 40px
  height and a filled caret drawn in CSS. It sits top-right, 16px from both edges.
  The row keeps 40px when a product has no picker.
- The brand block sits at a fixed top offset (`calc(16vh + 2.5rem)` below the
  picker row; the mark's top is at y=240 at 900px high), not centred on the card,
  so a password-only card or a help line does not move it.
- `.ky-auth-check` has no box. `data-ky-state` is `passed` or `failed`; leave it off while the check runs.
  The passed text is "Browser check passed". Where no check runs, render the line
  empty (`<p class="ky-auth-check"></p>`) so it keeps its height.
- The card can be the `form`, or a `div` holding one `form` per step, for example a two-step code with an `h2`.
- The button says "Sign in", and the account footer's icon button is named "Sign out".
- Leave out the divider and SSO button when no provider is configured, and `.ky-auth-help` when there is no note.
- `.ky-auth-help` is one short muted sentence under the card. The sign-in screen
  has no licence line; its legal footer follows the body, outside the card.
- `.ky-auth-legal` remains a compatibility style; replace it with the legal footer below.

### Legal footer

Never hand-write this footer: render it with `legal-footer.js` (any framework or none) or
include a generated static snippet (Go templates, static sites). Both draw the same markup
from the selected **generated** brand build, so the text, URLs and order cannot drift. Adopt it
in your usual ky-ui sync: sync copies `legal-footer.js`, `legal-footer.d.ts` and the four
snippets below, then delete the product's own `LegalFooter` component or template and any
local `.ky-code-notice` rule.

| Page | Ky | Krotri |
|---|---|---|
| App page (sign-in, first run, app shell) | `legal-footer.html` | `legal-footer-krotri.html` |
| Static site | `legal-footer-site.html` | `legal-footer-krotri-site.html` |

Both rows hold the same markup today; keep including the file for your kind of page.

The footer is, in order:

1. the links row **EULA · Privacy Policy**, from the brand's `legal` URLs. Krotri supplies
   `legal`; Ky does not, so self-hosted Ky gets no Krotri EULA and no links row;
2. the line `strings.operatorLine` ("Krotri, built on Ky Technologies." for Krotri,
   "Built on Ky Technologies." for Ky).

The footer carries no warning about unverified code. A browser app says so once, in its
encryption settings, as normal help text (no box, no warning colour), from the brand build:

- `strings.browserTrustLine`: "In a browser, you trust Krotri's server to send you the right
  code each time you open the app." (Ky builds: "you trust this server");
- `strings.phoneAppsLine`: "The phone apps are signed and don't load their own code from the
  server." (Ky builds: "don't load their code from the server"). Show it only where it is
  true: an app with no phone app leaves it out;
- `strings.phoneSignInLine`: "Signing in to them opens a Krotri Account page in the browser,
  and you trust that page the same way." Show it after `phoneAppsLine`, only where the app's
  phone app signs in through that page. Ky builds hold an empty string: show nothing.

The licence line stays in the sidebar (and `.ky-content-foot` on phones), outside this footer.

```js
import brand from './ky-ui/brand-build.json'; // the selected build: brand-build-krotri.json for Krotri
import { renderLegalFooter, fillLegalFooter } from './ky-ui/legal-footer.js';

main.append(renderLegalFooter(brand));          // plain DOM: a new <footer class="ky-legal-footer">
```

```jsx
// React: the element is React's, its children are ky-ui's. Angular: call fillLegalFooter in ngAfterViewInit.
<footer className="ky-legal-footer" ref={el => { if (el) fillLegalFooter(el, brand); }} />
```

```html
<!-- Go html/template: parse the snippet your build tag selects (legal-footer-krotri.html for the
     hosted tag, legal-footer.html otherwise) into the template set and include it with
     {{template "legal-footer-krotri.html"}}. As a string value it would be escaped. -->
<footer class="ky-legal-footer"><div class="ky-legal-links"><a href="https://krotri.com/eula.html" target="_blank" rel="noopener noreferrer">EULA</a><span aria-hidden="true">·</span><a href="https://krotri.com/privacy.html" target="_blank" rel="noopener noreferrer">Privacy Policy</a></div><p class="ky-legal-line">Krotri, built on Ky&nbsp;Technologies.</p></footer>
```

`legalFooterHTML(brand)` returns the same string as `renderLegalFooter(brand).outerHTML`,
and `legalFooterModel(brand)` the checked parts; both throw on a missing line or a non-https
legal URL. `npm run generate:legal-footer` regenerates the committed snippets after a profile
change; a unit test fails if they are stale. A Krotri `check-brand.mjs --built` run fails any
sign-in or shell page without these exact links and line (see [Brand](#brand) CI); it does not
check the notice.

For `.ky-auth`, put it directly after `.ky-auth-body`. For a first-run or other
non-auth page, `.ky-legal-page` is a viewport-height flex column: put the content
first and this footer last. For an app shell, make it the **last child of the main
content column** (`.ky-content`), after the page content. Never put it inside the sidebar,
and never as a sibling of `.ky-app` or `.ky-sidebar` where it would run under the sidebar.
The sidebar keeps the full shell height. The footer sits at the bottom of the column when
content is short (`shell.css` makes a `.ky-content` that holds it a flex column) and after the
content when it is long, without overlaying it when text is enlarged. Do not use fixed positioning.

The links sit directly above the operator line. Krotri supplies `legal`; Ky does
not, so self-hosted Ky gets only its operator line and no Krotri EULA. The operator
line shrinks with its container to a `0.625rem` floor (10px at the default root size)
and then wraps between words rather than clipping or ellipsizing. Krotri's profile
uses U+00A0 inside `Ky Technologies`; preserve that character when generating native
resources. Do not add `nowrap`, clipping or line clamps.

### Account footer and licence line

```html
<!-- Only where the app has a figure to show: the Storage meter below. -->
<div class="ky-storage">…</div>
<div class="ky-user">
  <div class="ky-user-copy">
    <p class="ky-user-name" title="Walter Example">Walter Example</p>
    <p class="ky-user-role">Everyday account</p>
  </div>
  <div class="ky-user-actions">
    <!-- User-facing apps only: the Settings menu below. -->
    <div class="ky-menu">…</div>
    <form method="post" action="/logout">
      <button class="ky-icon-button" type="submit" aria-label="Sign out" title="Sign out"><svg aria-hidden="true">…</svg></button>
    </form>
  </div>
</div>
<footer>
  <button class="ky-license-link" type="button" commandfor="ky-about" command="show-modal">&copy; 2026 &middot; MIT License</button>
</footer>
```

Put both at the bottom of the sidebar. The footer is one row, as in KyDrive's
original: the name over the role on the left, each truncated with an ellipsis,
then the icon buttons. The role line is "Administrator" or "Everyday account".

- **Icon buttons:** `.ky-icon-button` is outlined, 40px square on a mouse or
  trackpad and 44px on a touch screen, with a 16px icon (Lucide `settings` and
  `log-out`). The icon is `aria-hidden`, so `aria-label` names the button and
  `title` shows the same word on hover. Settings is a menu button (see
  [Settings menu](#settings-menu)); Sign out is a form `POST` or a button with a
  click handler. Settings comes first, Sign out last.
- **Current state:** while Settings is open, the gear carries `aria-current="page"`
  and takes the current navigation row's tint and accent bar (along the bottom on
  phones), never an accent fill. No navigation row is current on Settings.
- **Which apps show Settings:** the user-facing apps KyPost, KyCalendar, KyNotes
  and KyDrive put personal settings behind this button, in the footer and the
  phone header, and drop Account, Phones & apps and Appearance from the navigation.
  Admin-console apps leave the button out and keep a Settings navigation item
  that opens the same page and sections. KyDrive's button is personal Settings;
  its admin "Server settings" stays a separate navigation item.
- **Phones:** the footer is hidden; `.ky-mobile-actions` in the phone header holds
  the same buttons.
- **Name:** `accountName(user)` from `account.js` (export `./account`): the KyIdentity
  profile name (the OIDC `name` claim), else the email address, else the fixed word
  "Account", so the line is never blank. Never a username, a subject or an internal ID
  such as `native-…`. One exception, for self-hosted installs: a local account whose
  login name an operator typed (such as `admin`) may pass that login name as `name`,
  because a person chose it. Never pass a username that SSO or SCIM provisioned. Put
  the same text in `title`, so the full name shows on hover when the line is truncated.

### Storage meter

```js
import { storageMeter } from './account.js';
const meter = storageMeter(used, size); // null: render no meter
```

```html
<div class="ky-storage">
  <div class="ky-storage-bar" role="meter" aria-label="Storage used" aria-valuemin="0"
       aria-valuemax="{valuemax}" aria-valuenow="{valuenow}" aria-valuetext="{text}">
    <span class="ky-storage-fill"></span> <!-- width: {percent}% -->
  </div>
  <p aria-hidden="true">{text}</p>
</div>
```

KyDrive's original meter: a 6px track with an accent fill, then "X of Y used". Put it in
`.ky-sidebar-foot` directly before `.ky-user`, so it sits above the footer's divider, and
repeat it in `.ky-content-foot` after the app rail for phones.

- **One function:** fill every value above from `storageMeter(used, size)` and nothing
  else; don't format bytes or work out ARIA values yourself. It returns `null` when there
  is no size (self-hosted without a figure, or `ErrNoPool`): render no meter then. Over
  quota, `text` keeps the real figure while `valuenow` and `percent` stop at the size.
- **Fill:** set the fill's `width` to `percent` through the CSSOM (React's `style` prop),
  not a `style` attribute, so `style-src 'self'` holds.
- **Text:** the `<p>` is `aria-hidden`, because the meter's `aria-valuetext` already
  says the same words.
- **Figures:** on a hosted (multi-tenant) install, the organisation's suite-wide pool from
  KyIdentity's `GET /api/suite/storage?sub=` (`used_bytes` of `pool_bytes`), read by the
  app's server with its suite client credentials, never one app's own usage. On a
  self-hosted install there is no pool: show the app's own figure if it has one, otherwise
  leave the meter out. Never show a made-up quota.
- **Caching:** an app that reports its usage with `POST /api/suite/storage` may show
  `pool_bytes` and `org_used_bytes` from its last answer, but only while that answer is
  under about 60 seconds old: apps report only when usage changes, so an older answer can
  be any age. Otherwise read `GET /api/suite/storage`, cached for about 60 seconds per
  organisation. With no last answer, or an `unknown_org` answer (no figures), use the read;
  if the read returns 404 (`ErrNoPool`), show no meter.

### Settings menu

The gear does not open a page: it opens a menu of the app's Settings sections, and
each item opens that section's tab. (KyPost's first tab, Account, asks for the password
again, so a gear that went straight to Settings always hit a password prompt.) Use the
same markup in the footer and the phone header, with a different `id` for each menu:

```html
<div class="ky-menu">
  <button class="ky-icon-button" type="button" aria-label="Settings" title="Settings"
          aria-haspopup="menu" aria-expanded="false" aria-controls="ky-settings-menu"><svg aria-hidden="true">…</svg></button>
  <div class="ky-menu-list" id="ky-settings-menu" role="menu" aria-label="Settings" hidden>
    <a role="menuitem" tabindex="-1" href="/settings/account">Account</a>
    <a role="menuitem" tabindex="-1" href="/settings/devices" aria-current="page">Phones &amp; apps</a>
    <a role="menuitem" tabindex="-1" href="/settings/appearance">Appearance</a>
    <!-- App sections follow, in tab order. -->
  </div>
</div>
```

- **Items** are links, one per Settings section, in the same order as the
  `.ky-settings-tabs`. The open section's item carries `aria-current="page"`, and so
  does the gear, while Settings is open. Leave out sections this user cannot see.
  There is no "All settings" item, because the menu already lists every section.
- **Placement:** in `.ky-user-actions` the menu opens upward and spans the footer row.
  In `.ky-mobile-actions` it opens downward, aligned to the end of the buttons, never
  wider than the screen less 2rem. The panel, line and shadow are the About dialog's.
  Rows are 40px, or 44px on `pointer: coarse`. The open section's row gets the
  navigation row's tint and bar, and the focus ring sits inside the row.
- **Behaviour** follows the WAI-ARIA menu button pattern. A click, Enter, Space or
  ArrowDown opens the menu on the first item, and ArrowUp opens it on the last.
  ArrowDown and ArrowUp move between items and wrap. Home and End jump to the ends,
  and a letter jumps to the next item starting with it. Escape closes the menu and
  returns focus to the gear. Tab, or a click outside, closes it. Choosing an item
  closes the menu and puts focus on the gear before the route changes.
- **Script:** `menu.js` (export `./menu`) has no dependencies. Server-rendered pages
  call it once from their external entry script:

  ```js
  import { initMenuButtons } from "/assets/ky-ui/menu.js";
  initMenuButtons();
  ```

  `initMenuButton(button)` wires one gear. Both return a cleanup function, so React can
  call either from an effect, for example `useEffect(() => initMenuButton(ref.current), [])`.
  React can also render the markup and keep `aria-expanded` in state, as long as it has
  the same behaviour. Without a script the gear does nothing, so render the menu
  only with its script.

Each app supplies these items, in this order (its current tab order):

| App | Items |
| --- | --- |
| KyPost | Account, Phones & apps, Appearance, Mail, Notifications, Email Labels, then Status for everyday users or Server and Diagnostics for administrators |
| KyCalendar | Account, Phones & apps (everyday users only), Appearance |
| KyNotes | Account, Phones & apps, Appearance, Reminders, Colleague keys, Unsent edits |
| KyDrive | Account, Phones & apps, Appearance, Files |

**KyPost:** list Account first, but never open it automatically. The gear only opens
the menu. Enter or ArrowDown focuses Account and does not follow it. A bare
`/settings` (an old link or bookmark) should land on Phones & apps, the first section
without a password check, not on Account.

### Settings page

```html
<header class="ky-page-head">
  <div>
    <h1 class="ky-page-title">Settings</h1>
    <p class="ky-page-lede">Your account, the phones and apps that sync with it, and how KyNotes looks.</p>
  </div>
</header>
<nav class="ky-settings-tabs" aria-label="Settings sections">
  <a class="ky-nav-item" href="/settings/account">Account</a>
  <a class="ky-nav-item" href="/settings/devices" aria-current="page">Phones &amp; apps</a>
  <a class="ky-nav-item" href="/settings/appearance">Appearance</a>
  <!-- App sections follow. -->
</nav>
<section aria-label="Phones &amp; apps">…</section>
```

- A page head, then one row of section tabs, then the open section. The tabs are
  links, one URL per section, so no tab script or arrow-key handling is needed;
  mark the open one `aria-current="page"`. It takes the current navigation row's
  tint with the accent bar along its bottom edge.
- The personal sections come first, in this order: Account, Phones & apps,
  Appearance. App sections, such as KyCalendar's Sharing, follow them.
- The page head's action, if any, is the open section's, for example
  "New app password" on Phones & apps.
- The tabs reuse `.ky-nav-item` states. When they do not fit, the row scrolls
  sideways with the same edge fade as the phone navigation, and the focus ring
  stays inside each tab.

### Upgrading from 0.10

Replace the Settings `<a class="ky-icon-button" href="/settings">` in the footer and
the phone header with the [Settings menu](#settings-menu), and load `menu.js` (or wire
the same behaviour in React). The 0.10 link still renders and still works, but it skips
the menu. Nothing else changes.

### Upgrading from 0.9

Markup from 0.9 and earlier still renders: a `form` holding a text `.ky-user-signout`, directly
inside `.ky-user`, wraps to its own full-width row under the name, and
`.ky-mobile-signout` takes the outlined icon-button look. Each app should still move
to the markup above:

- Replace the `.ky-user > form` with `.ky-user-actions`, and the text Sign out with
  an icon `.ky-icon-button` carrying `aria-label` and `title`.
- Wrap the phone header's form in `.ky-mobile-actions` and rename
  `.ky-mobile-signout` to `.ky-icon-button`, so one class covers every account
  button. Both old names stay styled until 1.0.
- Move Account, Phones & apps and Appearance out of the navigation into Settings.

### App rail

```html
<nav class="ky-app-rail" aria-label="Apps">
  <p class="ky-app-rail-label" aria-hidden="true">Apps</p>
  <ul>
    <li><a href="https://mail.example.com/api/auth/oidc/login" title="KyPost" aria-label="KyPost"><img src="…appMark('kypost')…" width="24" height="24" alt=""></a></li>
    <li><a href="https://calendar.example.com/sso/login" title="KyCalendar" aria-label="KyCalendar" aria-current="page"><img src="…appMark('kycalendar')…" width="24" height="24" alt=""></a></li>
  </ul>
</nav>
```

The list comes from the app's own server, which asks KyIdentity's `/api/suite/apps`
with the signed-in user's `sub` (contract: KyIdentity-server
`docs/SUITE-DIRECTORY.md`); the browser never calls KyIdentity for it. Render one link per
entry, in the order given, with `appHref(url)` from `appmarks.js` as the `href`, its
`name` as both `title` and `aria-label`, and `appMark(id)` from `appmarks.js` as the
image (a letter badge for an ID ky-ui does not know). `appHref` returns null for anything
but an `http:` or `https:` URL (a relative one resolves against the page); drop that
entry, so a `javascript:` or `data:` URL from the directory never runs in your origin. Mark the app itself with
`aria-current="page"`; it gets the accent ring. Leave the whole `nav` out when the list
is empty or the request fails, as for local accounts or a server without SSO. Set the
`href` and text as attributes, never through `innerHTML`. The marks are `data:` URIs,
so the page's CSP needs `img-src 'self' data:`. Render the rail twice, at the top of
`.ky-sidebar-foot` and of `.ky-content-foot`: CSS shows the first on desktop and the
second on phones, so only one is ever visible or in the accessibility tree. Links are
36px on desktop and 40px on phones. Rows hold at most five links and stay even up to 20 apps: 6 sit 3 + 3, 7 sit 4 + 3, never with one link alone on the last row. `npm run generate:appmarks -- --site=<Busnes.app-site>`
rebuilds the marks from the site's icon masters (ImageMagick for the PNG ones).

### About dialog

```html
<dialog class="ky-about" id="ky-about" aria-label="About Krotri Notes" closedby="any">
  <div class="ky-about-head">
    <div>
      <h2 class="ky-about-name">Krotri Notes <span class="ky-about-version">v1.2.0</span></h2>
      <p class="ky-about-meta">Built on Ky Technologies.</p>
      <p class="ky-about-meta">&copy; 2026 &middot; Licensed under the MIT License</p>
    </div>
    <form method="dialog"><button class="ky-about-close">Close</button></form>
  </div>
  <textarea class="ky-about-license" readonly aria-label="MIT License">MIT License …</textarea>
</dialog>
```

- Use the native `<dialog>` opened as a modal, with `aria-label="About <App>"`.
  The licence button's `commandfor`/`command="show-modal"` opens it without
  script. React can call `dialogRef.current.showModal()` instead.
- Escape and the outlined Close button close it, and focus returns to the
  licence button. `closedby="any"` also closes it on a backdrop click where the
  browser supports that.
- The first meta line is the brand line from `brand.json` (see Brand).
- Omit the version pill when the version is unknown, for example before sign-in.
  The textarea carries `aria-label="MIT License"`.

### Page head

```html
<header class="ky-page-head">
  <div>
    <h1 class="ky-page-title">Settings</h1>
    <p class="ky-page-lede">Your account, the phones and apps that sync with it, and how KyNotes looks.</p>
  </div>
  <button class="ky-page-action" type="button">New app password</button>
</header>
```

The lede is one sentence. `.ky-page-action` is the page's only primary button,
and you can leave it out. On narrow screens it wraps below the title.

### Suite keyring

`keyring.js` is the browser half of KyIdentity's `#kh=` handoff for hosted apps. The app injects
its own X-Wing WASM as `{ generate(), open(seed, info, aad, packet) }` and its own server calls;
the helper holds no network code and logs nothing. Order on the app's side:

1. `beginHandoff` makes the pair and stores the seed in `ky-<app>-keyring` (IndexedDB, 10 minutes). POST
   the returned `keyring_pk` to the app's start route, `assertAuthorizeUrl` the answer, then navigate.
   Use `stashReturnTo` for `returnTo`: it must be a same-origin path, and its `#hash` waits in `sessionStorage`.
2. On landing, before the router mounts, `captureFragment` strips `#kh=…`. Claim the app's binding,
   map 404 and 429 with `errorForStatus`, then `consumeHandoff`. It returns the cached `{ kek }`
   (a non-extractable HKDF key) or throws a `KeyringError` whose `code` is one of the spec's table.
   `restoreReturnHash` puts the stashed hash back.
3. Later loads use `loadCachedKek`; sign-out calls `clearCachedKek`.
4. `sealEnvelope` / `openEnvelope` write and read `keyring/1` envelopes; `deriveSecret` gives Chat's 32-byte wrap secret (purposes `master` and `backup` only; envelopes refuse those two, so a secret is never an envelope key).

### Update notice

A tab left open across an upgrade keeps running the old build while it reads the new
server's data. `update.js` notices and offers a reload; it never reloads by itself, since
the page may hold unsaved work. Call it once from the product's entry module, before
anything adds stylesheets:

```js
import { watchForUpdate } from './ky-ui/update.js';
watchForUpdate({ name: 'KyIdentity' });
```

It records the script and stylesheet URLs the page loaded with. On focus, when the tab
becomes visible, on reconnecting and on a timer while visible, at most every five minutes
(`interval`), it fetches the entry document (`url`, default `/`) with `cache: 'no-store'`
and compares the URLs it names, read with the browser's inert `DOMParser` exactly as the live
page is read (comments are not elements). Vite hashes bundle names, so a new build differs. A
different list shows `.ky-update`, a polite `role="status"` panel in the bottom corner
("KyIdentity was updated." and, on its own line, "Reload to use the new version.", then
Reload and Dismiss), styled by `shell.css`, and checking stops. The two sentences are one
plain-text message with a newline (`white-space: pre-line`), so screen readers announce it
once; `text-wrap: pretty` keeps a long name on a narrow phone from leaving a one-word line. Offline, a failed request, a redirect (such as to sign-in),
a non-HTML response or a page naming no assets stays quiet. It needs only `connect-src
'self'`, adds no inline script or style, and returns a cleanup. Serve the entry document
with `Cache-Control: no-cache`, so Reload (and every new tab) gets the new build. Reload runs
`location.reload()`, which fires `beforeunload`: a page that can hold unsaved work (a draft,
an edit) should guard it there, as it would against closing the tab. A service
worker must send that request to the network: network-first for `/`, never cache-first.
Pages whose HTML names no hashed assets (server-rendered templates) cannot use it as is.

### Status vs action

The accent means "act here": primary buttons, the selected toggle, today, links and
focus. Danger, warning and success mean "this is the state", and never borrow it.

- Show state with `.ky-status`, never with the accent or `.ky-page-action`.
  `data-ky-status` is `danger` (down, failing, missing), `warning` (degraded, due
  soon) or `success` (up, passing); leave it off for a neutral state such as Paused.
- Every pill has a word. The pill draws a leading dot; a 14px `aria-hidden` icon in
  place of the dot is fine. Never show a bare coloured dot, and never colour only a word.
- Status text outside a pill uses `--danger`, `--warning` or `--success`; a status
  fill uses `--ky-danger-soft`, `--ky-warning-soft` or `--ky-success-soft`, a tint over
  the active palette's panel. Never fill a button or a selected control with them.

```html
<span class="ky-status" data-ky-status="danger">Down</span>
<span class="ky-status" data-ky-status="success">Up</span>
<span class="ky-status">Paused</span>
```

`npm run check` runs `scripts/check-status-colours.mjs` over all twelve halves:
status text reaches 4.5:1 on bg and panel, each pill's text 4.5:1 on its tint, the
accent and danger are at least 20 apart (CIEDE2000), and warning, success, accent
and danger are at least 10 apart from each other, and muted text (`--ink-muted`) reaches
4.5:1 on bg, panel, hover and sidebar. Add `--table` for every value.

## Brand

**Ky is the default.** Use Krotri only in our hosted multi-tenant Platform builds and
native builds for Google Play, the App Store and the Microsoft Store. Public and self-hosted
servers, F-Droid, GitHub releases, Flatpak and sideloads use Ky. See the
[owner decision](docs/specs/2026-11-29-zentri-branding.md#build-profiles-owner-decision-3-dec-2026).

| Profile | Display strings | Generated inputs | Initial `defaultTheme` |
|---|---|---|---|
| Ky | `brand.json` | `brand-build.json` | `system` (Busnes following the OS) |
| Krotri | `brand-krotri.json` | `brand-build-krotri.json` | `heather-pair` (Heather following the OS) |

Sync copies both pairs and `check-brand.mjs` into every consumer's `VERSION` manifest,
regardless of the sync environment. Choose one pair at build time; don't publish both as
web assets or make the selection at runtime.

- **Web:** only the exact build environment value `KY_BRAND=krotri` selects Krotri. Unset,
  `ky`, or any other value selects Ky. Resolve the choice once for both the application
  import and the generated HTML, manifest and service worker. The public build workflow
  leaves `KY_BRAND` unset; our private hosted build sets it explicitly.
- **Go:** embed both raw profiles and select with the repo's existing private hosted build
  tag (for example, `kyhosted` in KyPost), with Ky on the complementary build. Public
  images must not set that tag. Don't read `KY_BRAND` at Go runtime or use a request, org
  setting or `KY_APP_NAME` to select the profile. Match the embedded web build to the Go tag.
- **Native:** only the exact Google Play flavour, App Store archive target or Microsoft
  Store package target selects Krotri. All other targets select Ky, even if signed. Set
  `KY_BRAND` from the chosen target when generating resources, not from runtime settings.
- **Outside the sync inventory:** Node 26 runs `node scripts/brand.mjs` to print the chosen
  generated inputs; prepend `KY_BRAND=krotri` only for an eligible target. Enterprise
  custom builds can still pass an explicit config path to the generator or pass
  `--brand-config=/path/to/brand.json` to sync and `--check`. Sync replaces only the default
  pair, not Krotri. A custom profile does not grant eligibility for Krotri.

Use `products.<id>.name` for the brand row, sign-in, About and update notices, and the generated
`.title`, `.manifest`, `.native` and `.store` fields for static metadata. `launcherLabel` is
for the phone icon, not the in-app or store name. Ky has no suite site or named operator;
its two brand lines both say "Built on Ky Technologies." Only our hosted install should
show Krotri's `strings.operatorLine`; use `strings.technologyLine` otherwise. The `brand`
slug is the flavour (`ky` or `krotri`); product IDs, bundle IDs, storage keys and API headers
never change.

**Appearance:** Use `catalogForBrand(profile)` for the picker (or `pairsForBrand(profile)`
for pair cards). Pass the build selection `ky` or `krotri`, which is also the profile's `brand`.
When the palette catalog is available, Keystone replaces Ocean and Damson replaces the
old Ky pair in both profiles. Before that update, keep the existing picker catalog;
the generator emits `system` for any missing theme, including Heather. Rebuild with the
new catalog to pick up Heather. Use the [server default theme](#server-default-theme)
order and never write the initial default into the user's storage key.

**Mail vectors:** Ky writes `[Encrypted] Email Sent by KyPost`; Krotri writes
`[Encrypted] Email sent by Krotri Mail`. Both readers must handle both exact subjects and
keep any existing older recognition (including `[Encrypted] Email sent by Zentri.me Mail`
where already supported). The outer placeholder is display copy, not evidence of encryption;
keep MIME/protected-header handling unchanged. Test every supported input with both profiles.

**CI:** from the consumer root, run `node <ky-ui copy>/check-brand.mjs <source paths>...`
for tracked source and `node <ky-ui copy>/check-brand.mjs --built <output paths>...` for
emitted text, using the expected `KY_BRAND` from the release job in both commands. Pass real
build output (for example `web/dist`, or decoded native display metadata), not the vendored
inputs. The checker rejects Krotri in public output, the selected profile's legacy names,
and old display uses of `Zentri`. The Krotri artifact check also requires a Krotri display
marker; a URL or comment alone does not count. A Krotri `--built` run also fails any
built HTML sign-in or shell page (an element whose class is `ky-auth` or `ky-app`) whose
`.ky-legal-footer` lacks exactly the EULA then Privacy Policy links with the brand's URLs,
followed by `.ky-legal-line` holding `strings.operatorLine` (U+00A0 included, as the
character, `&nbsp;` or `&#160;`; a plain space fails). The notice is not checked. Script bundles that render a shell (an SPA) must carry the
footer classes, both labels and URLs and the operator line across their chunks; this does not
prove the footer renders, so keep the product's own render test. This text check does not inspect binary
resources or prove runtime rendering; assert the expected title/label and unchanged IDs
from both real builds in the consumer. Tracked mode skips tests, build output and the ky-ui
copy. Exceptions for stable identifiers or historic read-only recognition go in
`brand-allow.txt`, one `path-regex:line-regex  # reason` per line. Keep those exceptions
narrow and don't allow wrong-brand display copy.

## Boundary

The package is browser UI infrastructure. `ky-primitives` remains the home for Go protocol, crypto, and recovery primitives; it should not absorb CSS or browser behavior.

## Verification

```sh
npm ci
npm run check
```

`check` runs ESLint's recommended JavaScript checks with zero warnings allowed,
then the unit tests. `npm run lint` runs the linter alone. It checks shipped
JavaScript, tooling and tests with the appropriate browser/Node globals; fix
findings or explain a narrowly scoped false-positive suppression in the source.

`npm ci && npx playwright install chromium && npm run test:browser` runs the shared
browser contracts at 390px/1280px in light/dark Chromium. The fixture imports the
shipped primitives; it is not an application mockup or an end-to-end product test.
Assertions cover overflow, focus, selected/disabled states, native dialogs,
OS/explicit/legacy choice transitions, cross-tab updates and denied storage.
CI retains screenshots and failure traces in `browser-results` for seven days.

## Suite freshness

`npm run check:suite` shallow-clones the public consumer default branches from `consumers.json` into
an owned temporary directory and invokes the existing exact-byte `--check`.
It logs each checked commit, fails on fetch errors/missing/stale files, and cleans
up on completion. Git credential helpers are disabled for these public fetches.
It neither executes consumer code nor writes to those repos.
The private repositories `kyguard-server` and `zentri-billing` run the same `--check` in their own CI against
ky-ui's main every day and on each change to their copies.
The `consumer-freshness` workflow runs daily, after pushes to main, and manually;
it needs no cross-repository token. A release can legitimately turn it red until
the corresponding consumer updates merge. Open the failed Actions run, sync the
reported consumers in isolated worktrees, and submit their updates as PRs.
This checks freshness against the selected ky-ui revision, not package-registry
availability. Consumer build checks still enforce their own pinned integrity.

Archived KyForge, KyMark and KyVault are outside the active consumer inventory.
Existing installations and their saved choices remain untouched.

## License

ky-ui is released under the [MIT License](LICENSE.txt).

[![OctoCounts](https://api.octocounts.com/badge/Busnes-app/ky-ui/branch/main)](https://octocounts.com/github/Busnes-app/ky-ui/tree/main)

## Documentation

- [Assurance case](docs/ASSURANCE-CASE.md) — threat model, trust boundaries, and why the security requirements are met.
- [Ky suite UI skill](skills/ky-suite-ui/SKILL.md) — reusable visual contract and review rubric for suite products.
- [Contributing](CONTRIBUTING.md) — how to propose a change and what it must pass.
- [Code of conduct](CODE_OF_CONDUCT.md) — community expectations and adversarial review boundaries.
- [Security policy](SECURITY.md) — how to report a vulnerability privately.
- [Release notes](CHANGELOG.md) — what changed in each release, and its upgrade impact.
