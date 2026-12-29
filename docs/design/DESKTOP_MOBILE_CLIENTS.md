# Desktop and Mobile Clients

## Flutter protocol-two successor — October 28, 2026

The [Flutter migration proposal](VOD_FLUTTER_CLIENT_MIGRATION.md) records seven confirmed Android-first decisions and a concrete [relay](../security/FLUTTER_HLS_RELAY.md)/[qualification](../ci/ANDROID_PLAYBACK_QUALIFICATION.md) contract awaiting final review. Preserve existing native ambient/offline lifetimes and the initial legacy branch; normal production caps remain off. Read-only inspection found no attached device/emulator and an incomplete iOS target; prior metadata/skip checks do not establish current native playback. Actual Android qualification needs an operator-controlled WHPX handoff after code/APK preparation because that host feature is disabled. This section introduces no application build/runtime claim.

## Overview

This document is the authoritative Phase 16a design for Duskcue's desktop and mobile client foundations. It captures the June 30, 2026 research pass required before implementation and defines the decisions that downstream Phase 16a tasks must follow.

Phase 16a builds two online clients:

- **Desktop:** a Tauri 2 native wrapper around the existing SvelteKit web client, with a thin Rust shell for secure storage, native notifications, tray/menu behavior, file dialogs, deep links, and packaging.
- **Mobile:** a Flutter Android/iOS app with native server selection, auth, browsing, playback, foreground SSE, mobile push registration, and quality telemetry.

Offline downloads are explicitly out of scope for Phase 16a and remain Phase 16c.

## Research Summary

Research used official vendor/project documentation current as of June 30, 2026.

| Area | Finding | Duskcue decision |
|---|---|---|
| Tauri 2 security | Tauri v2 capabilities and plugin permissions are the boundary for frontend access to native APIs. Deep links must be configured statically on desktop/mobile, and desktop second-instance handling should use the single-instance integration. | Keep desktop as a minimal capability app. Add only the plugins required by a completed task: deep-link, dialog, notification, opener, OS/window state, single-instance, updater, and Stronghold or OS-backed storage for secrets. |
| Tauri updater/signing | Tauri's updater is plugin-based and distribution signing/notarization remains platform-specific. | Do not wire auto-update in the MVP unless the release channel and signing material exist. Phase 16a creates signing/notarization placeholders and a deferred updater decision. |
| Flutter structure | Flutter expects generated platform folders and standard Android/iOS deployment flows. Plugins are the normal route for native APIs, and platform channels are the escape hatch. | Replace the stub with a generated Flutter project under `clients/mobile/`; keep app code in `lib/`, platform manifests in `android/` and `ios/`, and integration tests under `integration_test/`. |
| Passkeys | Android passkeys are exposed through Credential Manager; iOS uses AuthenticationServices public-key credential APIs. | Mobile passkeys must use native platform APIs through a maintained Flutter plugin or a small platform-channel adapter. Do not depend on a WebView passkey flow for the mobile MVP. |
| Push | FCM HTTP v1 is the supported server send path with OAuth 2.0 service-account credentials; FCM token lifecycle guidance requires clients to refresh and servers to invalidate stale/rejected tokens. APNs token auth uses `.p8` key material and provider JWTs. UnifiedPush is Android/Linux only and depends on a distributor. | Implement provider clients in the server: FCM HTTP v1, APNs token auth, and UnifiedPush-as-endpoint delivery. Keep webhook as default; mobile-native push remains opt-in. Invalidate provider-rejected tokens without logging full tokens. |
| Playback | Android Media3 ExoPlayer has first-class HLS, track selection, analytics, media sessions, and background playback support. Apple HLS is native and AVFoundation/AVPlayer is the platform playback authority. Flutter `video_player` is useful for basic playback but may not expose all Duskcue controls and telemetry. | Use Flutter for UI/navigation, but treat Android Media3 and iOS AVPlayer/AVFoundation as the playback authorities. Select a plugin or build a thin native adapter only if it exposes HLS, audio/subtitle tracks, seek/resume, media-session controls, and QoE events. |
| Background execution | Android media playback must use foreground-service/media-session patterns; iOS background execution is constrained and media background behavior must use platform playback capabilities. | Maintain SSE only while foregrounded. Background delivery uses push. Playback lifecycle must stop/heartbeat cleanly on app background unless platform media playback is active. |
| Deep links | Android App Links and iOS Universal Links require HTTPS-hosted association files; custom schemes are easier but unverified. Tauri supports desktop custom schemes and mobile app/universal links. | Phase 16a uses `duskcue://` for desktop and mobile MVP. Verified `https://<server>/open/*` links are optional until the server can publish association files per deployment. Every link resolves through the server and revalidates auth/access before playback. |
| Local network and TLS | Android cleartext/private CA behavior is governed by network security config. iOS local-network access needs a usage description when local network discovery/access triggers the platform privacy gate. | Clients support manual `http://` LAN URLs in local mode, but exposed mode must use HTTPS. Document private CA/self-signed limitations and require explicit platform config for cleartext/private CA testing. |
| Store/privacy packaging | Google Play requires Data safety declarations; Apple requires App Privacy details. Flutter has separate Android and iOS release workflows. | Phase 16a adds manifest/privacy placeholders for local network, notifications, media playback, diagnostics, and server URL storage. Store release remains a smoke-tested placeholder unless signing material exists. |

## Pros, Cons, and Recommendation

### Desktop Strategy

**Option A: Tauri wrapper reusing SvelteKit**

Pros:

- Reuses the implemented web UI, Paraglide catalog, API client, auth screens, SSE store, and player workflow.
- Keeps native code focused on features browsers cannot do well: secure storage, tray/menu, OS notifications, file dialogs, protocol handling, and packaging.
- Matches the existing `clients/desktop` direction and `PROJECT_STRUCTURE.md`.

Cons:

- WebView behavior varies by OS.
- Static/SvelteKit build issues must be resolved carefully because the web app was originally built for adapter-node.
- Native passkeys and secure token storage need deliberate bridging if the web UI keeps browser assumptions.

**Option B: Separate native desktop UI**

Pros:

- Maximum native control and avoids WebView quirks.
- Could share more Rust types directly.

Cons:

- Duplicates nearly all existing web UI and i18n work.
- Larger maintenance surface before Duskcue has validated non-web usage.

