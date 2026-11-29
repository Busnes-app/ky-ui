# Zentri branding: one brand config for every user-facing app

Status: draft for the owner's approval

Date: 2026-11-29. Owner decision of 29 Nov 2026. This is a docs-only change: no app repo changes yet.

## Decision being implemented

Every user-facing app (mobile, desktop, web UI, browser extensions) carries the Zentri brand.
The Ky core stays Ky: server repos, container images, Helm/k8s, env vars, self-host docs and
repo names. Self-hosters run the Zentri apps against their own Ky server.

| Ky product | Stable ID (KyIdentity client ID, `appmarks.js`) | Zentri name |
|---|---|---|
| KyPost | `kypost` | Zentri Mail |
| KyDrive | `kydrive` | Zentri Drive |
| KyCalendar | `kycalendar` | Zentri Calendar |
| KyNotes | `kynotes` | Zentri Notes |
| KyMessages | `kymessage` (and `kymessage-chat`) | Zentri Chat |
| KyVault | `kyvault` | Zentri Vault |
| KyIdentity (accounts) | `kyidentity` | Zentri Account |
| KyVerify | `kyverify` | Zentri Verify (see Q5) |
| KyAuth | `kyauth` | Zentri Auth |
| KyVault browser extension | `kyvault-extension` | Zentri Vault extension |

About and sign-in screens carry the line the zentri.me footer uses:

> Operated by busnes.app LLC and built on Ky Technologies.

The site's exact footer text is "Zentri.me is operated by busnes.app LLC and built on Ky
Technologies." (zentri-site `index.html:387`, `pricing.html:278`, `founders.html:310`,
`compare.html:431` @ c0a483c). The app line is that sentence without its "Zentri.me is"
subject. The legal operator is busnes.app LLC, and "Ky Technologies" is the technology's
name.

Hard rules:

- Never change bundle IDs, package names, application IDs or store IDs. Change only the
  display name, the icon and the copy.
- One shared brand config drives every app, so an Enterprise white-label stays possible later.
- No forks and no per-brand product flavours.
- Never rename an identifier that existing users' data, keys or pairings depend on. The
  inventory lists each one under "stays Ky".

## Scope and reading notes

The inventory below was read from each repo's remote default branch, not from local checkouts.
Citations are `path:line` at the short SHA in each repo's heading. Line numbers drift, so
search for the quoted text if a line has moved. Counts are approximate, from `git grep` with
vendored copies, built output (`web/dist`) and tests excluded.

## 1. The brand config

### 1.1 Format and location

The brand config lives in ky-ui, the suite's shared design contract. ky-ui already ships
tokens and the app marks to every web consumer.

- **Visual tokens stay in `src/tokens.css`.** The brand does not change the palette. A later
  Enterprise white-label would supply its own palette in the format `tokens.css` already uses.
- **Strings table: `src/brand.json`.** This is new and holds data only, no code:

```json
{
  "schema": 1,
  "brand": "zentri",
  "suite": "Zentri",
  "operator": "busnes.app LLC",
  "technology": "Ky Technologies",
  "site": "https://zentri.me",
  "strings": {
    "operatorLine": "Operated by busnes.app LLC and built on Ky Technologies.",
    "technologyLine": "Built on Ky Technologies.",
    "encryptedMailSubject": "[Encrypted] Email sent by Zentri Mail"
  },
  "products": {
    "kypost":     { "name": "Zentri Mail",     "short": "Mail",     "legacy": ["KyPost"] },
    "kydrive":    { "name": "Zentri Drive",    "short": "Drive",    "legacy": ["KyDrive"] },
    "kycalendar": { "name": "Zentri Calendar", "short": "Calendar", "legacy": ["KyCalendar"] },
    "kynotes":    { "name": "Zentri Notes",    "short": "Notes",    "legacy": ["KyNotes"] },
    "kymessage":  { "name": "Zentri Chat",     "short": "Chat",     "legacy": ["KyMessages", "KyMessage"] },
    "kyvault":    { "name": "Zentri Vault",    "short": "Vault",    "legacy": ["KyVault", "Vaultwarden", "Bitwarden"] },
    "kyidentity": { "name": "Zentri Account",  "short": "Account",  "legacy": ["KyIdentity", "KySignOn"] },
    "kyverify":   { "name": "Zentri Verify",   "short": "Verify",   "legacy": ["KyVerify", "Zentri Guard"] },
    "kyauth":     { "name": "Zentri Auth",     "short": "Auth",     "legacy": ["KyAuth"] },
    "kyvault-extension": { "name": "Zentri Vault extension", "short": "Zentri Vault", "legacy": ["KyVault"] }
  }
}
```

- **Keys.** Products are keyed by the stable KyIdentity client ID that `appmarks.js` already
  uses. Those IDs are identifiers and stay Ky.
- **`name`.** Used for the display name, the About and sign-in heading, window titles and
  notification titles.
- **`short`.** Used for the web manifest `short_name`, home-screen labels and the app rail
  tooltip inside the suite. It keeps launcher labels under truncation limits.
- **`legacy`.** Feeds the CI check in §1.3. The `kyvault` list also carries the upstream
  "Vaultwarden"/"Bitwarden" names, because KyVault's user-facing copy still uses them (§2.9).
- **`strings`.** Holds sentences that more than one repo must keep word for word.
  - `operatorLine` must match the site. ky-ui's test compares it with the zentri-site footer
    text minus "Zentri.me is" (§1.3).
  - `encryptedMailSubject` is used by four repos today (§2.1).
- **Product-specific copy stays in the product.** It reads its name from the config rather
  than repeating it. For example, "Unlock KyAuth" becomes `"Unlock " + brand.name`, or a
  string resource with a `%s`.

A generator, `scripts/brand.mjs`, renders `brand.json` into one small file per platform and
commits them under `src/brand/`. Those files are listed in §1.2, and the generator follows the
pattern of `scripts/appmarks.mjs`. `npm run check` fails when the generated files are stale.
White-labelling later means replacing `brand.json` and running the generator: one file, with
no fork and no flavour.

### 1.2 How each app consumes it

**Distribution.** Web consumers already receive ky-ui through `scripts/sync-consumers.mjs`
(`consumers.json`), so `brand.json`, `brand.js` and `brand-browser.js` are added to its
`files` list.

Native repos are not ky-ui consumers today. A new `brand-consumers.json` maps each native repo
to the path and platform files it receives, for example:

```json
{ "KyAuth-android": { "path": "app/src/main/res/values", "files": ["android/brand.xml"] } }
```

`sync-consumers.mjs --check` covers both maps, and so does the freshness workflow
(`check-suite.mjs` reads public default branches read-only). A stale copy fails ky-ui's
scheduled check, just as a stale `shell.css` does today.