**Recommendation:** Use Option A. The desktop app is a native shell around the web client, with a strict Tauri capability file and a small Rust command surface. Native UI is limited to tray/menu/notifications/dialogs.

### Mobile Strategy

**Option A: Full Flutter app with native platform adapters**

Pros:

- One UI codebase for Android and iOS while still allowing native passkey, push, and playback integrations.
- Works with app-store packaging, native push permissions, local-network prompts, and media-session controls.
- Keeps TV/platform client work independent of mobile toolkit choices.

Cons:

- Requires careful plugin selection and platform-channel escape hatches.
- More initial scaffolding than a WebView wrapper.

**Option B: Mobile WebView wrapper**

Pros:

- Fastest way to reuse the web app.
- Less initial UI work.

Cons:

- Poor fit for native passkeys, push tokens, background behavior, media sessions, and store-quality playback.
- Harder to deliver offline downloads in Phase 16c.

**Recommendation:** Use Option A. Generate a real Flutter Android/iOS project and reserve native platform channels for passkeys, playback, push, and secure storage when plugins do not expose required features.

## Phase 16a Implementation Decisions

1. **Server origin:** Desktop and mobile clients use the public `http(s)://<server>:48027` origin. They never target Docker's internal `48028` API listener.
2. **Token storage:** Bearer/session tokens, push tokens, signed URLs, and package/download secrets must not be stored in plaintext app preferences. Desktop uses Tauri Stronghold or OS-backed secure storage; mobile uses Android Keystore and iOS Keychain through a vetted Flutter plugin or platform channel.
3. **Client auth:** Desktop may reuse the web auth UI, but native token persistence must be outside browser localStorage. Mobile implements passkey, device-linking, re-auth code, invite/password fallback, logout, logout-all, and session deletion using native credential APIs where applicable.
4. **Passkey binding:** Android passkey work targets Credential Manager. iOS passkey work targets AuthenticationServices. The server's WebAuthn ceremonies remain the source of truth.
5. **Playback:** Use HLS for remux/transcode paths and direct file URLs only when the server decision engine returns Direct Play. Android playback must be Media3/ExoPlayer-backed; iOS playback must be AVPlayer/AVFoundation-backed. A Flutter package is acceptable only if it exposes required track, lifecycle, and telemetry controls.
6. **Foreground real time:** SSE is foreground-only on mobile. On resume, mobile clients reconnect with replay where possible and refresh notification/playback state through REST if replay is unavailable.
7. **Push:** FCM, APNs, and UnifiedPush provider clients are implemented as server-side Phase 16a work. Client registration calls `POST /api/v1/user/push-devices` on login and app launch, with heartbeat refresh and re-registration after invalidation.
8. **Deep links:** `duskcue://` is the MVP protocol for desktop/mobile. Verified HTTPS links need `.well-known/assetlinks.json` and `apple-app-site-association`, so they are optional until server/operator support exists.
9. **Local network:** Manual server URL entry is required. Discovery/QR/link handoff is optional. Local HTTP is allowed only for local/VPN deployments; exposed mode requires HTTPS.
10. **Store readiness:** Phase 16a adds package IDs, permissions, signing placeholders, app icons placeholder, privacy declarations, and CI smoke builds. Actual public-store publication is not required for Phase 16a completion.

## Required Phase 16a Outputs

Task 1 must produce:

- A buildable `clients/desktop` Tauri 2 shell with valid `tauri.conf.json`, default capabilities, Rust entrypoint, icons placeholder, scripts, and a static/shared web build path.
- A generated `clients/mobile` Flutter project with Android/iOS folders, package IDs, lints, tests, icons placeholder, routing/state/http/storage/playback/push dependency baseline, and CI-friendly commands.

Task 2 must produce:

- A documented route/DTO inventory for desktop/mobile.
- A chosen contract source of truth for Flutter DTOs and client error mapping.
- Typed client handling for RFC 9457 Problem Details.

Tasks 3-12 must follow the decisions above and update this document with implementation notes as each task completes.

## Implementation Notes

### Task 1 — Client Scaffolds

Desktop scaffold:

- `clients/desktop/package.json` now provides `dev`, `build`, `tauri`, `tauri:dev`, and `tauri:build` scripts. The desktop dev/build commands delegate to `clients/web` so the shared SvelteKit app remains the source UI.
- `clients/desktop/src-tauri/tauri.conf.json` uses the Tauri 2 schema, a labeled `main` window, stable default dimensions, and `frontendDist = "../../web/build/client"`.
- `clients/desktop/src-tauri/build.rs` runs `tauri_build::build()`, and `src/lib.rs` exposes the Tauri builder plus an `app_info` command.
- `clients/desktop/src-tauri/capabilities/default.json` grants only `core:default` to the `main` window for the initial scaffold.
- `clients/desktop/src-tauri/icons/icon.ico` is a minimal placeholder required by Tauri's Windows resource generation. Final branded icons remain part of the packaging/release smoke-test task.

Mobile scaffold:

- `clients/mobile/pubspec.yaml` now has dependency baselines for GoRouter, Riverpod, Dio, secure storage, video playback, connectivity, local notifications, FCM, serialization, lints, codegen, and tests.
- `clients/mobile/lib/` now contains a minimal app shell, router, session state, server profile model, and baseline services for API, secure storage, connectivity, playback, and push token registration.
- `clients/mobile/android/` now contains package `com.duskcue.mobile`, Android manifest permissions, `duskcue://` scheme handling, a local-network development cleartext placeholder, Kotlin `MainActivity`, styles, and placeholder icon/launch resources.
- `clients/mobile/ios/` now contains initial Runner metadata, `duskcue://` scheme handling, local-network usage text, Swift app delegate, launch screen, and app-icon placeholder metadata.
- `clients/mobile/README.md` documents the first-run Flutter commands.

Verification:

- `cargo check -p duskcue-desktop`
- `cargo fmt --package duskcue-desktop --check`
- `npm run build` from `clients/desktop`
- XML/plist parse checks for Android and iOS platform files
- `git diff --check`

Flutter and Dart are not installed in the current Windows environment, so `flutter pub get`, `flutter analyze`, `flutter test`, `flutter build apk --debug`, and `flutter build ios --simulator` are documented first-run checks for a Flutter SDK environment.