| Platform | File the generator writes | How the app uses it |
|---|---|---|
| Web SPA (Vite: KyPost, KyCalendar, KyNotes, KyDrive, KyMessages, KyIdentity, KyVault-web) | `brand.js` (ESM), `brand-browser.js` (classic, `window.kyBrand`), `brand.json` | (1) A ~15-line Vite plugin in ky-ui, `vite-brand.mjs`, is synced with the rest. It replaces `%KY_BRAND_NAME%` in `index.html` `<title>` and writes `manifest.json` `name`/`short_name` at build time, so the title and install name are right without JS. (2) The React code imports `brand.js` for the shell brand row, sign-in `h1`, About dialog, `watchForUpdate({ name })` and notification titles. |
| Go servers (user-visible server text: emails, Go-rendered HTML pages, TOTP issuer, WebAuthn RP name, push titles) | `brand.json` | Each server adds one tiny `internal/brand` package that `//go:embed`s the vendored `brand.json`. A unit test asserts the embedded copy equals the synced `web/src/ky-ui/brand.json` (byte-for-byte), so the server and the SPA cannot disagree. |
| Android (KyAuth, KyPost, KyDrive), flavour-free | `android/brand.xml` (`<string name="brand_name" translatable="false">Zentri Auth</string>`, `brand_operator_line`, …), one file per app | The file is copied into `app/src/main/res/values/`. `app_name` becomes `@string/brand_name`, other strings use `%1$s` placeholders, and Kotlin literals use `getString(R.string.brand_name)`. No product flavour is added. KyPost's existing `fdroid`/`github` flavours keep their suffix: "Zentri Mail (F-Droid)". |
| iOS / macOS (KyAuth-iOS, KyPost-for-Mac, kydrive-desktop/macos) | `apple/Brand.xcconfig` (`KY_BRAND_NAME = Zentri Mail`), `apple/Brand.swift` (`enum Brand { static let name = "Zentri Mail"; static let operatorLine = "…" }`) | The project's base configuration includes `Brand.xcconfig`. `INFOPLIST_KEY_CFBundleDisplayName = $(KY_BRAND_NAME)`, and the permission prompts (`INFOPLIST_KEY_NS…UsageDescription`) use `$(KY_BRAND_NAME)`. Swift code uses `Brand.name`, and `Localizable.xcstrings` entries take a `%@`. **`PRODUCT_NAME` stays** (it is the `.app` bundle filename and the release workflow depends on it, KyPost-for-Mac `release.yml:291`). On macOS, set `INFOPLIST_KEY_CFBundleName = $(KY_BRAND_NAME)` instead, so the menu bar shows the brand. Asset catalogue: the `AppIcon.appiconset` art is replaced in place, keeping the same set name (§3). |
| Linux Qt/QML (KyAuth-Linux, KyPost-for-Linux, kydrive-desktop/linux) | `linux/brand.cmake` (`set(KY_BRAND_NAME "Zentri Mail")`…), `linux/brand.h` | CMake `configure_file` turns `*.desktop.in`, `*.metainfo.xml.in`, `*.notifyrc.in` and the Flatpak page into the built files, with `Name=@KY_BRAND_NAME@`. C++ calls `setApplicationDisplayName(KY_BRAND_NAME)` and exposes it to QML as a context property. **`setApplicationName` and the organisation domain stay**, because they pick the data and settings directories (§2.3, §2.4). |
| Windows (kydrive-desktop/windows) | `windows/Brand.props` (MSBuild property) | `Package.appxmanifest` `DisplayName`, tray and toast text. The package identity name stays. |
| Electron (kynotes-desktop, kymessages-desktop: placeholders, no code yet) | `brand.json` | `electron-builder` `productName` from `brand.json`, and window titles from `brand.js`. Electron derives the `userData` directory from the app name, so the first commit pins it with `app.setPath('userData', <appData>/kynotes)`. A later rename or white-label then cannot move users' data. The package `name` and `appId` stay Ky. |
| WebExtension (KyVerify; the planned KyVault extension, a Bitwarden fork) | `webext/messages.json` fragment (`extName`, `extShortName`) | Manifest `"name": "__MSG_extName__"` and `"short_name": "__MSG_extShortName__"`. The build merges the fragment into `_locales/en/messages.json`. `browser_specific_settings.gecko.id`, the Chrome/Edge extension IDs and the store listing IDs stay. |

**Shell contract changes in ky-ui** (README `## Shell`). These ride in the first rollout PR:

- **About dialog.** `.ky-about-meta` reads the operator line (see Q2 for self-hosted
  installs) instead of "Developed by Busnes.app" (README.md:468).
- **Sign-in.** A new one-line, muted `.ky-auth-legal` under the card carries the same line.
  Today the contract says "The sign-in screen has no footer and no licence line"
  (README.md:272), so that sentence changes too.
- **Examples.** The examples swap `KyNotes` for `{brand.name}` placeholders.

### 1.3 CI: no hardcoded old display names

ky-ui ships `scripts/check-brand.mjs` to every consumer, both web and native, in the same
sync. It needs only Node, which GitHub's Ubuntu and macOS runners have. Each repo's CI runs:

```
node <ky-ui copy>/check-brand.mjs --product=kypost
```

The check fails when any `legacy` name from `brand.json` appears as a whole,
case-sensitive word (`\bKyPost\b`) in a user-facing file:

- **Resource and metadata files, scanned whole:** `strings.xml`, `*.xcstrings`,
  `InfoPlist.strings`, `Info.plist`, the `INFOPLIST_KEY_*` lines of `project.pbxproj`,
  `*.desktop(.in)`, `*.metainfo.xml(.in)`, `*.notifyrc`, web `index.html`,
  `manifest.json`/`*.webmanifest`, `_locales/*/messages.json`, `fastlane/metadata/**`,
  `Distribution/AppStore/**`, and email templates.
- **Source files, string literals only:** `*.kt`, `*.swift`, `*.qml`, `*.cpp`, `*.ts(x)` and
  `*.go`. A literal is text inside `"…"`, `'…'` or a backtick template. Type names such as
  `KyPostApp` are not string literals, so they pass.

Lowercase identifiers (`kypost://`, `org.kysecurity.mail`, `kypost-vault-record/v1`) never
match the case-sensitive pattern. The case-sensitive identifiers that must stay go in a
per-repo `brand-allow.txt`, one `path:regex  # reason` per line. Examples:
`backend/internal/backup/backup.go:AppName = "KyPost"  # KyRecovery capsule identity` and
`.*: KYPOST_  # env var`.

An allow line without a reason fails the check. The allow file is reviewed like code, so
every exception is visible in one place.

The same check also guards the other direction: `operatorLine` must equal the zentri-site
footer sentence minus "Zentri.me is". ky-ui's own test pins the expected string. It does not
fetch the site in CI, so the site and the table are compared by hand at each site change (Q8).

## 2. Inventory per app repo

For each repo: what users see (changes to Zentri) and what must stay Ky. "Data" marks an
identifier whose rename would orphan existing users' data, keys or pairings.

### 2.1 KyPost-Server @ 449d998c (web UI and server-sent mail)

Changes:
- **Web `<title>`, manifest and update watcher.** `frontend/index.html:6`,
  `frontend/public/manifest.webmanifest:2-3`, `frontend/src/main.tsx:15`.
- **Sign-in, About and errors.**
  - Sign-in `h1`: `frontend/src/pages/LoginPage.tsx:502`, plus `:288`.
  - About and outage copy: `frontend/src/App.tsx:597,601,720,1055,1065`.
  - Export-only page: `frontend/src/pages/ExportOnlyPage.tsx:24,29`.
  - Go-rendered page: `backend/internal/api/sso_stepup.go:280`.
  - HTTP error text: `backend/internal/api/native_signon.go:79`,
    `sso_handlers.go:597,651,744`, `shared_state.go:328`, `lifecycle.go:184`.
- **Other UI copy.** About 90 lines in about 50 `frontend/src` files, for example
  `admin/sections/MailDomain.tsx:125`, `settings/sections/NotificationPrefs.tsx:124`, and the
  phishing banner `pages/ReadPage.tsx:2154`.
- **Mail the server sends, seen by outside recipients.**
  - The outer subject of every encrypted message, "[Encrypted] Email Sent by KyPost":
    `backend/internal/pgpmail/mime.go:84`, `frontend/src/lib/pgpClient.ts:572`,
    `frontend/src/hooks/useCompose.ts:690`. It also heads the pickup mail
    (`backend/internal/api/pickup_handlers.go:258`).
  - The send-as verification mail: `backend/internal/api/sendas_handlers.go:168,172`.
  - The self-probe message: `backend/internal/processor/sendas_self_probe.go:140`.
  - The admin update notice: `backend/internal/api/server_version.go:142-151`. It names
    "KyPost-Server", the repo, which stays.
  - The DKIM self-test subject: `backend/internal/mailmsg/deliverability.go:212`.
- **Push titles.** `backend/internal/processor/poller.go:2131`,
  `backend/internal/api/server_notifications.go:232`.
- **TOTP issuer.** `backend/internal/api/mfa_handlers.go:19`. New enrolments only: authenticator
  entries people already have keep their label.
- **Other user-visible strings.** CardDAV book name "KyPost contacts"
  (`backend/internal/api/dav_server.go:199`). Backup download name `KyPost.kycap`
  (`frontend/src/admin/sections/Backup.tsx:144`): the file name changes, the `.kycap` format
  stays.
- **Phishing heuristic.** It matches "impersonates a KyPost system notice"
  (`backend/internal/processor/phish_scan.go:39-40`), so it must learn the new name and keep
  the old one.