### Task 2 — Client Contracts and Drift Control

Contract source of truth:

- `docs/api/client-contracts.v1.json` is the Phase 16a curated contract manifest.
- [CLIENT_CONTRACTS.md](../api/CLIENT_CONTRACTS.md) documents the decision, route scope, RFC 9457 error mapping, bearer-token semantics, and future OpenAPI/JSON Schema migration path.
- `scripts/verify-client-contracts.mjs` validates that every manifest route exists in `server/src` and that every declared web helper exists under `clients/web/src/lib/api`.

Implementation:

- The manifest covers 71 desktop/mobile online-client routes across the required Phase 16a domains.
- Flutter DTO generation from OpenAPI/JSON Schema is deferred to Phase 16d. Phase 16a uses handwritten Dart models backed by the manifest and later route-specific tests.
- `clients/mobile/lib/api/problem_detail.dart` defines `ProblemDetail` and `FieldError`.
- `clients/mobile/lib/api/client_error.dart` maps Problem Details into `network`, `authExpired`, `permissionDenied`, `rateLimited`, `notFound`, `conflict`, `validation`, `serverUnavailable`, `transcodeUnavailable`, `playbackPolicy`, and `unknown`.
- `DuskcueApiClient` now converts Dio failures into typed `ClientError` instances and preserves `Retry-After` when present.

Verification:

- `node scripts/verify-client-contracts.mjs` reports `Verified 71 client contract routes.`
- `node --check scripts/verify-client-contracts.mjs`
- `git diff --check`

### Task 3 — Server Selection and Connection Onboarding

Implementation:

- `ServerProfile` now carries a canonical origin, network mode, display name, and last-connected timestamp.
- Mobile canonicalizes manual input to `http(s)://<server>:48027`, defaults missing schemes by network mode, rejects `48028`, and rejects non-48027 ports.
- Mobile exposes Local, Remote VPN, and Exposed modes. Local/VPN allow HTTP; Exposed requires HTTPS.
- The onboarding screen tests `/health/ready` before continuing, reports URL/network/certificate/readiness failures, saves successful server profiles, remembers the last-used server, and lists saved servers.
- Saved mobile server profiles live in `flutter_secure_storage` alongside later token storage. Server origins are not secrets, but this keeps storage behavior consistent and avoids plaintext app-preference drift before auth lands.
- Android cleartext is enabled for the mobile app so Local/VPN HTTP server URLs work; app-level validation prevents Exposed mode from using HTTP.
- iOS declares `NSLocalNetworkUsageDescription` and `NSAllowsArbitraryLoadsInLocalNetworking` so local-network HTTP can work without broadly allowing arbitrary internet HTTP.
- `clients/web/src/lib/api/core.js` now supports an optional explicit server origin. Browser-served web keeps same-origin behavior by default; Tauri can set a selected origin for static desktop builds.
- `clients/desktop/src-tauri` now exposes commands to normalize server origins, read/save saved-server state in the app data directory, and test `/health/ready` with a 10-second timeout.

Network-mode behavior:

| Mode | URL behavior | Certificate posture |
|---|---|---|
| Local | `http://host-or-ip:48027` or `https://host-or-ip:48027` | HTTP allowed on LAN; HTTPS must chain to OS trust |
| Remote VPN | `http://vpn-host-or-ip:48027` or `https://vpn-host-or-ip:48027` | HTTP allowed when the VPN provides transport security |
| Exposed | `https://public-host:48027` only | OS-trusted public or installed private CA required |

Deferred:

- QR-code and setup-link handoff remains optional. It should be added after the web admin UI can create a short-lived `duskcue://server?...` or HTTPS setup link that contains only the server origin and no bearer/session token.
- Automated mobile platform validation is still a first-run check for a Flutter SDK environment.

Verification:

- `cargo check -p duskcue-desktop`
- `cargo fmt --package duskcue-desktop --check`
- `npm run build` from `clients/desktop`
- `node --check clients/web/src/lib/api/core.js`
- XML/plist parse checks for Android and iOS platform files
- `git diff --check`

Flutter and Dart are not installed in the current Windows environment, so `flutter analyze`, `flutter test`, and device-level Android/iOS local-network prompts were not run here.

### Task 4 — Secure Auth and Session Lifecycle

Implementation:

- Desktop added OS-backed bearer-token storage commands in `clients/desktop/src-tauri` using the Rust `keyring` crate. Tokens are keyed by normalized server origin and never written to saved-server JSON.
- Mobile added `AuthService`, typed auth/session DTOs, stable device identity generation, native passkey method-channel adapter, `/auth` routing, and secure local session restore.
- Mobile stores `session_token`, cached user summary, saved server metadata, and stable `device_identifier` through `flutter_secure_storage`.
- Mobile login supports password, invite code, re-auth code, device-linking code creation/polling, and passkey login through the `com.duskcue.mobile/passkeys` channel.
- Mobile passkey registration is exposed in `AuthService.registerPasskey()` for the settings/account flows that grow in Task 11.
- Settings now lists active sessions, supports per-session deletion, and supports logout/logout-all.
- `DuskcueApiClient` can update/clear bearer headers after the selected server is configured.
- The server auth DTOs now accept `device_id` across direct login, re-auth, passkey finish, and device-linking; `device_linking_codes` has a migration for pending-code device identifiers.

Session handling:

- Server selection configures the API client and tests `/health/ready`.
- If a secure-stored token exists, mobile restores it by calling `GET /api/v1/user/sessions`.
- Restore success marks the session authenticated; restore failure clears local token/user state and routes to `/auth`.
- Any observed `authExpired` error in settings clears local credentials and returns to `/auth`.
- Phase 16a Task 8 foreground SSE will route `session_kicked` through the same clear-local-session path.

Deferred/platform-gated:

- Android Credential Manager and iOS AuthenticationServices native method-channel bodies need Flutter/Android/iOS SDK verification and will be completed in a platform SDK environment. The Dart/server contract is in place.
- Auth-screen strings are intentionally minimal until Task 6 establishes the mobile localization workflow.

Verification:

- `cargo check -p duskcue`
- `cargo check -p duskcue-desktop`
- `cargo fmt --check`
- `node scripts/verify-client-contracts.mjs`
- `npm run build` from `clients/desktop`
- `node --check clients/web/src/lib/api/core.js`
- `git diff --check`

Flutter and Dart are not installed in the current Windows environment, so `flutter analyze`, `flutter test`, and native passkey channel checks were not run here.

### Task 5 — Desktop Wrapper Features

Implementation:

- `clients/desktop/scripts/build-web-static.mjs` runs the shared web build with `DUSKCUE_WEB_ADAPTER=static`.
- [SvelteKit 3 configuration](../../clients/web/vite.config.js) defaults to adapter-node for web and Docker. The desktop build selects adapter-static and writes `build/client/index.html` as its fallback. Both targets share the client directory. Build the requested target immediately before consuming it and follow the [migration checks](../ci/SVELTEKIT_3_MIGRATION.md).
- `clients/desktop/src-tauri` now enables Tauri's tray API and the dialog, notification, deep-link, and single-instance plugins.
- `tauri.conf.json` registers `duskcue://` as the desktop deep-link scheme.
- The tray menu exposes Open Duskcue, Server Status, Notifications, Play / Pause, and Quit. Left-click opens/focuses the main window.
- Deep-link handling accepts only known app routes including dashboard, libraries, media details, playback, Live TV, settings, notifications and auth-link.
- [Desktop D-Bus security](../security/DESKTOP_DBUS_SECURITY.md) covers single-instance delivery, notification receipt and credential-store failures. Linux and Windows use the secondary command line once for navigation. Other platforms retain native URL events. Keyring failures return a fixed message and stay distinct from an absent credential.
- `clients/web/src/lib/desktop/tauri.js` is the desktop-only web bridge for native navigation events, playback-toggle events, native notification mirroring, and folder picking.
- `Player.svelte` listens for the desktop playback-toggle event and toggles the active video element when playback is mounted.
- The library settings form shows a Tauri-only Browse action for root path entry. The selected folder still populates the normal server-side `root_path` field, so Docker/NAS deployments continue to depend on paths visible to the server.
- Foreground SSE `notification` events are mirrored into OS native notifications. These events are already scoped to the authenticated user and server notification preferences before reaching the client.

Deep-link access posture:

- Native deep links only route the webview; they do not grant access.
- The web auth guard still redirects unauthenticated users to login.
- Media/playback/settings pages continue to load through existing server APIs, so BOLA/auth/access checks remain server-authoritative before content or settings data is shown.

Verification:

- `cargo check -p duskcue-desktop`
- `npm run build` from `clients/desktop` uses adapter-static and writes `clients/web/build/client`
- `node --check clients/web/src/lib/desktop/tauri.js`
- `node --check clients/desktop/scripts/build-web-static.mjs`

### Task 6 — Flutter Mobile Shell and Navigation

Implementation:

- `clients/mobile/lib/navigation/app_router.dart` now exposes a Riverpod-backed GoRouter with authenticated redirects and a `StatefulShellRoute.indexedStack` app shell.
- The authenticated mobile shell has Dashboard, Libraries, Search, Collections, Notifications, and Settings destinations through a Material `NavigationBar`.
- Detail routes now exist for library contents, media details, collection contents, and playback entry.
- `ContentService` wraps the Phase 16a client-contract routes used by the mobile browsing surface: libraries, library items, media items, search, collections, collection items, notifications, unread count, and notification read actions.
- `content_models.dart` uses tolerant DTO parsing for the curated-manifest era, accepting the common `items`/`results` payload shapes and nested `media_item` rows where collection/search responses include them.
- Dashboard, library, search, collection, and notification screens implement pull-to-refresh, empty states, error states, and cursor-style load-more pagination where the server returns a next cursor.
- Media detail and media list/card widgets load artwork through `cached_network_image` using authenticated `/api/v1/items/{id}/artwork/{type}` URLs and bearer headers from `DuskcueApiClient`.
- `AppStrings` plus Flutter's localization delegates centralize the new shell surface strings. This avoids spreading a large new English-only surface across widgets and gives mobile a direct migration path to generated ARB/Weblate-backed catalogs when non-web localization is expanded.
- `/play/{itemId}` is wired as the playback entry point consumed by the Task 7 mobile playback route.

Navigation and state decisions:

- Saved-server selection and auth stay outside the shell at `/server` and `/auth`.
- Authenticated tabs stay mounted through `StatefulShellRoute.indexedStack`, preserving search text, scroll positions, and loaded pages while moving between main destinations.
- Session redirects remain client-side convenience only; every browsing and detail route still loads through the authenticated server API, so library/media access remains server-authoritative.

Verification:

- `node scripts/verify-client-contracts.mjs`
- `flutter --version` attempted and failed because Flutter is not installed in the current Windows environment.
- `dart --version` attempted and failed because Dart is not installed in the current Windows environment.

Flutter/Dart are not installed in the current Windows environment, so `flutter pub get`, `flutter analyze`, `flutter test`, Android build, and iOS build remain first-run checks for an environment with the Flutter SDK.

### Task 7 — Mobile Playback MVP

Implementation:

- `PlaybackService` now wraps the server playback lifecycle endpoints: start, heartbeat, seek, stop, watch-data refresh, subtitles, segments, and media-file audio stream metadata.
- `/play/{itemId}` now starts real playback through `POST /api/v1/playback/start` and uses the server-returned `stream_url` instead of deriving stream behavior client-side.
- Relative stream URLs are resolved against the selected `http(s)://<server>:48027` origin, and `VideoPlayerController.networkUrl` receives bearer headers for authenticated HLS manifests, segments, and direct streams.
- Before starting, mobile refreshes media details and watch data, then seeks to the latest server resume position.
- Playback sends 15-second heartbeats with position, paused, and buffering state; seek uses the server seek endpoint; stop/exit and near-completion call server stop.
- App lifecycle changes pause foreground playback and send best-effort heartbeat updates so background/foreground transitions do not silently lose progress.
- Audio and subtitle selectors are populated from media file `additional_streams` and subtitle APIs. Changing a selection restarts playback at the current position with `audio_stream_index` or `subtitle_stream_index`.
- Active intro/credit/recap/other segment skip buttons appear while the current position is inside a server segment and seek to `skip_to_ms`.
- Playback errors surface an in-app retry state. Storyboard seek previews remain feasible future enhancement once the Flutter player surface is validated on device; Task 7 implements segment skip controls and server seek first.