Stays Ky:
- **Capsule identity (data).** `backend/internal/backup/backup.go:33` `AppName = "KyPost"` is
  pinned per token by KyRecovery.
- **Headers and DNS records.** `X-KyPost-Mailbox` (`frontend/src/api/client.ts:51`),
  `_kypost-mail`/`_kypost-wkd` DNS TXT names (`frontend/src/api/nativeMail.ts:62`).
- **Data.** `kypost-pgp-recovery-v1/v2` (`frontend/src/lib/keyVault.ts:83`), about 20
  `kypost-` localStorage keys (e.g. `app/draftAutosave.ts:68`), and the `kypost://native-pair`
  scheme (`frontend/src/lib/emailHtml.ts:65`).
- **Ops identifiers.** `KYPOST_*` env vars (`.env.example:16,24`), the image
  `ghcr.io/busnes-app/kypost-server`, and `docs/*`.

The encrypted subject is one shared string. Four repos hard-code it today:
`PgpMimeWriter.kt:31` (Android), `KyPost/Utilities/PgpMimeWriter.swift:41` (Mac),
`core/pgp/PgpMimeWriter.h:57` (Linux) and `mime.go:84` (server). Nothing parses it:
`server_inbox.go:273-281` only shows it when there is no protected subject. It becomes
`strings.encryptedMailSubject` and changes in all four repos together. Mail already in
mailboxes keeps the old subject. The golden `.eml` test fixtures that contain it stay
unchanged, because they are incoming mail.

### 2.2 KyPost-for-Android @ af7ef624

Changes:
- **App name.** `app/src/main/res/values/strings.xml:2` `app_name` (manifest label
  `AndroidManifest.xml:26`, contacts authenticator label `res/xml/contact_authenticator.xml:6`).
  The flavour suffixes are at `app/src/fdroid/res/values/strings.xml:4` and
  `app/src/github/res/values/strings.xml:4`.
- **Strings.** 52 lines in `strings.xml` mention the product, for example `:3`, `:7`, `:18`
  (About), `:282`. Other products are named at `:196-206` (KyCalendar) and `:968-978`
  (KyIdentity/KyAuth).
- **Kotlin literals.**
  - Notification channel name: `push/PushNotificationDispatcher.kt:84`.
  - Messages: `mail/RelayMailSource.kt:37-38`, `pgp/PgpDecryptor.kt:71-72`,
    `security/StrongTls.kt:48,51`.
  - Device name shown on the server: `push/NativeRegistration.kt:117`.
  - Encrypted subject: `pgp/PgpMimeWriter.kt:31`.
- **Listing.** `fastlane/metadata/android/en-US/title.txt`, `short_description.txt`,
  `full_description.txt`, `images/featureGraphic.png` and the screenshots.
- **F-Droid.** `AutoName: KyPost` in fdroiddata `metadata/org.kysecurity.mail.fdroid.yml:11`
  (owner's fork, 0f37a20ed).

Stays Ky:
- **IDs.** `applicationId`/`namespace` `org.kysecurity.mail`, plus `.github`/`.fdroid`
  (`app/build.gradle.kts:73,81,136,140`). Signing env vars `KYPOST_KEYSTORE` (`:61-64`).
- **Data.**
  - Keystore alias `kypost_credential_pepper` (`security/CredentialCipher.kt:31`).
  - Contacts account `ACCOUNT_NAME = "KyPost"`
    (`contacts/device/DeviceContactAccount.kt:16`). AccountManager identifies the account by
    name plus type, so a rename orphans synced contacts. The account *label* is
    `@string/app_name` and can change.
  - Channel IDs `kypost_push`/`kypost_mfa` (`PushNotificationDispatcher.kt:18-19`).
  - The `kypost://native-pair` scheme (`AndroidManifest.xml:184-185`).
- **Technical.** iCal `PRODID:-//KyPost//Android//EN` (`mail/CalendarInvite.kt:310`).
- **Catch: the channel title does not update on existing installs.**
  `PushNotificationDispatcher.kt:80` returns early when the channel exists. Renaming the
  channel title means updating the existing channel's name, which Android allows. Keep the
  channel ID.

### 2.3 KyPost-for-Mac (iOS and macOS) @ 7e7e3b2

Changes:
- **Names and prompts.** `KyPost.xcodeproj/project.pbxproj:314,371`
  `INFOPLIST_KEY_CFBundleDisplayName = KyPost`. The six permission prompts at `:316-321`
  name the app.
- **Info.plist.** URL name "KyPost Pairing" (`KyPost/Info.plist:15`).
- **Windows and menus.** `KyPost/App/KyPostApp.swift:59` `WindowGroup("About KyPost")`,
  `KyPost/App/KyPostCommands.swift:33`.
- **Notifications.** `KyPost/App/PushNotificationDispatcher.swift:155,158,202`.
- **Strings.** About 100 Swift literals, for example `Data/Networking/HTTPClient.swift:65-73`
  and `Domain/Security/AppLockManager.swift:456`. 48 lines in `KyPost/Localizable.xcstrings`.
- **Encrypted subject.** `KyPost/Utilities/PgpMimeWriter.swift:41`.
- **Listing.** There is no App Store metadata in the repo. The iOS listing is edited in App
  Store Connect, and macOS ships Developer ID builds, not through the Mac App Store
  (`release.yml:7`).

Stays Ky:
- **IDs.** `PRODUCT_BUNDLE_IDENTIFIER = org.kysecurity.mail` (`project.pbxproj:337`) and the
  team (`:307`). `PRODUCT_NAME = KyPost` (`:339,396`) is the bundle filename the release
  workflow uses (`release.yml:291`).
- **Data.**
  - Keychain services derive from the bundle ID (`Data/Storage/KeychainStorage.swift:25`).
  - HKDF labels `kypost-vault-record/v1|v2` (`Domain/Security/DeviceAgreementKey.swift:137,418`).
  - The URL scheme `kypost` (`KyPost/App/Config.swift:13`).
  - Contacts source marker `"kypost"` (`Domain/Models/Contact.swift:141`).
- **Technical.** The background task ID `org.kysecurity.mail.pull` (`App/Config.swift:23`)
  and iCal PRODID (`Domain/Calendar/CalendarInvite.swift:200`).

### 2.4 KyPost-for-Linux @ 38c0f31

Changes:
- **Desktop entry and AppStream.** `packaging/flatpak/com.kysecurity.mail.desktop:3`
  `Name=KyPost`. `packaging/flatpak/com.kysecurity.mail.metainfo.xml:13`, description
  `:22,24,36,67,72`, and developer "Busnes Games" at `:17` (see Q10).
- **Notifications.** `packaging/flatpak/KyPost.notifyrc:3-4`.
  `app/push/NotificationDispatcher.cpp:69`, and the UnifiedPush name at `app/main.cpp:1837`.
- **Flatpak page.** `packaging/flatpak/site/index.html.in:10,33`.
- **Window, header and tray.** `app/qml/AppShell.qml:28`, `app/qml/Startup.qml:30,42`,
  `app/qml/components/AppHeader.qml:45`, `app/tray/TrayController.cpp:32`.
- **QML strings.** 53 lines, for example `AppShell.qml:1681`, plus about 19 C++ files. These
  are already marked "product name -- not translated".
- **Encrypted subject.** `core/pgp/PgpMimeWriter.h:57`.

Stays Ky:
- **IDs.** App ID `com.kysecurity.mail` (`packaging/flatpak/com.kysecurity.mail.yaml:1`), the
  D-Bus service, `command: kypost` (`:39`), and the Flatpak remote `kypost`.
- **Data.**
  - `setApplicationName("mail")`/`setOrganizationDomain("kysecurity.com")`
    (`app/main.cpp:200-202`) select the data and settings paths.
  - The Secret Service name `com.kysecurity.mail` (`app/main.cpp:583`).
  - `x-scheme-handler/kypost`.
- **The `KyPost.notifyrc` filename.** It installs to `knotifications6/`
  (`app/CMakeLists.txt:338`). Users' per-event notification settings may be keyed to it, so
  keep the filename and change only `Name=`/`Comment=`.

### 2.5 KyAuth-android @ 9716205 (Play listing)

Changes:
- **Play and F-Droid listing (fastlane).**
  - `fastlane/metadata/android/en-US/title.txt:1` "KyAuth".
  - `short_description.txt:1`.
  - `full_description.txt:1-32`, which names KyAuth, KyIdentity, KySecurity and KyPost and
    quotes the UI label "Use KyAuth without KyIdentity" (`:3`).
  - Changelogs `changelogs/5.txt`–`10.txt`, which mention Ky at `5.txt:2`, `7.txt:1` and
    `8.txt:2`.
- **Graphics.**
  - `images/featureGraphic.png` (1024×500) is drawn by `tools/feature_graphic.py:50` (the
    text "KyAuth").
  - `images/icon.png` (512) is drawn by `tools/play_icon.py:12` from
    `Busnes.app-site/kyauth-icon.png`.
  - Five phone screenshots (1080×1920), from `tools/play_screenshots.py`.
- **Second copy of the listing.** `docs/play-store/listing.md:9,15-46,53-76` already
  disagrees with fastlane: Firebase versus UnifiedPush-only (`:23,38` against fastlane
  `:9,24`), and "six theme pairs" versus "17 themes" (`:44` against `:30`). The rename PR
  makes fastlane the only source and deletes or regenerates the doc copy.
- **App strings.**
  - `app/src/main/res/values/strings.xml:2` `app_name` (`AndroidManifest.xml:19`), `about_title`
    `:28`, `signon_account_label` "KyIdentity" `:3` (the system Accounts label,
    `res/xml/kyidentity_authenticator.xml:6`), "Unlock KyAuth" `:11`, "Reset KyAuth" `:19`.
    About 17 lines in all.
  - About 64 Kotlin literals in 16 files, for example `MainActivity.kt:403,652,1652,1653,2069`.
  - Notification title `mfa/IncomingPush.kt:31,63` and channel *name* `:66`.
  - Biometric prompt `security/VaultUnlockPrompt.kt:52,95`.
  - Consumer label "KyPost" `signon/TrustedConsumers.kt:26`.

Stays Ky:
- **IDs.** `org.kysecurity.authenticator` (`app/build.gradle.kts:33,37`). KyIdentity pins
  attestation to it (`:62-63`). The account type `org.kysecurity.identity`
  (`xml/kyidentity_authenticator.xml:3`).
- **Data.**
  - Keystore aliases `kysignon-device-signing-v1` (`pairing/DeviceSigningKey.kt:27`; the
    comment at `:25` says a rename breaks paired devices), and `kyauth_credential_pepper`
    /`kyauth_pin_pepper` (`security/CredentialCipher.kt:23-24`).
  - Channel ID `kyauth_mfa_push` (`mfa/IncomingPush.kt:23`).
  - Pairing types and schemes `kyidentity:`/`kysignon:`/`kypost:` (`pairing/QrPairing.kt:48,73`).
- **Protocol.** The header `KyIdentity-Pairing-Proof` (`pairing/PairingProof.kt:14`) and the
  push payload key `"kyauth"` (`mfa/IncomingPush.kt:41,51`).
- **Ops.** The `KYAUTH_*` signing env vars and the release APK names.
- **Not decided.** The theme named "Ky" (`ThemeManager.kt:91-93`). See Q9.

### 2.6 KyAuth-iOS @ bd0a64b (App Store `id6822463935`)

Changes:
- **App Store metadata.** `Distribution/AppStore/en-US/name.txt:1` "KyAuth",
  `subtitle.txt:1` "Authenticator for KyIdentity", `promotional_text.txt:1`,
  `description.txt:1-30`, and `review_notes.txt:1-30`.
- **Display name and prompts.** `KyAuth.xcodeproj/project.pbxproj:459,496`
  `INFOPLIST_KEY_CFBundleDisplayName = KyAuth`, the push extension at `:600,625`, and the
  Camera/Face ID prompts at `:462-463,499-500`.
- **Swift.** About 57 literals in 19 files, for example `UI/LockView.swift:75`,
  `UI/RootView.swift:42,105`, `UI/PairingView.swift:44,177`, `App/AppModel.swift:108`. The
  push body is "Open KyAuth to review." (`Shared/PushCrypto.swift:98`).

Stays Ky:
- **IDs.** Bundle IDs `org.kysecurity.authenticator`(`.push`, `.tests`, `.uitests`)
  (`pbxproj:474,607,530,565`).
- **Data.**
  - App groups `group.org.kysecurity.signon` and `group.org.kysecurity.authenticator.push`
    (`KyAuth/KyAuth.entitlements:12,14`).
  - Keychain service and access group (`Shared/Keychain.swift:20,117`).
  - URL scheme `kyauth://signon` (`KyAuth/Info.plist:11,14`), which KyPost calls.
  - Return scheme `kypost` (`SignOn/SignOnHandoff.swift:13`).
- **Protocol.** The pairing header (`Pairing/PairingProof.swift:8`).

### 2.7 KyAuth-Linux @ c99dcb6

Changes:
- **Desktop entries and AppStream.** `packaging/nura/app.busnes.kyauth.desktop:2-3`,
  `packaging/click/kyauth.desktop:2-3`, `packaging/nura/app.busnes.kyauth.metainfo.xml:6-19`.
- **Click manifest.** `packaging/click/manifest.json.in:3-4` `"title"`.
- **Flatpak page.** `packaging/flatpak/site/index.html.in:6,17-19`.
- **Window title.** `qml/Main.qml:10,184`. `src/app/main.cpp:118`
  `setApplicationDisplayName("KyAuth")` is the only `main.cpp` line that may change.
- **Strings.**
  - About 10 QML strings and about 14 C++ `tr()` strings, for example
    `src/app/controller.cpp:198,279,332,492`.
  - Notification `controller.cpp:618-619`.
  - UnifiedPush description `src/app/unifiedpush.cpp:57`.
  - Device name "KyAuth on %1" (`controller.cpp:673`), shown in the KyIdentity device list.
  - Pairing error `src/core/protocol.cpp:87,109`.

Stays Ky:
- **IDs.** `app.busnes.kyauth` (Flatpak, D-Bus), the click package `kyauth.busnes`, the binary
  `kyauth`.
- **Data.**
  - `setApplicationName` and the data directory `~/.local/share/kyauth` with its lock file
    (`main.cpp:107,113,117,129-131`).
  - `~/.config/kyauth/theme.ini` (`:152`).
  - The vault AEAD associated data `kyauth-linux-vault-v1` (`src/core/vault.cpp:12`).

### 2.8 kyverify @ 5c7c3d2 (browser extension, spec only)

The default branch holds only a README. Its first line is `# Zentri Guard`
(`README.md:1,3`), and `:11` names a separate "Zentri Passwords" extension. The spec is on
`docs/guard-design` (PR #1). The owner's later answer, the KyVerify fold-in of 29 Nov, made the
product **KyVerify**, Ky-branded like KyAuth, and named the password extension the "KyVault
extension". This brief's table says "Zentri Verify" and "Zentri Auth". See Q5. No manifest
exists yet, so the extension adopts `__MSG_extName__` (§1.2) from its first commit.

### 2.9 KyVault-web @ 08b0b68 and KyVault-backend @ 812413a5

KyVault-web (Bitwarden `clients` fork) changes:
- **Titles and manifest.**
  - `apps/web/src/index.html:8,18`, `apps/web/src/app/core/router.service.ts:76`.
  - `apps/web/src/404.html:9,19`, `apps/web/src/connectors/duo-redirect.html:6,14`.
  - `apps/web/src/manifest.json:2-3`.
- **Layout.** `libs/components/src/layout/layout.component.html:76`,
  `libs/components/src/anon-layout/anon-layout.component.html:49`.
- **About.** `libs/components/src/ky-busnes/ky-about-dialog.component.ts:3,13,17,56`.
- **SVG logos with the text "KyVault".** `apps/web/src/images/logo.svg:6`,
  `logo-white.svg:6`, `libs/assets/src/svg/svgs/*.ts:4-10`.
- **i18n.** 39 strings in `apps/web/src/locales/en/messages.json` (e.g. `:2329,2347,16476`).
  66 other locale directories still say "Bitwarden".
- **Other user-visible strings.**
  - TOTP issuer `two-factor-setup-authenticator.component.ts:247,251`.
  - Recovery kit file name and heading `tenancy/personal-recovery.component.ts:201,204`.
  - Export file name `restricted-export.component.ts:125`.

KyVault-web stays Ky:
- The HKDF info `"KyVault personal recovery v1"` (`personal-recovery-crypto.ts:8,17`, data).
- The wire value `kyvaultRestrictedExport` (`restricted-export.ts:19,32`).
- The theme storage key `ky_theme` (`libs/common/src/platform/theming/ky-theme.ts:84`).
- The package names.

KyVault-backend (Vaultwarden fork) has never been Ky-branded, so it goes straight to Zentri:
- **From name and invite name.** `src/config.rs:945` `smtp_from_name` default "Vaultwarden"
  and `:675` invitation org name. Both are env-configurable already (`.env.template:640`).
- **Email templates.** 21 files in `src/static/templates/`, e.g.
  `email/email_header.hbs:6,84`, `email/twofactor_email.hbs:1,5`,
  `email/email_footer_text.hbs:3`.
- **Error and admin pages.** `templates/404.hbs:7,17,36`, `templates/admin/base.hbs:8,31`.
- **API.** `src/api/core/mod.rs:246` `/api/config` `"name"`.

KyVault-backend stays Ky: the worker module and image, the env vars, and the
`kyvault_notify` channel (`src/config.rs:880,895`).

**No KyVault browser extension exists in any Busnes-app repo.** The web app sends users to
the upstream Bitwarden extension:
`browser-extension-prompt/browser-extension-prompt-install.component.ts:20-25`,
`vault-onboarding.component.ts:167`. The "Zentri Vault extension" is therefore a name for a
future build. The fork applies §1.2's `_locales` rule.

### 2.10 KyIdentity-server @ 6351211 (Zentri Account; system mail)

Changes:
- **Web shell.** `web/index.html:6` `<title>`; there is no web manifest.
- **Sign-in and shell.**
  - `web/src/components/AuthFrame.tsx:11-12` (`branding.name || 'KyIdentity'`).
  - `Sidebar.tsx:52,56`, `LicenseFooter.tsx:16,20` (About), `Settings.tsx:23`,
    `web/src/main.tsx:15`.
  - `KeyringHandoff.tsx:55,517` (including the "KyIdentity Suite Emergency Kit" text in a file
    users keep), `Keyring.tsx:300,396`, `SessionUnavailable.tsx:9`.
- **KyAuth mentions.** `LoginView.tsx:378,381`, `StepUpPrompt.tsx:135`,
  `DeviceSettings.tsx:468,648,651`.
- **Push text.** `internal/mfa/push_relay.go:313`, `internal/mfa/push_ubuntupush.go:38`.
- **Default device name.** `internal/mfa/mfa.go:348`.
- **"KySignOn", a second internal name that users see.**
  - Logout page `internal/api/logout_handlers.go:100,138,171`.
  - Mail subjects `internal/api/access_request_handlers.go:176`,
    `internal/api/onboarding_handlers.go:381`, and `internal/store/alerts.go:723,725,727`
    ("KySignOn alert: …").
  - SCIM descriptions `internal/api/scim_inbound_handlers.go:131,172,183`.
  - App-name fallback `web/src/parsers.ts:528`.
- **Forward-auth and OAuth pages.** `internal/api/forward_handlers.go:294-295,304,335,348`,
  `internal/api/oauth_handlers.go:479`, `internal/api/keyring.go:320,325`.
- **Authenticator labels.** TOTP issuer `internal/api/device_handlers.go:352` (default
  `internal/mfa/mfa.go:115`). WebAuthn `RPName`/`RPDisplayName`
  (`internal/api/webauthn_handlers.go:109`, `internal/webauthn/webauthn.go:52`). PRF name
  `web/src/keyringPRF.ts:32`. All three are display labels; existing entries keep the old
  label.
- **Admin console.** About 60 strings, e.g. `web/src/components/AdminClients.tsx:204,269,373,414`.
- **Launcher and app-rail names** are DB rows, not code:
  `COALESCE(launcher_name, client_name, …)` (`internal/store/access_requests.go:83`). The
  defaults come from admin presets (`web/src/components/AdminClients.tsx:298-328`), system
  defaults (`AdminSystems.tsx:34-46,388-391`) and the installer flag `--launcher-name`
  (`cmd/kyidentity/setup_launch.go:26,66`), fed by KyQuickStart. The rename changes the
  defaults and adds a one-time migration that rewrites a launcher name *only while it still
  equals the old default*. It keeps the client ID, because
  `internal/api/icon_handlers.go:28-48` matches icons by ID or name.
- **Mail.** Templates are product-neutral. The From is whatever the admin configures
  (`internal/mail/mail.go:187`), and the form placeholder is `KySignOn <id@example.com>`
  (`web/src/components/AdminMail.tsx:69`). See §5.

Stays Ky:
- **Capsule identity (data).** `DefaultAppName = "KySignOn"` (`internal/config/config.go:50`),
  documented at `:48` as the stable KyRecovery pairing and capsule identity.
- **Env vars.** About 36 `KYIDENTITY_*` vars, including `KYIDENTITY_APP_NAME`
  (`config.go:420`).
- **Headers.** `X-KyIdentity-StepUp` (`internal/api/stepup.go:17`),
  `KyIdentity-Pairing-Proof`, `X-KySignOn-Export-*`.
- **Cookies.** `kyidentity_session`, `kyidentity_csrf`, `__Host-ky_fwd`.
- **Logs and docs.** CLI and log text, and `docs/`.

**Already exists:** per-org branding (name and logo, `internal/api/branding_handlers.go:21-109`)
overrides the sign-in heading and sidebar. Its fallback (`web/src/branding.ts:35,40`) becomes
`brand.products.kyidentity.name`.

### 2.11 kydrive-server @ 5ca5e0e, kydrive-desktop @ 863c81b, KyDrive-for-Android @ 184ca41

kydrive-server changes:
- **Web shell.** `web/index.html:9`, `web/whiteboard.html:7`, `web/public/manifest.json:2-3`,
  `internal/api/editor_page.go:21`.
- **App-name fallback.** `settings.app_name || 'KyDrive'` (`web/src/App.tsx:174,184,216`,
  `web/src/components/AppHeader.tsx:68`, `web/src/pages/Login.tsx:62`).
- **Other UI.** About 46 strings, e.g. `web/src/pages/GuestPage.tsx:59,85` ("Shared through
  KyDrive", seen by guests), `Devices.tsx:54,113`, `LinkDevice.tsx:66,69,81`. The server
  sends no mail of its own.

kydrive-server stays Ky:
- **Capsule identity (data).** `DefaultAppName = "KyDrive"` (`internal/config/config.go:171`,
  comment `:169-170`, used at `internal/backup/payload.go:148` and by the restore CLI).
- **Other identifiers.** `kydrive://link` (`internal/api/devices.go:86`), the crypto label
  `kydrive-org` (`internal/drive/sealed.go:43`), the image and env vars, and the cache name
  `web/public/sw.js:3`.

The `app_name` fallback reads from `KY_APP_NAME`, which is also that capsule identity. The
display name must come from the brand config and never from `KY_APP_NAME` (§6, careful).

kydrive-desktop changes:
- **Linux.** `.desktop` `linux/packaging/com.kysecurity.drive.desktop:3-4`, metainfo `:6,7,9`,
  autostart `linux/src/Autostart.cpp:81,100`, `linux/src/main.cpp:25,52-80`,
  `linux/qml/Main.qml:10,115,197-475`, and the systemd `Description`
  `linux/packaging/kydrive-sync.service.in:2`.
- **macOS.** `macos/packaging/Info.plist:8,10` (CFBundleName and DisplayName; `:14`
  CFBundleExecutable stays), `KyDriveApp.swift:11`, `AppModel.swift:213`,
  `Views.swift:48-378`.
- **Windows.** `windows/KyDrive/Package.appxmanifest:17,18` (DisplayName, and
  PublisherDisplayName "KySecurity", see Q10), `MainWindow.cs:67,120-128,301,517`.
- **Core daemon errors.** `core/cmd/kydrive-sync/rpc.go`, `accounts.go`, `daemon.go`, and
  `core/link/link.go:73`.

kydrive-desktop stays Ky:
- **ID.** `com.kysecurity.drive` on every OS.
- **Data.**
  - **The visible sync folder `~/KyDrive` and `~/KyDrive Accounts/<hash>`**
    (`core/cmd/kydrive-sync/main.go:88`). See Q11.
  - The config directory `<cfg>/kydrive` and the socket paths.
  - The keyring service `"KyDrive"` (`core/cmd/kydrive-sync/daemon.go:27`).
  - The Windows Run key `"KyDrive"` (`windows/KyDrive.Client/RunKey.cs:14,35`) and the
    StartupTask ID `KyDriveStartup` (`MainWindow.cs:423`).

KyDrive-for-Android changes:
- `app/src/main/res/values/strings.xml:3` `app_name`.
- 14 strings (`:46-109`).
- Errors `core/Api.kt:15,51,80,198-211` and `core/Tls.kt:38,69,106`.
- There is no store metadata in the repo.

KyDrive-for-Android stays Ky: `org.kysecurity.drive` (`app/build.gradle.kts:16,24`), and the
keystore alias `kydrive-device-signing-v1-` (`DeviceSigningKey.kt:32`, data).

### 2.12 KyCalendar @ 344dc8a

Changes:
- **Web shell.** `web/index.html:9`, `web/public/manifest.json:2-3`.
- **App-name fallback.** `settings?.app_name || 'KyCalendar'` (`web/src/App.tsx:152-210`,
  `AppHeader.tsx:88`, `Login.tsx:70`, `Dashboard.tsx:73`).
- **About.** `web/src/components/LicenseFooter.tsx:17,24`. Update watcher
  `web/src/main.tsx:16`.
- **Other UI.** About 50 strings naming KyCalendar, KyMessages, KyPost and KyDrive, e.g.
  `web/src/components/EventDialog.tsx:41-57,355`, `web/src/pages/KyPostStatus.tsx:22-68`.
- **Seen in CalDAV clients.** The Basic realm `internal/api/dav_auth.go:201` and the MCP text
  `internal/api/mcp.go:23,69`.
- **Mail.** Invitations and booking mail go through KyPost.

Stays Ky:
- **Technical.** iCalendar PRODIDs (`internal/calendar/edit.go:15`,
  `internal/itip/itip.go:322`, …) and the User-Agent (`internal/feed/feed.go:156`).
- **Ops.** `KYCALENDAR_*` env vars (`internal/config/config.go:38-61`; quoted verbatim in the
  UI at `KyPostStatus.tsx:22-33`, which is fine) and the image.
- **Backups are safe.** The capsule name is a separate constant
  (`internal/backup/payload.go:35` `ServiceName = "kycalendar"`), so the display fallback can
  change freely.

### 2.13 KyNotes-server @ fac5a5b, kynotes-desktop @ a1e2710

KyNotes-server changes:
- **Web shell.** `web/index.html:11`, `web/public/manifest.webmanifest:2-3`.
- **Brand row, About and sign-in.** Nav brand `web/src/components/AppNav.tsx:89`, About
  `LicenseFooter.tsx:12,40`, sign-in `h1` `web/src/main.tsx:603`.
- **Other screens.** Setup `:514,554`, tab title `:1349-1350`, shared page `:411`.
- **Notifications.** `web/src/reminders.tsx:85`, `web/public/sw.js:4`.
- **Files users keep.** The recovery file header `web/src/components/RecoveryCode.tsx:36`, and
  `web/src/backup.ts:80` `KyNotes.kycap` (the file name changes, the format stays).
- **Server HTML and errors.** `internal/httpapi/sso_routes.go:43-44,310,379`,
  `internal/httpapi/auth_routes.go:500,614`.
- **Name registered with KyIdentity.** `internal/sso/sso.go:496` `SystemName: "KyNotes"`. This
  is the launcher default (§2.10).

KyNotes-server stays Ky:
- **Capsule identity (data).** `const AppName = "KyNotes"` (`internal/config/config.go:89`),
  pinned by KyRecovery (`:86-88`).
- **Other identifiers.** The image, `KYNOTES_IMAGE`, and the notification tag `kynotes-reminder`.

The UI reads its name from `AppName` today, so it needs the display name split out first.

kynotes-desktop is a placeholder: a README and a LICENSE only (`README.md:1,3,9,13`). It
adopts §1.2's Electron rules from its first commit.

### 2.14 KyMessages-Native @ 065b006, kymessages-desktop @ b8887b8

KyMessages-Native changes:
- **Web shell.** `web/index.html:9`, `web/public/manifest.json:3-4`.
- **App-name fallback.** `'KyMessages'` (`web/src/App.tsx:156-210`, `AppHeader.tsx:56`,
  `pages/Login.tsx:128`, `Dashboard.tsx:66`, `chat/ChatSidebar.tsx:113`,
  `pages/Chat.tsx:194,1047`, `chat/types.ts:356`).
- **Push fallback title.** `web/public/sw.js:80`. Server push titles carry no brand
  (`internal/api/push_handlers.go:305-308,377-382`).
- **Copy.** `App.tsx:51`, `EncryptionIdentity.tsx:79`, `crypto/identity.ts:1425`,
  `pages/Agents.tsx:363`, `BrandingPanel.tsx:86,110`, and
  `internal/api/sso_handlers.go:155`.
- **Download names.** `pages/Agents.tsx:305`, `internal/api/agent_handlers.go:448`.

KyMessages-Native stays Ky:
- **Capsule identity (data).** `DefaultAppName = "KyMessages"`
  (`internal/config/config.go:278`; the comment at `:276-277` says capsules are sealed under
  it), overridable by `KY_APP_NAME` (`:332`) and used at `internal/backup/payload.go:116`.
- **Domain-separation labels (data).** `internal/e2eeid/e2eeid.go:30-59`,
  `web/src/crypto/engine.ts:24-39`.
- **Browser storage (data).** `web/src/crypto/store.ts:9`, `web/src/chat/searchIndex.ts:9`.
- **Other identifiers.** The S3 prefix `kymessages` (`config.go:88`) and the client ID
  `kymessage`.

**Already exists:** a per-tenant branding panel (name and logo, `internal/branding/`) layers on
top of the brand default.

kymessages-desktop is a placeholder: README only (`README.md:1,3,9,13`).

### 2.15 Sites, self-host docs and other repos

**zentri-site @ c0a483c.**
- It carries the operator line on four pages (§Decision). The line is missing from the
  footers of `privacy.html:115-130`, `eula.html:124-139`, `refund.html:94-109` and
  `404.html:42-57`.
- **It names the apps plainly, and not as in this brief's table.** It uses "Messages" and
  "Passwords" (`index.html:140-143`, `pricing.html:190,220`, `founders.html:73`) and lists
  Contacts and Tasks.
- It has no store links.
- Self-hosting is always "Ky" (`index.html:195-198,338,365`, `founders.html:71,273`). That is
  correct and stays.

**Busnes.app-site @ e0a439a.** All Ky, with no "Zentri" anywhere. Page titles follow
"KyX — Busnes.app" (`kypost.html:6`). It holds the icon masters ky-ui's
`scripts/appmarks.mjs` reads. The only store links are KyAuth's (`kyidentity.html:80`). Its
privacy page names a d/b/a operator rather than busnes.app LLC (`privacy.html:66`, Q10).

**Self-host docs.** KyQuickStart @ b36f508 (`README.md`, `docs/guided-setup.md`) and
ky-kubernetes @ 0645757 (`README.md`, `docs/*.md`) say Ky throughout. They stay Ky.

**Not in the table.** KyRecovery, KyDNS, KyYard, KyPulse, KyDash and KyQuickStart are
operator/admin tools. ky-server-base is a scaffold branded "Busnes.app Base"
(`web/index.html:9`, `web/public/manifest.json:2-3`), and its `KY_APP_NAME` is likewise the
capsule identity (`internal/config/config.go:130-139`). See Q7.

## 3. Icons

The owner or a designer supplies the art. This spec only fixes the set and where it lives.

**Source.** One master per product (SVG, plus a 1024×1024 PNG for raster-only pipelines), a
monochrome glyph (Android 13 themed icons, iOS tinted) and the suite mark. They live in ky-ui
`brand/icons/<id>/`, next to the strings table, so a white-label swaps one directory.
`scripts/appmarks.mjs` reads from there instead of `Busnes.app-site`, and each repo's existing
renderer (`kydrive-desktop/scripts/icons.sh`, `KyAuth-android/tools/play_icon.py`) points at
the synced copy.

| Platform | Needed set (replace art in place; file and set names stay) |
|---|---|
| Android (KyAuth, KyPost, KyDrive) | Adaptive icon: foreground layer 108dp (432px at xxxhdpi) with a 66dp safe zone, background colour or layer, monochrome layer. Legacy `ic_launcher`/`ic_launcher_round` at mdpi–xxxhdpi (48–192px). Play hi-res icon 512×512 and feature graphic 1024×500. |
| iOS (KyAuth, KyPost) | `AppIcon.appiconset`: 1024×1024 light, dark and tinted (KyPost already has all three; KyAuth has light only). In-app brand image (`BrandIcon.imageset`, 384px). |
| macOS (KyPost, KyDrive) | `AppIcon` 16, 32, 64, 128, 256, 512 and 1024 (`@1x`/`@2x`). The menu-bar extra template glyph for KyDrive. |
| Linux (KyAuth, KyPost, KyDrive) | hicolor 16, 22, 24, 32, 48, 64, 128, 256 and `scalable/*.svg`, named by the app ID (`com.kysecurity.mail.png`, which stays). Click package 256px. |
| Windows (KyDrive) | `.ico` (16–256), MSIX tiles `logo44/50/150` and the `targetsize-*` and `altform-unplated` variants. |
| Web (each SPA) | `favicon.ico` (16/32/48/64), `favicon.png` 32, `favicon.svg`, `apple-touch-icon.png` 180, `app-icon-192/512.png` (maskable), `app-icon.png` 256 (also the shell's brand row image). The ky-ui `appmarks.js` 64px rail marks are regenerated. |
| WebExtension (KyVerify, the KyVault extension) | 16, 32, 48 and 128 PNG. Toolbar states as the extension needs. |
| Stores | Screenshots re-captured after the rename (KyAuth `tools/play_screenshots.py`, KyAuth-iOS `Distribution/Screenshots/*`, KyPost-for-Android fastlane). |

Until the art arrives, the apps keep today's marks. Names and art can ship separately on the
web, but not in the stores (Q1).

## 4. Store listings

| Listing | ID (unchanged) | What changes |
|---|---|---|
| KyAuth, Google Play and F-Droid | `org.kysecurity.authenticator` | `title.txt` "Zentri Auth"; short and full description reworded (KyIdentity becomes Zentri Account, and KySecurity is dropped for "Ky Technologies" where the technology is meant); feature graphic text (`tools/feature_graphic.py:50`); icon; screenshots; new changelog entry; reconcile `docs/play-store/listing.md` (§2.5). |
| KyAuth, App Store | `id6822463935`, bundle `org.kysecurity.authenticator` | `name.txt` "Zentri Auth"; `subtitle.txt` "Authenticator for Zentri Account" (32 characters, two over the 30-character limit, so shorten it, e.g. "Sign-in approvals and codes"); description; promo text; review notes; screenshots and icon. |
| KyPost, Google Play (if published) and F-Droid | `org.kysecurity.mail` (`.fdroid`) | fastlane title, short and full description, feature graphic and screenshots; fdroiddata `AutoName: Zentri Mail` once the build ships the new `app_name` (F-Droid reads it from the APK). |
| KyPost, App Store (iOS) | bundle `org.kysecurity.mail` | Name, subtitle and description in App Store Connect (not in the repo), plus screenshots. macOS is Developer ID and has no store listing, only the Info.plist names. |
| KyAuth, KyPost and KyDrive, Flatpak repos | `app.busnes.kyauth`, `com.kysecurity.mail`, `com.kysecurity.drive` | AppStream `<name>`/summary/description and the repo landing pages. |
| KyDrive, Android and Windows | `org.kysecurity.drive` | No store metadata in the repos today. Only the in-app names change. |

**Review risk** (from the published store policies; confirm in each console before submitting):

- **Apple: name and metadata.**
  - App names must be unique on the store and at most 30 characters. Check that "Zentri Auth"
    and "Zentri Mail" are free before submitting.
  - The App Store name can change only with a new version submission, and that submission is
    reviewed.
  - Metadata must match what the app shows (Guidelines 2.3, Accurate Metadata). So the name
    shown on the device, the icon and the screenshots change in the same build.
- **Apple: rights to the name.** Guideline 5.2 (Intellectual Property) means the owner should
  hold or have cleared the Zentri name.
- **Apple: review notes.** A name and seller change is not an ownership transfer, but
  reviewers may ask why it happened. Say so in the review notes.
- **Google Play.**
  - The title is at most 30 characters, the short description 80 and the full description
    4000.
  - Title and icon changes go through review.
  - Impersonation and misleading-metadata policies apply when a listing suddenly names a
    different brand. The developer name and package name do not change, which lowers that risk.
  - Update the privacy policy URL (`full_description.txt:32` → busnes.app) if the policy moves
    to zentri.me.
- **F-Droid.** The metadata update is a merge request to fdroiddata. `AutoName` follows the
  APK label.
- **Bundle the changes.** Each store app ships the rename, the new icon and the new
  screenshots in one submission, not three, so each listing goes through one review.

## 5. Email and notification senders

**Today:**
- **KyPost.** No system sender. Admin notices go From the admin's IMAP user
  (`backend/internal/api/ollama_version.go:219`), and send-as mail goes From the alias.
- **KyIdentity.** The From is whatever the admin configures (`internal/mail/mail.go:187`). The
  placeholder suggests `KySignOn <id@example.com>`.
- **KyVault-backend.** It defaults to "Vaultwarden" (`src/config.rs:945`).

So **senders are configuration, not code.** The plan:

| | Hosted install (zentrimail.com) | Self-hosted |
|---|---|---|
| KyIdentity system mail (activation, reset, invites, alerts) | Hosted config sets `From: Zentri Account <account@zentrimail.com>` (exact local part: Q6). | Whatever the admin sets. The form placeholder becomes `Accounts <id@example.com>`, product-neutral, because the server is Ky core. |
| KyIdentity subjects | Subjects come from the brand config: "Zentri Account alert: …" in place of `KySignOn alert:` (`internal/store/alerts.go:723-727`), and the same for `access_request_handlers.go:176` and `onboarding_handlers.go:381`. | Same strings, because the brand ships in the same build; there is no runtime switch (Q2). |
| KyPost encrypted outer subject | `strings.encryptedMailSubject` (wording: Q6). | Same. |
| KyPost send-as verification and self-probe bodies | Use `brand.products.kypost.name`. | Same. |
| KyVault-backend | Hosted env `SMTP_FROM_NAME=Zentri Vault`. Templates rebranded in code (§2.9). | `SMTP_FROM_NAME` remains the admin's knob. |
| Push and desktop notifications | Titles from the brand name (`poller.go:2131`, `IncomingPush.kt:31`, `PushNotificationDispatcher.swift:155`, `NotificationDispatcher.cpp:69`, `sw.js`). | Same. |

The operator line never appears in server-sent mail. A self-hosted server is not operated by
busnes.app LLC (Q2).

## 6. Rollout plan

One PR per repo: small and mechanical, each consuming the shared config. Push a few repos at a
time, so only about three repos have a brand PR open at once. Store apps go first, because they
have the longest review loop. Within a store app, the PR can merge before the art arrives, and
the store submission waits for the art.

0. **ky-ui** (prerequisite, one PR):
   - `src/brand.json`, `scripts/brand.mjs` and the generated per-platform files.
   - `check-brand.mjs`, `vite-brand.mjs` and `brand-consumers.json`.
   - Sync and freshness coverage for both consumer maps.
   - The shell contract changes (About operator line, sign-in `.ky-auth-legal`) and a
     CHANGELOG entry.
1. **Batch 1, store listings:** KyAuth-android (Play/F-Droid), KyAuth-iOS (App Store) and
   KyPost-for-Android (Play/F-Droid, plus the fdroiddata `AutoName` MR after release).
2. **Batch 2, store and desktop:** KyPost-for-Mac (iOS listing), KyAuth-Linux and
   KyPost-for-Linux. The encrypted-subject change lands in all four KyPost repos in batches 1–3
   and ships in the same release train, so a mailbox doesn't show two subjects for long.
3. **Batch 3, servers with system mail:** KyIdentity-server (strings, subjects, TOTP and
   WebAuthn labels, the launcher-default migration) and KyPost-Server (web UI, mail strings,
   encrypted subject).
4. **Batch 4, web apps:** KyCalendar, KyNotes-server and kydrive-server.
5. **Batch 5:** KyMessages-Native, KyVault-web and KyVault-backend (including the Vaultwarden
   → Zentri templates).
6. **Batch 6, remaining clients:** KyDrive-for-Android and kydrive-desktop (Linux, macOS,
   Windows).
7. **At creation:** kynotes-desktop, kymessages-desktop, kyverify and the KyVault extension
   adopt §1.2 in their first code commits.
8. **Sites:** zentri-site aligns its product names with the table, or the table changes (Q3,
   Q4), and adds the operator line to the four footers that lack it. Busnes.app-site and the
   self-host docs stay Ky. The site's product pages can add a "Zentri app" note where they
   link a client.

Each app PR:
- adds the synced brand files and wires display names to them (§1.2);
- adds `check-brand` to CI with a reasoned `brand-allow.txt`;
- updates snapshot and golden expectations for the changed copy;
- adds a test that pins every "stays Ky" data identifier the repo has.

**Careful in every server PR:** separate the display name from the capsule identity before
renaming anything. In KyPost (`backup.go:33`), KyDrive (`config.go:171`), KyNotes
(`config.go:89`), KyMessages (`config.go:278`), KyIdentity (`config.go:50`) and
ky-server-base, the "app name" constant or `KY_APP_NAME` is the KyRecovery service identity.
Changing it breaks restore and pairing. KyCalendar already keeps the two apart
(`payload.go:35`). Add a test that asserts the capsule service name is unchanged.

## 7. Open questions for the owner

1. **Icons and art.** Who supplies them, and when?
   - (a) Ship the names now with today's marks, and the art later.
   - (b) Hold everything until the art is ready.
   - (c) Names now on the web and desktop, while store apps wait for the art.

   **Recommendation: (c).** A store rename without matching art means a second review and a
   mismatch between listing and app. Ask the designer for the §3 set, monochrome glyphs
   included.
2. **Can self-hosted builds override the brand, and what does a self-hosted install say?**
   - (a) No override: Zentri everywhere, and the operator line everywhere.
   - (b) Build-time override only: replace `brand.json` and rebuild, for an Enterprise
     white-label later. Self-hosted servers show "Built on Ky Technologies."
     (`strings.technologyLine`) instead of the operator line.
   - (c) A runtime override from server settings.

   **Recommendation: (b).** "Operated by busnes.app LLC" is false for an install
   busnes.app LLC does not run. Native apps and extensions, which busnes.app publishes, keep
   the full line in About. Server-rendered About and sign-in pages show it only when the
   server says it is operated by busnes.app LLC. That is one boolean setting, off by default,
   that the hosted and Enterprise installs set; its env var keeps a `KY_` name. Neither
   tenancy mode nor any existing flag on the default branches can stand in for it, because
   Enterprise dedicated installs are single-tenant. Per-org name and logo branding
   (KyIdentity, KyMessages) stays as it is.
   A runtime product-name override is unnecessary until Enterprise asks for it.
3. **KyMessages: "Zentri Chat" or "Zentri Messages"?** The table says Chat. zentri-site says
   "Messages" (`index.html:142`, `pricing.html:190`). The code already says "Chat" in places
   (`internal/api/server.go:551`).

   **Recommendation: Chat, and update the site.** "Messages" is the name of the SMS app on
   iOS and Android, so a home-screen label "Messages" would collide.
4. **KyVault: "Zentri Vault" or "Zentri Passwords"?** The site says "Passwords"
   (`index.html:143`, `pricing.html:220`). The kyverify README says "Zentri Passwords"
   (`README.md:11`). The KyVerify fold-in renamed it the "KyVault extension".

   **Recommendation: Zentri Vault and "Zentri Vault extension" per the table, and the site
   follows.** "Passwords" stays the plain feature word on the site's app picker.
5. **KyVerify: Zentri Verify, or Ky-branded KyVerify?** The KyVerify fold-in (29 Nov) says the
   product is **KyVerify**, Ky-branded like KyAuth, because it verifies any Ky install. This
   brief maps KyVerify to Zentri Verify and KyAuth to Zentri Auth. The two instructions
   conflict.
   - (a) Zentri Verify and Zentri Auth (this brief).
   - (b) Both stay Ky, as security tools for any Ky install.
   - (c) Zentri Auth, but KyVerify stays Ky.

   **Recommendation: (a).** They are user-facing apps, and self-hosters use the Zentri apps
   too. If (a) is chosen, the kyverify spec (PR #1) needs a follow-up rename.
6. **Wording in emails.**
   - The encrypted outer subject. Options:
     - "[Encrypted] Email sent by Zentri Mail"
     - "[Encrypted] Message from Zentri Mail"
     - a neutral "[Encrypted message]"

     The subject is visible to every relay and recipient.
   - The hosted From name and address: `Zentri Account <account@zentrimail.com>` or
     `Zentri <no-reply@zentrimail.com>`.
   - The alert subjects: "Zentri Account alert: …".

   **Recommendation:** "[Encrypted] Email sent by Zentri Mail" (same meaning, new name).
   `Zentri Account <account@zentrimail.com>` with a monitored mailbox rather than no-reply.
   KySignOn disappears from all copy.
7. **Products not in the table:** KyRecovery, KyDNS, KyYard, KyPulse, KyDash and KyQuickStart,
   plus "Contacts" and "Tasks", which the site lists.

   **Recommendation:** the operator tools stay Ky (they are core and self-host tooling).
   Contacts and Tasks are features inside Zentri Mail and Zentri Calendar, not apps.
8. **The site and the strings table.** zentri-site has no shared source with ky-ui. Should it
   read `brand.json` (for example, copied at build), or is a by-hand check per site change
   enough?

   **Recommendation: by hand for now.** The site is static HTML. Add a zentri-site test that
   greps its footer for `operatorLine`, as its `tests/test_site.py` already does for the
   contact address.
9. **The "Ky" theme name.** ky-ui and the KyAuth apps ship a theme pair named "Ky"
   (`ThemeManager.kt:91-93`, `UI/Theme.swift:11,24`). Keep it as the technology's name, or
   rename it?

   **Recommendation: keep it.** It names the palette, and the saved theme IDs stay as they are
   in any case.
10. **Operator and publisher names that disagree with "busnes.app LLC":**
    - "Developed by Busnes.app" (ky-ui README About).
    - "Busnes Games" (KyPost-for-Linux `metainfo.xml:17`).
    - "KySecurity" (kydrive-desktop `Package.appxmanifest:18`).
    - A d/b/a in Busnes.app-site `privacy.html:66`.

    **Recommendation:** use "busnes.app LLC" wherever a legal name is shown, in the same
    per-repo PRs. Leave the store developer-account names to the owner (this spec could not
    see them).
11. **The visible `~/KyDrive` sync folder.** Keep it, migrate it, or use `~/Zentri Drive` for
    new installs only.

    **Recommendation: keep it.** Moving users' files is risky, and the folder is a path, not
    a brand surface.
12. **Authenticator labels.** TOTP issuers (KyIdentity, KyPost, KyVault) and WebAuthn RP
    names change for new enrolments only. Existing entries keep "KyIdentity". Accept that,
    or keep the old issuer so entries stay consistent?

    **Recommendation: change it for new enrolments.** Mention it in the release notes.
13. **The trademark.** Clear "Zentri" and the "Zentri <Product>" names before the store
    submissions (Apple 5.2, Google's impersonation policy).

    **Recommendation:** the owner confirms before batch 1 is submitted. Merging code does not
    need to wait.

## 8. What this spec does not do

It changes no app repo, ships no art, and edits no store listing. Every change above lands in
the per-repo PRs in §6, after the owner approves this document.