Media-session posture:

- The current implementation uses Flutter's `video_player` plugin as the mobile playback bridge, which maps to native platform video playback backends but does not expose a complete cross-platform lock-screen/media-session control API in this codebase.
- In-app media controls, lifecycle pause/resume, and server heartbeat/stop reporting are implemented now.
- If release device testing requires richer Android Media3 or iOS AVPlayer lock-screen behavior, that belongs in a small native adapter or vetted plugin layer without changing the Duskcue playback API contract.

Verification:

- `node scripts/verify-client-contracts.mjs`
- `git diff --check` with CRLF-aware Git whitespace settings
- `flutter --version` attempted and failed because Flutter is not installed in the current Windows environment.
- `dart --version` attempted and failed because Dart is not installed in the current Windows environment.

Flutter/Dart are not installed in the current Windows environment, so `flutter pub get`, `flutter analyze`, `flutter test`, Android build, iOS build, and real HLS playback checks remain first-run verification for an environment with the Flutter SDK and target devices.

### Task 8 — Foreground Real-Time Updates

Implementation:

- `DuskcueApiClient.stream()` opens bearer-auth streaming HTTP responses for `text/event-stream`.
- `RealtimeService` parses SSE `event`, `id`, and multi-line `data` fields, exposes broadcast event/status streams, tracks `Last-Event-ID`, and reconnects with replay headers after transient disconnects.
- The mobile app shell connects SSE only when the session is authenticated and the Flutter lifecycle is foreground/resumed.
- Background, inactive, detached, and signed-out states disconnect the SSE stream instead of trying to keep mobile background networking alive.
- The subscribed event filter covers `notification`, `session_kicked`, `playback_updated`, `transcode_progress`, `storyboard_progress`, `scan_progress`, and `admin_task`.
- `session_kicked` clears the local secure session and routes back to auth.
- Foreground `notification` events update a Riverpod unread badge, show an in-app snackbar, and force a REST unread-count refresh.
- A 60-second REST unread-count fallback runs only while authenticated and disconnected from SSE, plus once when the shell enters the foreground.
- The Notifications screen refreshes the same shared unread badge after list/read operations.

Scope decisions:

- Task 8 keeps mobile SSE foreground-only, matching Android/iOS background execution limits documented in Task 0.
- Playback/transcode/storyboard/scan/admin events are parsed and recorded as the latest real-time event for downstream screens. They do not create new server contracts.
- Desktop remains on the existing web SSE store; Task 5 already bridges desktop foreground notification events to native desktop notifications.

Verification:

- `node scripts/verify-client-contracts.mjs`
- `cargo check -p duskcue`
- `git diff --check` with CRLF-aware Git whitespace settings
- `flutter --version` attempted and failed because Flutter is not installed in the current Windows environment.
- `dart --version` attempted and failed because Dart is not installed in the current Windows environment.

Flutter/Dart are not installed in the current Windows environment, so `flutter pub get`, `flutter analyze`, `flutter test`, Android build, iOS build, and live SSE reconnect testing remain first-run verification for an environment with the Flutter SDK and target devices.

### Task 9 — Mobile Push Delivery

Implementation:

- `PushRegistrationService` now starts from the authenticated mobile shell, registers the Firebase background handler, obtains FCM tokens, obtains APNs tokens on iOS via `firebase_messaging`, and supports an optional Android `duskcue/mobile_push` platform-channel endpoint for UnifiedPush distributors.
- Available tokens are registered through `POST /api/v1/user/push-devices` with device name, platform, and app version metadata. Returned device IDs are stored in secure storage for 24-hour heartbeat refresh through `PUT /api/v1/user/push-devices/{device_id}`.
- FCM token rotation re-registers immediately. Heartbeat failures fall back to full re-registration so provider invalidation or user/device changes recover on next foreground launch.
- Notification taps accept only safe relative internal routes from `link`/`action_url`; otherwise they fall back to known UUID metadata. The authenticated shell routes only after session state is present, leaving server route/API access checks to revalidate content.
- Server push dispatch is now active for FCM HTTP v1, APNs token-auth HTTP/2, and UnifiedPush endpoint delivery. Payloads carry localized title/body plus `notification_id`, type, link, and related UUID metadata only.
- Provider revoked-token responses deactivate the matching `user_push_devices` row without logging the token value.

Verification:

- `cargo check -p duskcue`
- `node scripts/verify-client-contracts.mjs`
- `git diff --check` with CRLF-aware Git whitespace settings
- `flutter --version` attempted and failed because Flutter is not installed in the current Windows environment.
- `dart --version` attempted and failed because Dart is not installed in the current Windows environment.

Flutter/Dart are not installed in the current Windows environment, so `flutter pub get`, `flutter analyze`, `flutter test`, Android build, iOS build, Firebase project initialization, APNs entitlement/device receipt, and UnifiedPush distributor receipt remain first-run verification for an environment with the Flutter SDK, platform SDKs, and provider credentials.

### Task 10 — Quality Management

Implementation:

- The server playback-start contract accepts optional `quality_mode` alongside the existing `max_streaming_bitrate` and `device_profile` fields. Manual quality maps bitrate choices to a resolution cap for the decision engine; Auto/Maximum preserve existing decision behavior.
- `QualityService` reports mobile device capabilities on authenticated app launch/login, including device identifier, platform, client version, codec/container/subtitle assumptions, bitrate, HDR, and bit-depth fields consumed by the playback decision engine.
- Mobile stores per-item quality selections in secure storage and sends Auto/Maximum/Manual choices into playback start. The playback route exposes a Quality picker and restarts playback when the mode changes.
- Active bandwidth probes download `/api/v1/probe/bandwidth`, measure elapsed time, and submit `/api/v1/probe/bandwidth/result`. Probes are playback-scoped and skip cellular connectivity by default.
- The mobile player submits coarse segment telemetry on the heartbeat cadence and QoE reports every 30 seconds with startup time, rebuffer ratio, stream-switch count, selected rung/decision, and selected manual bitrate when present.
- Desktop/web already had coarse QoE reporting through the shared web player. True per-HLS-segment byte/download timing is still a native-player-adapter follow-up because Flutter `video_player` does not expose HLS request hooks or access logs.

Verification:

- `cargo check -p duskcue`
- `node scripts/verify-client-contracts.mjs`
- `git diff --check` with CRLF-aware Git whitespace settings
- `flutter --version` attempted and failed because Flutter is not installed in the current Windows environment.
- `dart --version` attempted and failed because Dart is not installed in the current Windows environment.

Flutter/Dart are not installed in the current Windows environment, so `flutter pub get`, `flutter analyze`, `flutter test`, Android build, iOS build, real probe cadence validation, and device-player QoE validation remain first-run verification for an environment with the Flutter SDK and target devices.

### Task 11 — Settings and Account Management

Implementation:

- The Flutter settings route is now an account hub instead of a sessions-only page. It shows the signed-in profile summary, selected server origin, network mode, and a server-switch action that clears local auth before returning to server selection.
- The session list labels the current device by comparing the mobile stable device identifier with `device_id` returned by `GET /api/v1/user/sessions`; other sessions can be revoked individually, and the page still supports local sign-out and all-device sign-out.
- Passkey management uses the existing native passkey channel for registration and the server passkey list/delete endpoints for account maintenance. The server now preserves the passkey display name supplied by the client when registration finishes.
- Notification preference toggles edit the existing in-app, push, and webhook preference endpoints. Push device status lists provider, token preview, app/platform version, active/invalidated state, and allows revocation.
- Quality settings persist a device-level default Auto/Maximum/Manual mode through `QualityService`; playback continues to support per-item overrides.
- Mobile exposes a copyable web settings URL for admin workflows. Desktop already hosts the full web settings UI through Tauri, so no duplicated desktop settings implementation is needed.

Web-first admin boundary:

- Mobile and desktop account settings cover personal sessions, passkeys, notification preferences, push devices, quality default, and server selection.
- Full server/system configuration, provider credentials, library management, storage/cache operations, backup/restore, migration, and full quality policy administration remain web-first workflows.

Verification:

- `cargo fmt --all -- --check`
- `cargo check -p duskcue`
- `node scripts/verify-client-contracts.mjs`
- `git diff --check` with CRLF-aware Git whitespace settings
- `flutter --version` attempted and failed because Flutter is not installed in the current Windows environment.
- `dart --version` attempted and failed because Dart is not installed in the current Windows environment.

Flutter/Dart are not installed in the current Windows environment, so `flutter analyze`, `flutter test`, mobile passkey registration on Android/iOS, and push preference/device UI checks remain first-run verification for an environment with the Flutter SDK and target devices.

### Task 12 — Packaging, CI, and Release Smoke

Implementation:

- Added `.github/workflows/client-packaging.yml` as the desktop/mobile package smoke workflow with pinned checkout action and least-privilege `contents: read` permissions.
- The desktop job runs on Linux, Windows, and macOS, installs Linux Tauri WebKitGTK prerequisites where needed, installs web/desktop npm dependencies, builds the shared SvelteKit UI through the Tauri static adapter path, and runs `tauri build --debug`.
- The Android job installs Flutter from Flutter's official release manifest, runs `flutter pub get`, `flutter analyze`, `flutter test`, the integration smoke test, `flutter build apk --debug`, and `flutter build apk --release`.
- The iOS job installs Flutter from Flutter's official macOS release manifest, validates `Info.plist` and app-icon metadata with `plutil`, runs Flutter analysis/tests on macOS, and attempts `flutter build ios --simulator --no-codesign` when the generated Runner native target exists.
- Added [CLIENT_PACKAGING.md](../ci/CLIENT_PACKAGING.md) with desktop package identity, mobile package identity, protocol registration, artifact expectations, signing/notarization placeholders, updater decision, permission/privacy disclosures, and release-gate checks.
- Desktop keeps the current placeholder icon asset for CI smoke. Final branded `.ico`, `.icns`, and PNG assets remain release-asset work before public distribution.
- The updater remains intentionally disabled for the MVP until signing material and release-channel policy exist.
- Added Flutter tests for API error mapping, server URL validation, auth/session state clearing, playback DTO/state helpers, notification/SSE/push-device handling, and quality payloads. `DuskcueApiClient` now uses a package-level `clientErrorFromDioException()` helper so the tested error conversion path is the production path.

Store and signing posture:

- Android release APK assembly is smoke-tested, but production keystores and Play signing credentials are protected release secrets and are not committed.
- iOS metadata and testability are covered in CI; production archive/signing requires a generated Xcode target, Apple Team/bundle registration, provisioning profiles, and push entitlement setup in a macOS/Xcode environment.
- Store privacy declarations must cover local-network access, push tokens, server URL storage, account/session data, media playback/watch progress, diagnostics, and notification metadata.

Verification:

- `cargo fmt --all -- --check`
- `cargo check -p duskcue`
- `cargo check -p duskcue-desktop`
- `node scripts/verify-client-contracts.mjs`
- `npm --prefix clients/desktop run build`
- `npm --prefix clients/desktop run tauri -- build --debug`
- `git diff --check`
- `flutter --version` attempted and failed because Flutter is not installed in the current Windows environment.
- `dart --version` attempted and failed because Dart is not installed in the current Windows environment.

Flutter/Dart are not installed in the current Windows environment, so `flutter analyze`, `flutter test`, Android debug/release builds, and iOS simulator/device builds remain CI/SDK-environment verification.

### Phase 16c Task 9 — Mobile Download Manager

Implementation:

- Added mobile download DTOs in `clients/mobile/lib/models/download_models.dart` for quality modes, local states, scoped inventory keys, download settings, server plans/jobs, realtime status events, and local inventory rows.
- Added `DownloadService` for the Phase 16c server planning, job create/status/cancel, and package-delete endpoints. Requests include the current mobile device identifier, platform, client version, selected default quality mode, plan revision, and plan hash.
- Added `DownloadManagerNotifier` as the Riverpod state boundary for scoped inventory and settings. Inventory/settings are persisted by `(server_origin, user_id, device_identifier)` so switching server, user, or device cannot expose another scope's downloads.
- Added a Downloads tab and screen for queue state, status refresh, pause/resume, cancel, retry, delete, delete-all, and the base network/storage controls. Media detail screens can queue a movie or episode for offline preparation.
- Wired `download_job_status` SSE events into the manager store from `AppShell`, alongside app-foreground refresh for restart recovery.

Scope notes:

- Task 9 establishes the manager lifecycle, inventory, settings, controls, and realtime state surface.
- Protected package-file storage, backup exclusion, native Android/iOS background transfer execution, checksum verification into local files, and local package deletion semantics remain Phase 16c Task 10.

Verification:

- `node scripts/verify-client-contracts.mjs`
- `node scripts/verify-tv-surface-fixtures.mjs`
- `cargo fmt --all -- --check`
- `cargo check -p duskcue`
- `git diff --check`
- `flutter --version` attempted and failed because Flutter is not installed in the current Windows environment.
- `dart --version` attempted and failed because Dart is not installed in the current Windows environment.

Flutter/Dart are not installed in the current Windows environment, so `flutter analyze`, `flutter test`, Android/iOS builds, and device background-transfer checks remain CI/SDK-environment verification.

### Phase 16c Task 10 — Protected Local Download Storage

Implementation:

- Added `ProtectedDownloadStorageService` with the `duskcue/mobile_storage` method channel for protected download scope/package roots, redacted local metadata writes, sync-queue placeholder storage, and package/scope/all deletion.
- Android native storage lives under `noBackupFilesDir/duskcue_downloads/<scope_hash>/<package_hash>`, which is app-private and excluded from Android Auto Backup/device transfer.
- iOS native storage lives under `Application Support/DuskcueDownloads/<scope_hash>/<package_hash>`, with `isExcludedFromBackup = true` and `FileProtectionType.completeUntilFirstUserAuthentication`.
- `DownloadManagerNotifier` prepares protected roots for queued/package-state items and deletes protected directories on item delete or delete-all.
- `AuthService.clearLocalSession()` deletes all protected download roots and clears scoped download metadata, covering logout, logout-all, session invalidation/kick, and server switching flows that clear local auth.

Security posture:

- Local metadata writes strip bearer/session/access/refresh tokens, package keys, signed URLs, stream URLs, and transfer URLs before writing `metadata.json`.
- Scope and package directory names are SHA-256 hashes of scope/package identifiers so server/user/device names do not appear in local directory names.

Verification:

- `cargo fmt --all -- --check`
- `cargo check -p duskcue`
- `node scripts/verify-client-contracts.mjs`
- `node scripts/verify-tv-surface-fixtures.mjs`
- `git diff --check`
- `flutter --version` attempted and failed because Flutter is not installed in the current Windows environment.
- `dart --version` attempted and failed because Dart is not installed in the current Windows environment.

Flutter/Dart are not installed in the current Windows environment, so `flutter analyze`, `flutter test`, Android/iOS builds, native method-channel checks, and device backup/file-protection validation remain CI/SDK-environment verification.

### Phase 16c Task 11 — Mobile Offline Playback

Implementation:

- Added package-manifest and transfer DTOs to `clients/mobile/lib/models/download_models.dart`, including the local `playableOffline` state that is distinct from server `ready`.
- `DownloadService` now fetches package manifests, creates authenticated transfer URLs, and downloads package files for the current mobile device binding.
- `DownloadManagerNotifier` materializes server-ready packages into protected local storage, verifies SHA-256 checksums, writes protected manifest metadata, preserves local playable state across job refresh/realtime updates, and records offline playback progress into the scoped sync queue.
- Added `OfflinePlaybackService` to resolve local MP4 or HLS/fMP4 package entry files and create local `video_player` controllers without online playback session calls.
- The playback screen supports `/play/:itemId?offline=true`; Downloads, media detail, and shared library/search cards expose offline playback only for verified local packages.

Security and sync posture:

- Transfer URLs remain short-lived authenticated endpoint paths and are never persisted in local package metadata.
- Offline heartbeat, seek, stop, completion, watched-state, duration, and resume-position events are queued locally under the protected download scope for Task 12 reconnect sync.
- Packaged selected audio/subtitle metadata is shown as fixed local selections; changing to another track combination requires a future package-selection/download flow.

Verification:

- `cargo fmt --all -- --check`
- `cargo check -p duskcue`
- `node scripts/verify-client-contracts.mjs`
- `node scripts/verify-tv-surface-fixtures.mjs`
- `git diff --check`
- `flutter --version` attempted and failed because Flutter is not installed in the current Windows environment.
- `dart --version` attempted and failed because Dart is not installed in the current Windows environment.

Flutter/Dart are not installed in the current Windows environment, so `flutter analyze`, `flutter test`, Android/iOS builds, foreground package-transfer checks, local MP4/HLS playback checks, and offline event queue device validation remain CI/SDK-environment verification.

### Phase 16c Task 12 — Reconnect Sync

Implementation:

- Server `POST /api/v1/downloads/sync` now accepts package-state updates plus offline playback events, validates user ownership and device binding, and revalidates package expiry/revocation/session/policy/access before reporting whether a package can remain playable.
- Server sync upserts `download_device_state` and applies accepted offline playback events to `user_item_data` using the same resume/completion semantics as online playback.
- Offline events carry stable `event_id` values. The server stores a bounded accepted-event ID set in device-state metadata and returns `accepted_playback_event_ids`; mobile drains only accepted IDs from protected `sync_queue.json`.
- Conflict resolution is deterministic: newer `user_item_data` resume progress from another device wins over older offline heartbeat/seek events, while completed/watched sync events OR watched state, reset resume to zero, and increment play count once per accepted event ID.
- `DownloadManagerNotifier` submits package states and queued playback events during authenticated foreground load, job refresh, and after local offline playback progress changes. Expired/revoked package IDs in the response mark local items expired or unavailable.

Verification:

- `cargo fmt --all -- --check`
- `cargo check -p duskcue`
- `node scripts/verify-client-contracts.mjs`
- `node scripts/verify-tv-surface-fixtures.mjs`
- `git diff --check`
- `flutter --version` attempted and failed because Flutter is not installed in the current Windows environment.
- `dart --version` attempted and failed because Dart is not installed in the current Windows environment.

Flutter/Dart are not installed in the current Windows environment, so `flutter analyze`, `flutter test`, Android/iOS builds, real-device reconnect sync, and native background scheduler validation remain CI/SDK-environment verification.

## Relationship to Other Documents

| Document | Relationship |
|---|---|
| [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md) | Defines the monorepo client folders and build relationships. This document refines the Phase 16a client layout and native adapter decisions. |
| [AUTH.md](AUTH.md) | Defines WebAuthn, device linking, invitations, sessions, and re-auth. This document defines how desktop/mobile consume those auth flows. |
| [STREAMING.md](STREAMING.md) | Defines HLS/direct/remux/transcode behavior. This document defines mobile playback authority and client responsibilities. |
| [REAL_TIME_PUSH.md](REAL_TIME_PUSH.md) | Defines SSE foreground events. This document defines mobile foreground-only SSE behavior and polling fallback expectations. |
| [MOBILE_PUSH.md](MOBILE_PUSH.md) | Defines push channels and token lifecycle. This document binds Phase 16a client/provider implementation to that design. |
| [SECURITY.md](../security/SECURITY.md) | Defines network modes, TLS, and token expectations. This document applies them to desktop/mobile clients. |
| [CLIENT_CONTRACTS.md](../api/CLIENT_CONTRACTS.md) | Phase 16a route/DTO inventory, client error mapping, and drift-control manifest. |
| [CLIENT_PACKAGING.md](../ci/CLIENT_PACKAGING.md) | Phase 16a desktop/mobile packaging smoke workflow, signing placeholders, app IDs, and store-readiness notes. |
| [API_SECURITY.md](../security/API_SECURITY.md) | Defines validation, BOLA, and secret-handling constraints that client deep links and stored credentials must respect. |
| [BUILD_ORDER.md](../../BUILD_ORDER.md) | Phase 16a task list and completion criteria. |

## Research Sources

- Tauri capabilities: https://v2.tauri.app/security/capabilities/
- Tauri deep linking: https://v2.tauri.app/plugin/deep-linking/
- Tauri opener plugin: https://v2.tauri.app/plugin/opener/
- Tauri updater: https://v2.tauri.app/plugin/updater/
- Tauri Stronghold: https://v2.tauri.app/plugin/stronghold/
- Flutter install/project docs: https://docs.flutter.dev/install
- Flutter packages/plugins: https://docs.flutter.dev/packages-and-plugins/using-packages
- Flutter navigation: https://docs.flutter.dev/ui/navigation
- go_router StatefulShellRoute: https://pub.dev/documentation/go_router/latest/go_router/StatefulShellRoute-class.html
- Flutter internationalization: https://docs.flutter.dev/ui/accessibility-and-internationalization/internationalization
- Flutter RefreshIndicator: https://api.flutter.dev/flutter/material/RefreshIndicator-class.html
- Flutter NavigationBar: https://api.flutter.dev/flutter/material/NavigationBar-class.html
- cached_network_image package: https://pub.dev/packages/cached_network_image
- Flutter video playback cookbook: https://docs.flutter.dev/cookbook/plugins/play-video
- Flutter video_player package: https://pub.dev/packages/video_player
- Flutter app lifecycle: https://api.flutter.dev/flutter/widgets/WidgetsBindingObserver-class.html
- connectivity_plus package: https://pub.dev/packages/connectivity_plus
- flutter_secure_storage package: https://pub.dev/packages/flutter_secure_storage
- Android Credential Manager passkeys: https://developer.android.com/identity/sign-in/credential-manager
- Apple AuthenticationServices passkeys: https://developer.apple.com/documentation/authenticationservices
- Android Media3 analytics events: https://developer.android.com/media/media3/exoplayer/analytics
- Apple AVPlayerItem access logs: https://developer.apple.com/documentation/avfoundation/avplayeritem/accesslog()
- MDN server-sent events: https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events
- MDN EventSource Last-Event-ID behavior: https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events
- Flutter Android release: https://docs.flutter.dev/deployment/android
- Flutter iOS release: https://docs.flutter.dev/deployment/ios
- Android Credential Manager: https://developer.android.com/identity/credential-manager
- Apple passkeys: https://developer.apple.com/documentation/authenticationservices/supporting-passkeys
- FCM HTTP v1: https://firebase.google.com/docs/cloud-messaging/send/v1-api
- FCM token management: https://firebase.google.com/docs/cloud-messaging/manage-tokens
- FCM Flutter setup: https://firebase.google.com/docs/cloud-messaging/flutter/get-started
- FCM Flutter receive/tap handling: https://firebase.google.com/docs/cloud-messaging/flutter/receive
- APNs token auth: https://developer.apple.com/documentation/usernotifications/establishing-a-token-based-connection-to-apns
- APNs send requests: https://developer.apple.com/documentation/usernotifications/sending-notification-requests-to-apns
- UnifiedPush intro/specs: https://unifiedpush.org/developers/intro/
- UnifiedPush ntfy distributor: https://unifiedpush.org/users/distributors/ntfy/
- Android Media3 HLS: https://developer.android.com/media/media3/exoplayer/hls
- Android Media3 background playback: https://developer.android.com/media/media3/session/background-playback
- Android foreground services: https://developer.android.com/develop/background-work/services/fgs
- Apple HTTP Live Streaming: https://developer.apple.com/streaming/
- Android App Links: https://developer.android.com/training/app-links
- Apple Universal Links: https://developer.apple.com/documentation/xcode/supporting-universal-links-in-your-app
- Android Network Security Configuration: https://developer.android.com/privacy-and-security/security-config
- Apple local-network privacy: https://developer.apple.com/documentation/bundleresources/information-property-list/nslocalnetworkusagedescription
- Apple ATS local-network exception: https://developer.apple.com/documentation/bundleresources/information-property-list/nsapptransportsecurity/nsallowsarbitraryloadsinlocalnetworking
- flutter_secure_storage package: https://pub.dev/packages/flutter_secure_storage
- Google Play Data safety: https://support.google.com/googleplay/android-developer/answer/10787469
- Apple App Privacy details: https://developer.apple.com/help/app-store-connect/manage-app-privacy/app-privacy-details/
- Tauri Linux prerequisites: https://v2.tauri.app/start/prerequisites/#linux
- Tauri building: https://v2.tauri.app/distribute/
- Tauri icons: https://v2.tauri.app/learn/icons/
- Flutter continuous delivery: https://docs.flutter.dev/deployment/cd
