# Authentication & User Management Domain

## Current-session context and owner client — October 26, 2026

[Household management client](HOUSEHOLD_MANAGEMENT_CLIENT.md) owns the shared standard-profile settings screen and retained cookie/bearer rotation. Authenticated `GET /api/v1/auth/session-context` provides the actual account/session/profile, transport, absolute expiry and decimal credential/profile revisions with no-store. Its nonsecret `sc1.` context identifier binds owner requests under existing transaction locks. Successful proof also identifies its actual context; it is adopted without requiring a login user summary. Browser passkeys and native existing-password proof preserve the configured RP and origin-keyed secure store. Bad `OWNER_002` proof does not expire viewing; independent current-session validation establishes expiry. General passkey-login repair and native passkeys remain separate.

## Saved IPTV administrator authority — October 24, 2026

[Assignment administration](IPTV_ASSIGNMENT.md) requires current `can_manage_users` plus a fresh management grant on the administrator's own account for sensitive writes, independently of the target household. A global server-owner role does not replace that proof. Shared multi-account locking and transaction-time capability checks prevent pending writes from inheriting revoked permissions; capability replacement now locks its subject account. Existing factor enrollment/login and viewing-token contracts retain their ownership. The assignment authority records exact interfaces, runtime evidence and deferred client work.

## Household-owner authority — October 24, 2026

[Household-owner management security](../security/HOUSEHOLD_OWNER_SECURITY.md) owns the explicitly activated owner-proof foundation. A viewing session, a standard profile or an arbitrary previously enrolled passkey does not establish owner authority. An operator-only one-use handoff designates an owner-held password/passkey or permits verified replacement-passkey registration. The handoff is not an additional ordinary login method.

Fresh proof rotates the external cookie/bearer token and increments its credential generation, preserving the internal session UUID, viewing scope and absolute expiry. Protected transactions reject an older request generation and require a current five-minute grant. Enabled households protect existing credential enrollment/removal; factor changes revoke grants, and final-factor removal is refused. Accounts without activation retain their existing behavior. The authority records real software-authenticator/operator/HTTP qualification and remaining client/notification/general-login boundaries; the shared interactive consumer is now qualified in the client authority above, without an authentication-assurance certification claim.

## Overview

This document is the authoritative design for the authentication and user management domain. The system is fully self-contained — no external identity provider, no central auth server, no SSO, no OAuth, no federation. All user accounts live in the local PostgreSQL database.

The server operates in two network modes: **local** (LAN/VPN, auth optional) or **exposed** (internet-facing, auth mandatory). User onboarding is invite-code-based — admins send invite codes to email addresses, and users authenticate by entering the code on any device.

## Architecture

### Authentication Methods

Users can authenticate via four methods, in order of preference:

| Method | Use Case | Entropy | UX |
|---|---|---|---|
| **Passkey (WebAuthn)** | Primary. Phones, laptops, tablets with biometrics | 128+ bits | Single tap/click |
| **Invite code** | Onboarding. Any device with keyboard input | ~103 bits (24 base-20 chars) | Type code + server address |
| **Device linking code** | Constrained-input devices (TVs, consoles) | ~34.5 bits (8 base-20 chars) | Type short code on authenticated device |
| **Password** | Legacy fallback | Depends on password strength | Type username + password |

### Authentication Flow Priority

When a request arrives, the server checks credentials in this order:

1. **Session token** — existing authenticated session (cookie or header)
2. **API key** — `Authorization: Bearer mv_sk_...` header
3. **Passkey assertion** — WebAuthn authentication response
4. **Invite code** — `POST /api/v1/auth/invite` with code + server address
5. **Device linking code** — `POST /api/v1/device/token` with device_code
6. **Password** — `POST /api/v1/auth/login` with username + password

## Network Modes

### Local Mode (`network_mode: "local"`)

Default. For home LAN, VPN, Tailscale, `localhost`.

- Auth is optional — admin can set `auth_required: false`
- When auth is disabled, all requests run as the `owner` user
- HTTPS not enforced (passkeys work on `localhost`)
- No rate limiting
- Invite codes work over HTTP

### Exposed Mode (`network_mode: "exposed"`)

For internet-facing servers via reverse proxy / subdomain.

- Auth is mandatory — `auth_required` forced to `true`
- HTTPS enforced — HTTP requests rejected with redirect
- Secure cookie flags (`Secure`, `SameSite=Strict`)
- Rate limiting active (per-IP and per-user)
- CSRF protection enabled
- Invite code verification rate-limited

### Mode Transition Validation

When switching from local to exposed, the server validates:

1. At least one user has a password or passkey set
2. The `owner` account has a password or passkey
3. HTTPS is configured (via `ssl_*` columns or reverse proxy)
4. `auth_required` is set to `true`

## First-Run Setup Wizard

When the server starts and `users` is empty, it enters **setup mode**:

1. All normal API endpoints return `503 Service Unavailable` with `X-Setup-Required: true`
2. Only `POST /api/v1/setup` is accessible (unauthenticated)
3. Admin submits: `username` (required), `display_name` (required), `password` (optional)
4. Server creates the `owner` account with `role = 'owner'`, `status = 'active'`
5. `server_config.auth.setup_complete` set to `true`
6. `server_config.auth.rp_id` auto-detected from the request's `Host` header
7. Normal auth enforcement begins

If no password is provided, the owner account has `password_hash = null`. They can add a passkey on first login or continue without credentials in local mode.

## Invite Code System

### Overview

Invite codes are the primary mechanism for onboarding users. The admin enters a remote user's email address, and the server sends the code to that email. The code is the user's authentication credential — they enter it on any device along with the server address to authenticate.

Key properties:
- Each code maps to a single user account
- Admins can issue multiple codes to the same email (for different household members)
- Codes are reusable across devices (up to `max_uses`)
- Codes are revocable by the admin
- Codes are sent via email only — never displayed in the admin UI after creation

### Code Format

- Prefix: `mv_invite-`
- Character set: Base-20 (`BCDFGHJKLMNPQRSTVWXZ`) — consonants only, no ambiguous characters. Per RFC 8628 Section 6.1.
- Length: 24 characters (~103 bits entropy), grouped in 4-char blocks with dashes
- Example: `mv_invite-BCDK-MJHT-WDJB-NPQR-STVW-XZBC`

The high entropy (103 bits) makes brute-force infeasible even without rate-limiting. Rate-limiting is still applied as defense-in-depth.

### Invite Code Lifecycle

```
Admin creates invite ──→ Server generates code, hashes it, sends to email
                                                       │
User receives email ──→ Installs app ──→ Enters code + server address
                                                       │
Server validates ──→ First use: creates user account + session
                   ──→ Subsequent use: creates new session for existing user
                                                       │
Admin revokes ──→ All sessions from that code are terminated
```

**Step-by-step:**

1. Admin navigates to User Management, clicks "Invite User"
2. Admin enters: email, display name, role, capabilities, library access, max uses, optional expiry
3. Server generates a cryptographically random 24-char base-20 code using `rand::rngs::OsRng`
4. Server hashes the code (SHA-256), stores the hash + prefix (first 4 chars)
5. Server sends the code to the email address via SMTP
6. Admin UI shows "Invitation sent to `j***@example.com`" with prefix `BCDK-...`

**On the user's device:**

1. User installs app (phone, laptop, tablet)
2. App shows: "Enter your invite code" + "Enter server address"
3. User enters `mv_invite-BCDK-MJHT-WDJB-NPQR-STVW-XZBC` and `media.example.com`
4. App calls `POST /api/v1/auth/invite` with `{ "code": "...", "server": "media.example.com" }`
5. Server validates: hash matches, not revoked, not expired, use_count < max_uses
6. First use: server creates `users` row with invite's role, capabilities, library access
7. Server creates `user_sessions` row, links `invitations.user_id`
8. Subsequent uses: server creates new session for existing user
9. Server increments `use_count`

**On subsequent devices:**

The user can enter the same invite code on additional devices (up to `max_uses`). Each use creates a new session on a new device.

### Multi-Code Per Email

The admin can create multiple invite codes for the same email address. Each code creates a **separate user account** with:

- Separate watch history
- Separate preferences
- Separate capabilities and library access
- Separate streaming policies

Example: Admin creates `mv_invite-BCDK...` for "Dad" and `mv_invite-NPQR...` for "Mom" — both sent to `family@example.com`. Each parent gets their own account.

The email is the delivery mechanism, not the account identifier. Users are identified by their UUID, not their email.

### Rate Limiting

Per RFC 8628 Section 5.1 and OWASP guidelines:

- **Per-IP rate limit**: Max `invite_code_max_attempts_per_ip` (default: 5) failed attempts within `invite_code_attempt_window_minutes` (default: 15 minutes)
- **After lockout**: IP blocked for `lockout_duration_minutes` (default: 30 minutes)
- **Defense-in-depth**: Even without rate-limiting, the 103-bit entropy makes brute-force infeasible
- **Failed attempt logging**: All failed verification attempts are logged with IP, code prefix, and timestamp

### Email Delivery

Invite codes are delivered via email. The server requires SMTP configuration (`server_config.notifications.smtp_*`) before invite codes can be sent. If SMTP is not configured, the admin can still create invites, but the code must be manually copied and shared with the user.

The email contains:

- The invite code (formatted with dashes)
- The server address (from `server_config.server_name` + `base_url`)
- A one-click link: `https://media.example.com/invite?code=mv_invite-BCDK-MJHT-WDJB-NPQR-STVW-XZBC`
- Brief instructions ("Install the app, enter this code and server address")
- Optional: QR code containing the invite link for mobile users

## Device Linking (RFC 8628 Device Authorization Grant)

### Overview

For devices with constrained input (smart TVs, game consoles, streaming sticks), typing a 24-character invite code is impractical. The device linking flow solves this by showing a short 8-character code on the device, which the user enters on their already-authenticated phone/browser.

This follows the RFC 8628 Device Authorization Grant pattern, adapted for our self-hosted architecture. The key adaptation: our server IS the authorization server — there's no separate OAuth provider.

### Code Format

- Character set: Base-20 (`BCDFGHJKLMNPQRSTVWXZ`). Per RFC 8628 Section 6.1.
- Length: 8 characters (~34.5 bits entropy), formatted as `WDJB-MJHT`
- Internal device_code: 32 bytes, hex-encoded (256 bits entropy). Per RFC 8628 Section 5.2.

### Device Linking Flow

```
┌──────────┐                          ┌─────────────────┐
│  Device   │                          │     Server       │
│  (TV)     │                          │                  │
└─────┬─────┘                          └────────┬─────────┘
      │                                          │
      │  POST /api/v1/device/code                │
      │  { client_name, client_platform }        │
      │─────────────────────────────────────────>│
      │                                          │
       │  { user_code, device_code,               │
       │    verification_uri,                     │
       │    verification_uri_complete,            │
       │    expires_in, interval }                │
      │<─────────────────────────────────────────│
      │                                          │
      │  Display: "Visit media.example.com/auth/link" │
      │  Display: "Enter code: WDJB-MJHT"        │
      │                                          │
      │  Start polling (every 5 seconds)         │
      │  POST /api/v1/device/token               │
      │  { device_code }                         │
      │─────────────────────────────────────────>│
      │                                          │
      │  { error: "authorization_pending" }      │
      │<─────────────────────────────────────────│
      │                                          │
      │                   ┌──────────────────┐    │
      │                   │  User's Phone    │    │
      │                   │                  │    │
      │                   │  Visit /auth/link │    │
      │                   │  Enter WDJB-MJHT │    │
      │                   │  Approve device  │    │
      │                   └──────────────────┘    │
      │                                          │
      │  POST /api/v1/device/token               │
      │  { device_code }                         │
      │─────────────────────────────────────────>│
      │                                          │
      │  { session_token, user }                 │
      │<─────────────────────────────────────────│
      │                                          │
      │  Authenticated!                          │
```

### Polling Behavior

Per RFC 8628 Section 3.5:

| Response | Action |
|---|---|
| `AUTH_023` / HTTP 428 | Continue polling at the advertised interval |
| `AUTH_024` / HTTP 429 | Increase the interval by 5 seconds and honor `Retry-After` |
| `AUTH_014` / HTTP 403 | Stop polling — the user explicitly denied the request |
| `AUTH_013` / HTTP 400 | Stop polling — the code expired or was consumed; request a new code |

The server persists the current per-code polling interval and last-poll timestamp. A poll that arrives too soon receives `AUTH_024`; its next interval is increased by five seconds, capped at 60 seconds. The device must use exponential backoff on connection timeouts. The default polling interval is 5 seconds.

### Security Considerations

Per RFC 8628 Section 5:

- **User code brute forcing (Section 5.1)**: 8-char base-20 = ~34.5 bits entropy. Device-code issuance and the authenticated review/decision endpoints use the per-IP auth limiter; token polling additionally has persisted per-code cadence enforcement.
- **Device code brute forcing (Section 5.2)**: 256-bit internal code — infeasible to brute-force.
- **Remote phishing (Section 5.4)**: 15-minute expiry limits phishing viability. Server displays device info during approval.
- **Session spying (Section 5.5)**: User should confirm the code on the TV matches the code they're entering on their phone.
- **Device trustworthiness (Section 5.3)**: Server displays client name and platform during approval so the user can verify the device.

## WebAuthn Passkey Support

### Relying Party ID Configuration

Passkeys are cryptographically bound to a domain (Relying Party ID). The RP ID is stored in `server_config.auth.rp_id`:

| Scenario | RP ID | RP Origin |
|---|---|---|
| Local: `http://localhost:48027` | `localhost` | `http://localhost:48027` |
| Local: `http://192.168.1.100:48027` | `192.168.1.100` | `http://192.168.1.100:48027` |
| Exposed: `https://media.example.com` | `example.com` | `https://media.example.com` |
| Exposed: `https://media.example.com:8443` | `example.com` | `https://media.example.com:8443` |

Rules:
- Auto-detected from Host header during setup
- Admin can override to use the root domain for subdomain support
- Changing RP ID **breaks all existing passkeys** — server warns before allowing changes
- WebAuthn requires HTTPS except for `localhost` — server warns if passkeys are enabled without HTTPS

### Passkey Registration Flow

1. User navigates to Settings > Security > Add Passkey
2. Server generates a WebAuthn registration challenge
3. Browser/platform shows biometric prompt (Face ID, fingerprint, Windows Hello)
4. Authenticator generates a new key pair
5. Public key + credential ID stored in `user_passkeys`
6. Private key stays on the user's device (synced via iCloud Keychain, Google Password Manager, etc.)

### Passkey Authentication Flow

1. User selects "Sign in with passkey" on the login screen
2. Server generates a WebAuthn authentication challenge
3. Browser/platform shows account picker + biometric prompt
4. Authenticator signs the challenge with the private key
5. Server verifies the signature against the stored public key
6. Session created

### Native Client Passkeys (Phase 16a)

Desktop and mobile clients still use the server's WebAuthn ceremony endpoints as the source of truth. The client-side ceremony implementation differs by platform:

- **Tauri desktop** may reuse the embedded web UI for passkey ceremonies where the system WebView exposes WebAuthn correctly. If native storage or native login surfaces are added, session persistence must move through Tauri Stronghold or OS-backed secure storage.
- **Android mobile** uses Android Credential Manager for passkey registration and assertion. Flutter may call it through a maintained plugin or a small platform-channel adapter.
- **iOS mobile** uses AuthenticationServices passkey APIs for platform public-key credentials. Flutter may call them through a maintained plugin or a small platform-channel adapter.

The mobile app must not treat a WebView-only passkey flow as the Phase 16a baseline because push registration, media-session playback, local-network prompts, and secure storage already require native platform integration. See [DESKTOP_MOBILE_CLIENTS.md](DESKTOP_MOBILE_CLIENTS.md) for the Phase 16a platform decision.

## Password Authentication

Passwords are a legacy fallback for users who can't or won't use passkeys.

- **Hashing**: Argon2id (OWASP recommended, minimum 19 MiB memory, 2 iterations, 1 parallelism)
- **Nullable**: `password_hash` can be null (passkey-only accounts or invite-code-only accounts)
- **Account lockout**: After `max_login_attempts` (default: 5) consecutive failures, account locked for `lockout_duration_minutes` (default: 30)
- **Password requirements**: Minimum 8 characters. No complexity rules (per NIST SP 800-63B).

## TOTP Two-Factor Authentication

Optional second factor for password-based authentication.

- Standard TOTP (RFC 6238) — compatible with Google Authenticator, Authy, 1Password, etc.
- Encrypted secret stored in `user_totp`
- Backup codes (hashed, single-use) generated on setup
- Must complete one successful TOTP challenge during setup before enabled

## Capability-Based Access Control

The October 24 [IPTV contract](IPTV.md) uses `can_manage_users` for administrator-only connection-configuration validation. The qualified [household-owner foundation](../security/HOUSEHOLD_OWNER_SECURITY.md) uses fresh eligible password/passkey proof after explicit activation and protects related profile/credential mutations, enrollment/recovery and revocation together. Selecting a standard profile or obtaining a Kids exit unlock does not establish management authority. Encrypted Dispatcharr assignment and administrator-defined delegation follow separately.

### Roles (Default Capability Bundles)

| Role | Description | Default Capabilities |
|---|---|---|
| `owner` | Server owner. Irrevocable. Full access. | All capabilities. Cannot be demoted. |
| `admin` | Trusted administrator. | All except ownership transfer. |
| `member` | Standard user. | `play_media`, `download`, `share_content` |
| `guest` | Restricted access. | `play_media` only |

### Capabilities (Atomic Permissions)

| Capability | Description |
|---|---|
| `play_media` | Play any accessible media |
| `can_transcode` | Request transcoded streams (CPU-intensive) |
| `can_download` | Download media files |
| `can_delete_media` | Delete media from disk |
| `can_manage_libraries` | Create, edit, scan, and delete libraries |
| `can_manage_users` | Create, edit, and delete users |
| `can_view_analytics` | Access analytics dashboard and play history |
| `can_manage_server` | Access server settings, configuration, and logs |
| `can_manage_scheduled_tasks` | Create, edit, and trigger scheduled tasks |
| `can_use_live_tv` | Access live TV features (future) |
| `can_share_content` | Share content links externally |
| `can_remote_control` | Remote control other users' playback sessions |

### Capability Evaluation

1. Check `user_capabilities` for an explicit override
2. If found, use the override (`is_granted = true` or `false`)
3. If not found, use the role's default capability set
4. `owner` role always has all capabilities, regardless of overrides

Most users have zero rows in `user_capabilities` — they use role defaults. Only users with customized permissions need rows.

## Library Access Control

Users see only the libraries they have been granted access to:

- `users.has_all_library_access = true` — access to all current and future libraries
- `users.has_all_library_access = false` — only libraries in `user_library_access`
- Owner always has all library access (enforced by application)

Invite codes pre-configure library access via `invitations.library_ids` and `invitations.has_all_library_access`.

## Session Management

### Session Lifecycle

1. Created on successful authentication (any method)
2. Updated on each authenticated request (`last_active_at`, throttled)
3. Invalidated on: password change, role change, explicit logout, invite code revocation, expiry
4. Cleaned up by scheduled task (`session_cleanup`)

### Session Properties

- `token_hash` — SHA-256 hash of the session token. Raw token sent to client once, never stored.
- `device_id` — client-generated stable identifier for grouping sessions by device
- `is_secure` — set to `true` when created over HTTPS in exposed mode
- `expires_at` — based on configurable timeouts (see below)

### Session Timeouts

Per NIST SP 800-63B (August 2025) and OWASP Session Management Cheat Sheet:

| Timeout | Local Default | Exposed Default | NIST Reference |
|---|---|---|---|
| **Absolute** | 90 days | 30 days | AAL1: SHALL be ≤30 days |
| **Idle** | None | 7 days | AAL1: not required; AAL2: ≤1 hour |
| **Renewal** | 30 days | 7 days | OWASP: regenerate session ID periodically |

- **Absolute timeout** (`session_absolute_timeout_days`): Maximum session lifetime regardless of activity. After this, the user must re-authenticate.
- **Idle timeout** (`session_idle_timeout_hours`): Session expires after inactivity. `None` = no idle timeout (local mode default). Per OWASP, idle timeouts limit the window for session hijacking.
- **Renewal timeout** (`session_renewal_timeout_hours`): Session ID is regenerated periodically during active sessions. The old session ID remains valid briefly during the transition. Per OWASP, this minimizes the time a stolen session ID can be reused.

All timeouts are enforced server-side. Client-side cookie expiry is set to match but is not trusted.

### Authorized Devices

Sessions are device-centric. Each session represents one authenticated device. The "Authorized Devices" view in the user and admin console is a view over `user_sessions`.

**User view** (Settings > Authorized Devices):

| Column | Source |
|---|---|
| Device Name | `user_sessions.device_name` |
| Platform | `user_sessions.client_platform` |
| App | `user_sessions.client_name` + `client_version` |
| IP Address | `user_sessions.ip_address` |
| Last Active | `user_sessions.last_active_at` |
| Authorized | `user_sessions.created_at` |
| Secure | `user_sessions.is_secure` |
| Actions | "Sign Out" button |

**Admin view** (Admin > Users > {user} > Devices): Same columns plus the username.

**Revocation:**
- "Sign Out" on a single device → deletes that `user_sessions` row → device must re-authenticate
- "Sign Out Everywhere" → deletes ALL `user_sessions` for the user + generates a re-auth code (see below)

### Session Anomaly Detection

Per OWASP, sessions should be bound to client properties and anomalies detected mid-session:

| Signal | Detection | Action |
|---|---|---|
| IP address change | `ip_address` differs between requests in the same session | Log trust event (warning level). In exposed mode: terminate session. |
| User-Agent change | `user_agent` differs between requests | Terminate session immediately. Require re-authentication. |
| Impossible travel | Two sessions for same user from geographically distant IPs within short timeframe | Flag trust event. Admin notified. Sessions NOT terminated (may be VPN). |
| `is_secure` upgrade | Session created over HTTP but request comes over HTTPS | Upgrade session to `is_secure = true`. No action needed. |

These integrate with the existing trust scoring system (`user_trust_events`). Anomaly detection is always active in exposed mode. In local mode, only User-Agent changes trigger termination (IP changes are expected on LAN).

### Account Recovery (Compromised Account)

When a user suspects their account is compromised, or when an admin detects suspicious activity, the "Sign Out Everywhere" + re-authentication code flow provides a clean slate.

**"Sign Out Everywhere" flow:**

1. User (or admin on their behalf) triggers `POST /api/v1/auth/logout-all`
2. Server deletes ALL `user_sessions` for that user
3. Server revokes all active `invitations` linked to that user (`is_revoked = true`)
4. Server expires all active `device_linking_codes` for that user
5. Server generates a re-authentication code (16 base-20 chars, `mv_reauth-` prefix)
6. Server sends the re-auth code to the user's registered email
7. User enters `mv_reauth-BCDK-MJHT-WDJB-NPQR` + server address on their trusted device
8. Server validates: code hash matches, not expired, not used
9. Server creates a new session, marks the code as consumed (`is_used = true`)
10. User repeats for each additional trusted device

**Re-authentication code properties:**

- Format: `mv_reauth-` + 16 base-20 characters (~69 bits entropy)
- Example: `mv_reauth-BCDK-MJHT-WDJB-NPQR`
- Lifetime: 24 hours (configurable via `server_config.auth.reauth_code_expiry_hours`)
- Single use: consumed after first authentication
- Rate-limited: max 3 requests per user per 24 hours
- Can be requested by: the user themselves, or an admin on their behalf

**Admin-initiated recovery:**

Admins can trigger "Sign Out Everywhere" for any user via `DELETE /api/v1/users/{id}/sessions`. The admin does NOT receive the re-auth code — it's sent to the user's email. The admin can also request a new re-auth code on behalf of the user via `POST /api/v1/users/{id}/reauth`.

Per NIST SP 800-63B Section 4.2: after account recovery, all existing sessions must be terminated because the subscriber's authenticators may be compromised.

## API Keys

For third-party integrations (Classifarr, automation scripts, custom clients):

- Scoped to specific capabilities (cannot exceed owning user's capabilities)
- Format: `mv_{type}_{random}` where type is `sk` (secret key) or `pk` (public key — read-only)
- Key prefix (first 8 chars) stored in plaintext for identification
- Full key hashed with Argon2id
- Optional expiry
- Last-used tracking

## API Endpoints

For API conventions (versioning, pagination, rate limiting, authentication headers, error format), see [API_CONVENTIONS.md](API_CONVENTIONS.md).

### Setup

| Method | Endpoint | Auth Required | Description |
|---|---|---|---|
| `POST` | `/api/v1/setup` | No (setup mode only) | Create owner account during first-run |

### Authentication

| Method | Endpoint | Auth Required | Description |
|---|---|---|---|
| `POST` | `/api/v1/auth/invite` | No | Authenticate with invite code + server address |
| `POST` | `/api/v1/auth/login` | No | Authenticate with username + password |
| `POST` | `/api/v1/auth/webauthn/start` | No | Begin WebAuthn authentication (get challenge) |
| `POST` | `/api/v1/auth/webauthn/finish` | No | Complete WebAuthn authentication (submit assertion) |
| `POST` | `/api/v1/auth/totp` | No | Submit TOTP code (second factor) |
| `POST` | `/api/v1/auth/logout` | Yes | Terminate current session |
| `POST` | `/api/v1/auth/logout-all` | Yes | Terminate all sessions for current user, send re-auth code |
| `POST` | `/api/v1/auth/reauth` | Yes | Authenticate with re-auth code + server address |
| `POST` | `/api/v1/auth/reauth/request` | Yes | Request a new re-auth code sent to email |

### Device Linking (RFC 8628)

| Method | Endpoint | Auth Required | Description |
|---|---|---|---|
| `POST` | `/api/v1/device/code` | No | Request device linking codes (device initiates) |
| `POST` | `/api/v1/device/token` | No | Poll for device authorization (device polls) |
| `GET` | `/api/v1/device/verify?user_code=WDJB-MJHT` | Yes | Review a pending device's non-secret metadata before a decision |
| `POST` | `/api/v1/device/verify` | Yes | Approve or deny a device with `user_code` and optional `approve` (defaults to `true`) |

### Invite Management (Admin)

| Method | Endpoint | Auth Required | Description |
|---|---|---|---|
| `GET` | `/api/v1/invitations` | Yes (`can_manage_users`) | List all invitations |
| `POST` | `/api/v1/invitations` | Yes (`can_manage_users`) | Create invitation (sends email) |
| `DELETE` | `/api/v1/invitations/{id}` | Yes (`can_manage_users`) | Revoke invitation |
| `POST` | `/api/v1/invitations/{id}/resend` | Yes (`can_manage_users`) | Resend invitation email |

### User Device Management

| Method | Endpoint | Auth Required | Description |
|---|---|---|---|
| `GET` | `/api/v1/user/sessions` | Yes | List current user's active sessions (authorized devices) |
| `DELETE` | `/api/v1/user/sessions/{id}` | Yes | Sign out a specific device |
| `POST` | `/api/v1/user/sign-out-everywhere` | Yes | Sign out all devices, send re-auth code to email |
| `POST` | `/api/v1/user/request-reauth` | Yes | Request a new re-auth code (without signing out everywhere) |

### Passkey Management

| Method | Endpoint | Auth Required | Description |
|---|---|---|---|
| `GET` | `/api/v1/user/passkeys` | Yes | List user's registered passkeys |
| `POST` | `/api/v1/user/passkeys/register/start` | Yes | Begin passkey registration (get challenge) |
| `POST` | `/api/v1/user/passkeys/register/finish` | Yes | Complete passkey registration (submit credential) |
| `DELETE` | `/api/v1/user/passkeys/{id}` | Yes | Remove a passkey |

### User Management (Admin)

| Method | Endpoint | Auth Required | Description |
|---|---|---|---|
| `GET` | `/api/v1/users` | Yes (`can_manage_users`) | List all users |
| `GET` | `/api/v1/users/{id}` | Yes (`can_manage_users`) | Get user details |
| `PUT` | `/api/v1/users/{id}` | Yes (`can_manage_users`) | Update user (role, capabilities, library access) |
| `DELETE` | `/api/v1/users/{id}` | Yes (`can_manage_users`) | Soft-delete user |
| `GET` | `/api/v1/users/{id}/sessions` | Yes (`can_manage_users`) | List user's active sessions (authorized devices) |
| `DELETE` | `/api/v1/users/{id}/sessions/{session_id}` | Yes (`can_manage_users`) | Revoke specific device session |
| `DELETE` | `/api/v1/users/{id}/sessions` | Yes (`can_manage_users`) | Revoke all sessions for user ("Sign Out Everywhere") |
| `POST` | `/api/v1/users/{id}/reauth` | Yes (`can_manage_users`) | Generate re-auth code for user (sent to their email) |

## Security Checklist

Per OWASP Secure Coding Practices:

- [x] Authentication enforced on trusted system (server-side)
- [x] Centralized authentication implementation
- [x] Authentication controls fail securely (deny by default)
- [x] Cryptographically strong one-way salted hashes (Argon2id)
- [x] Authentication failure responses don't indicate which part was incorrect
- [x] POST requests for authentication credentials
- [x] Account disabling after invalid login attempts
- [x] Temporary codes have short expiration (invite: 30 days, device: 15 minutes)
- [x] Cryptographic random number generation for all codes (`OsRng`)
- [x] Rate-limiting on code verification attempts
- [x] Audit logging of all authentication attempts
- [x] Session identifier is cryptographically random, hashed server-side
- [x] New session on re-authentication
- [x] Secure and HttpOnly cookie flags in exposed mode
- [x] TLS required for exposed mode
- [x] Session security varies by network tier — see [SECURITY.md](../security/SECURITY.md) for cookie configuration per tier (local/VPN/exposed)
- [x] Configurable session timeouts (absolute, idle, renewal) per NIST SP 800-63B
- [x] "Sign Out Everywhere" terminates all sessions + sends re-auth code (NIST Section 4.2)
- [x] Session anomaly detection (IP/UA change) per OWASP Session Management Cheat Sheet
- [x] Re-authentication after risk events (password change, account recovery) per OWASP
- [x] Re-auth code rate limiting (3 per user per day)
- [x] Device-centric session view for user and admin consoles

Per RFC 8628:

- [x] Base-20 character set for user-facing codes (no ambiguous characters)
- [x] High-entropy internal device codes (256 bits)
- [x] Rate-limiting on user code verification (Section 5.1)
- [x] Short user code lifetime (15 minutes, Section 5.4)
- [x] Device info displayed during approval (Section 5.3)
- [x] Polling with exponential backoff on timeout

## Database Tables

Full DDL is in [DATABASE.md](DATABASE.md) — User & Authentication Domain section:

- `users` — Core identity table
- `user_passkeys` — WebAuthn credential storage
- `user_totp` — TOTP second factor
- `user_capabilities` — Per-user capability overrides
- `user_library_access` — Per-user per-library grants
- `user_sessions` — Active authentication sessions
- `api_keys` — Scoped integration tokens
- `invitations` — Invite code system (email-delivered, reusable, multi-code per email)
- `device_linking_codes` — RFC 8628 device linking (short codes for constrained-input devices)
- `reauth_codes` — Re-authentication codes (account recovery, "Sign Out Everywhere", compromised account)
- `streaming_policies` — Reusable streaming restriction templates

## Configuration

Auth configuration is stored in `server_config.auth` JSONB column. See [CONFIGURATION.md](../operations/CONFIGURATION.md) for the `AuthConfig` Rust struct and field semantics.

## Error Codes

Auth error codes are defined in [ERROR_HANDLING.md](ERROR_HANDLING.md):

| Code | HTTP | Description |
|---|---|---|
| `AUTH_001` | 401 | Passkey not found |
| `AUTH_002` | 401 | Invalid passkey signature |
| `AUTH_003` | 401 | TOTP verification failed |
| `AUTH_004` | 403 | Account locked |
| `AUTH_005` | 401 | Session expired |
| `AUTH_006` | 401 | Invalid credentials |
| `AUTH_007` | 403 | Insufficient capabilities |
| `AUTH_008` | 401 | API key invalid or revoked |
| `AUTH_009` | 401 | Invite code invalid or expired |
| `AUTH_010` | 401 | Invite code revoked |
| `AUTH_011` | 401 | Invite code use limit exceeded |
| `AUTH_012` | 429 | Too many failed attempts (rate limited) |
| `AUTH_013` | 400 | Device linking code expired |
| `AUTH_014` | 403 | Device linking denied by user |
| `AUTH_015` | 401 | Re-authentication code invalid or expired |
| `AUTH_016` | 429 | Too many re-auth code requests (rate limited) |
| `AUTH_023` | 428 | Device linking authorization pending |
| `AUTH_024` | 429 | Device linking polling interval must increase |

## Implementation Notes (Phase 4, Task 1)

### Password Hashing

AUTH.md specifies **Argon2id** (OWASP recommended) for password hashing. The initial implementation uses **PBKDF2-HMAC-SHA256 with 600,000 iterations via `ring::pbkdf2`** instead. Rationale:

- The `ring` crate is already in the workspace (TLS backend, HMAC signing, timing-safe comparisons)
- Adding `argon2` would introduce a new dependency for one function
- PBKDF2 with 600,000 iterations meets OWASP 2023 guidelines for PBKDF2-SHA256
- Migration path to Argon2id is straightforward: check hash prefix (`$argon2id$` vs hex-encoded PBKDF2) and verify accordingly
- This decision should be revisited before release if Argon2id is a hard requirement

### Session Token Generation

- 32 cryptographically random bytes via `rand` 0.9 (`OsRng`)
- Hex-encoded (64 chars) for the client-facing token
- SHA-256 hash stored in `user_sessions.token_hash` — raw token never stored
- Absolute timeout from `AuthConfig.session_absolute_timeout_days` applied at session creation

### SQL Queries

All auth service queries use **runtime `sqlx::query`** with `Row::get()` rather than compile-time `sqlx::query!` macros. This avoids requiring a running PostgreSQL instance with `DATABASE_URL` at build time. See BUILD_ORDER.md Phase 4 Task 1 for details.

### Auth Error Integration

`AuthError` (23 variants) integrates with the central `AppError` enum via `AppError::Auth(#[from] AuthError)`. The mapping function `auth_error_to_http()` in `server/src/error.rs` converts all 22 auth error codes to HTTP status codes per ERROR_HANDLING.md. The `Database` variant wraps `sqlx::Error` for internal DB failures.

### WebAuthn Crate

The server uses [webauthn-rs 0.6.3](../security/WEBAUTHN_DEPENDENCY_UPDATE.md) with default features disabled. The dependency review records the transitive RSA fix and the regression check for previously stored passkeys.

Uses `webauthn-rs` (by kanidm) — a mature, security-audited server-side Relying Party library. Originally `passkey-auth` was recommended during Task 1 (pure Rust, aligns with `ring`/`rustls` strategy), but research in Task 2 revealed that `passkey-auth` and `passkey-rs` are **client-side** libraries (implementing WebAuthn client/authenticator, not server-side Relying Party verification).

**Why `webauthn-rs`:**
- Server-side Relying Party implementation with safe, high-level API
- Security-audited by SUSE product security
- Supports all major authenticator types (YubiKey, TouchID, FaceID, Windows Hello, Android)
- Passkey flow API: `start_passkey_registration` → `finish_passkey_registration` → `start_passkey_authentication` → `finish_passkey_authentication`
- `danger-allow-state-serialisation` permits server-side ceremony state storage. `danger-credential-internals` provides access to credential metadata for persistence.
- `Webauthn` instance stored in `AppState`, constructed from `AuthConfig.rp_id` and `AuthConfig.rp_origin`

**Challenge state persistence:**
- General registration and authentication keep ceremony state in a transient in-memory `DashMap` keyed by challenge ID with a five-minute TTL. [Household management](../security/HOUSEHOLD_OWNER_SECURITY.md) uses its own database-backed challenges.
- Each challenge is single-use — consumed on `finish` and removed from the map
- Alternative DB storage considered but in-memory is sufficient for single-instance deployment; multi-instance would require a shared store (Redis/PG) — deferred to future horizontal scaling work

### Invite Code System (Task 3)

Invite code CRUD implements the admin-side operations from AUTH.md Invite Management endpoints. The user-side authentication flow (`POST /api/v1/auth/invite`) was already implemented in Task 1 via `authenticate_invite_code()`.

**Code generation:** `generate_invite_code()` uses `rand::rng()` with `random_range(0..20)` per character over the base-20 set `BCDFGHJKLMNPQRSTVWXZ`. Format: `mv_invite-` + 24 chars grouped as `XXXX-XXXX-XXXX-XXXX-XXXX-XXXX`. The `code_prefix` column stores the first 4 base-20 characters (after stripping prefix and dashes) for admin UI identification.

**Resend regenerates:** `resend_invitation()` generates a new code and updates `code_hash` + `code_prefix`, resetting `use_count` to 0. The original code is immediately invalidated. Rationale: only the SHA-256 hash is stored, so the original code cannot be retrieved.

**SMTP delivery deferred:** Both `create_invitation` and `resend_invitation` log an info message that SMTP is not yet configured. The full code is returned in the API response so admins can manually share it. Email delivery will be implemented when SMTP configuration is added (Phase 13).

**Revocation limitation:** `revoke_invitation` sets `is_revoked = true` but does not terminate existing sessions. AUTH.md specifies "all sessions from that code are terminated," but `user_sessions` lacks an `invitation_id` column. Full session termination on revocation requires a migration — deferred to a future enhancement.

### Session Management (Task 4)

Task 4 wires the `AuthenticatedUser` extractor to perform actual database-backed session validation against the `user_sessions` table. Prior to Task 4, the extractor extracted the token from cookie/Bearer header but returned a stub `Unauthorized` error.

**Session validation flow:**
1. Extract token from `Cookie: session=<token>` or `Authorization: Bearer <token>` (existing extraction logic from Phase 3)
2. Call `validate_session(pool, token)` which SHA-256 hashes the token, queries `user_sessions WHERE token_hash = $1 AND expires_at > now()`, then loads the user (must be `active`, not soft-deleted) and resolves capabilities
3. Check idle timeout via `is_idle_expired()` — compares `last_active_at` against configurable `session_idle_timeout_hours`; if expired, session is deleted and `AUTH_005` returned
4. Throttled `last_active_at` update — only writes to DB if 60+ seconds since last update, avoiding write amplification on every request

**Idle timeout:** `is_idle_expired()` checks `AuthConfig.session_idle_timeout_hours`. Local mode default is `None` (no idle timeout). Exposed mode default is 7 days. When a session is idle-expired, it is immediately deleted from `user_sessions`.

**Session cookies:** All authentication endpoints (`setup`, `auth_invite`, `auth_login`, `webauthn_finish`) now set a `Set-Cookie` header alongside the JSON response body. Cookie attributes per SECURITY.md tiered model:
- `session={token}; Path=/; HttpOnly; SameSite=Strict; Max-Age={absolute_timeout_seconds}`
- Exposed mode appends `; Secure`
- `Max-Age` derives from `AuthConfig.session_absolute_timeout_days` (90 days local, 30 days exposed)
- Logout endpoints (`auth_logout`, `auth_logout_all`) set `Max-Age=0` to clear the cookie

**Response type change:** Auth handlers that set cookies return `impl IntoResponse` instead of `Json<SessionResponse>`, allowing `Set-Cookie` header injection. The JSON body structure is unchanged.

**No new dependencies:** Cookie string built manually; no `axum-extra` cookie jar or `cookie` crate.

### Capability-Based Access Control (Task 5)

Task 5 implements the Capability Evaluation rules from the "Capability-Based Access Control" section above. Prior to Task 5, capability checks were done inline in handlers via `user.capabilities.iter().any(|c| c == "can_manage_users")` — duplicated across 4 invitation handlers.

**`check_capability()` centralized helper:** `service::check_capability(role, capabilities, required)` returns `Result<(), AuthError>`. Owner role short-circuits to `Ok(())`. Non-owner checks the capabilities list. Returns `AuthError::InsufficientCapabilities` with the required capability name. All 4 invitation handlers refactored to use this helper.

**Capability override CRUD:** `get_capability_overrides(pool, user_id)` reads explicit `user_capabilities` rows. `update_capabilities(pool, user_id, overrides, role)` validates all capability names against `ALL_CAPABILITIES`, then transactionally deletes existing overrides and inserts the new set. Owner role is read-only (always has all capabilities regardless of overrides).

**New API endpoints:**
- `GET /api/v1/auth/capabilities` — unauthenticated, returns all 12 capabilities with descriptions from `CAPABILITY_DESCRIPTIONS` static
- `GET /api/v1/users/{id}/capabilities` — requires `can_manage_users`, returns overrides + effective capabilities for a target user
- `PUT /api/v1/users/{id}/capabilities` — requires `can_manage_users`, replaces all overrides, returns updated state

**No new dependencies:** Capability CRUD uses existing `sqlx::query` and `PgPool::begin()` for transactions.

### Device Linking (Task 6)

Task 6 implements the RFC 8628 Device Authorization Grant flow from the "Device Linking (RFC 8628 Device Authorization Grant)" section above. Prior to Task 6, the three device endpoints (`POST /api/v1/device/code`, `POST /api/v1/device/token`, `POST /api/v1/device/verify`) were `todo!()` stubs with all routes, DTOs, and error variants already in place from Task 1.

**Device code flow:** The device (TV/console/mobile client) calls `POST /api/v1/device/code` with optional `device_id`, `client_name`, `client_platform`, and `client_version`. The server generates a `user_code` (8 base-20 chars, formatted as `XXXX-XXXX`) and a `device_code` (32 random bytes, hex-encoded, 256 bits). It returns `verification_uri` and `verification_uri_complete`; clients may use the latter for QR/NFC handoff but must still display the former and the code. The authenticated user first calls `GET /api/v1/device/verify?user_code=…` to review non-secret device metadata, then explicitly posts `{ "user_code": "…", "approve": true|false }`. The next compliant poll returns a session token after approval; a denial returns `AUTH_014` and ends polling.

**Device code hashed at rest:** The internal `device_code` is SHA-256 hashed before storage in `device_linking_codes.device_code`, consistent with the session token pattern. The raw code is sent to the device once in the initial response and never stored.

**User code lookup normalization:** The 8-char base-20 user code is stored raw (no dashes) in the database. User input has dashes stripped before lookup, so both `WDJBMJHT` and `WDJB-MJHT` match. Code generation uses the same `BASE20_CHARS` set as invite codes.

**Verification URI construction:** The canonical browser route is `/auth/link`. Device-code responses use the configured canonical public base URL plus `/auth/link`; exposed mode rejects code issuance until that base URL is configured and never uses an untrusted request `Host` header. Local mode falls back only to its configured local listener port. `verification_uri_complete` adds the formatted user code as `?code=…` for QR/NFC handoff, but the approval UI still displays the code and asks the user to confirm the device before granting it, as RFC 8628 recommends.

**Approval handoff:** If the browser reaches `/auth/link` without an authenticated Duskcue session, sign-in must preserve the pending code or `verification_uri_complete` return target. After sign-in, the browser returns to the approval screen, displays the device metadata and code, and requires an explicit approve or deny action; it must not silently grant the device.

**Explicit decisions and one-time consumption:** The device-linking row records either approval or denial. Approval and denial lock the pending row with `FOR UPDATE`, so concurrent browser actions cannot overwrite one another. Token exchange locks that same row, creates the session and deletes the linking code in one transaction, so concurrent polls cannot mint more than one session. Denied rows remain available for the device to receive `AUTH_014`; expired rows are deleted when observed.

**Polling enforcement:** `last_polled_at` and `poll_interval_seconds` are persisted with the linking request. A too-fast token poll updates the per-code interval by five seconds (up to 60 seconds), returns `AUTH_024` and a matching `Retry-After`, and does not create a session.

**Token exchange cleanup:** After a successful token exchange, the `device_linking_codes` row is deleted. This prevents the same device code from creating multiple sessions and serves as implicit cleanup. Expired codes are also cleaned on access (deleted when a poll finds an expired code).

**Session creation uses stored device metadata:** When the device polls and finds `is_approved = true`, a session is created for `approved_by_user_id` using the `device_id`, `client_name`, `client_platform`, `client_version`, `ip_address`, and `user_agent` stored from the original device code request.

**Web handoff:** `/auth/link` is an auth route rather than a dashboard route. An unauthenticated browser preserves its local-only `return_to=/auth/link?code=…` target through password, invite, or passkey sign-in, then returns to the review screen. The browser accepts both `code` and `user_code` query parameters, but does not submit either automatically; it loads the device metadata and requires an approve or deny click.

**`CreateDeviceCodeParams` struct:** Introduced to satisfy clippy `too_many_arguments` (8 params → 3), following the same pattern as `CreateInvitationParams` from Task 3.

**No new dependencies:** Device code generation uses existing `rand` 0.9 and `BASE20_CHARS`; hashing uses existing `sha256_hex`.

### Phase 16a Desktop/Mobile Auth Consumption

Phase 16a Task 4 adds client-side consumption of the existing auth/session APIs:

- Desktop exposes Tauri commands for per-server bearer-token write/read/clear through the OS keyring via the Rust `keyring` crate.
- Mobile uses `flutter_secure_storage` for the bearer token, cached user summary, saved server metadata, and stable `device_id`.
- Mobile sends `device_id`, `device_name`, `client_name = Duskcue Mobile`, `client_version`, and `client_platform` with password, invite, re-auth, WebAuthn finish, and device-linking requests.
- The server now accepts `device_id` on those DTOs and stores it in `user_sessions.device_id`; `device_linking_codes.device_id` is added by migration `20260630090000_add_device_id_to_device_linking.sql` so device-linking sessions retain the initiating device identifier.
- Device IDs are random opaque identifiers per local installation, not hardware, advertising, or household identifiers. They can select an opt-in remembered household profile only after account authentication; they are not credentials and cannot grant profile access by themselves. See [PROFILES_AND_AMBIENT_CHANNELS.md](PROFILES_AND_AMBIENT_CHANNELS.md) for the shared-TV policy and cache-invalidation requirement.
- Mobile clears secure local credentials and returns to auth on `401`/`authExpired`; `session_kicked` will call the same clear path when Phase 16a foreground SSE lands.
- Native passkey bodies are surfaced behind a Flutter method channel named `com.duskcue.mobile/passkeys`; Android Credential Manager and iOS AuthenticationServices implementations are the platform side of that channel.

**Phase 16a Task 11 account settings update:** `GET /api/v1/user/sessions` now includes the non-secret `device_id` in `SessionDetailResponse` so first-party clients can label the current device without guessing from name/platform strings. The Flutter settings screen uses that field to distinguish current-session sign-out from remote-session revocation. Passkey registration finish also accepts an optional `name` and preserves the caller-supplied display name instead of forcing every newly registered credential to `New Passkey`. Mobile settings consume the existing passkey list/delete endpoints for account maintenance and keep native registration behind the same platform-channel boundary described above.

### Phase 16d Auth/Session Conformance

Phase 16d Task 5 adds [auth/session conformance fixtures](../api/fixtures/auth/v1/manifest.json) and `scripts/verify-auth-conformance.mjs` for downstream desktop, mobile, TV, and console clients. The fixture pack covers device linking, passkey-capable login, fallback login, re-auth, logout, logout-all, session deletion, expired sessions, `session_kicked`, secure-storage policy, server/user switching, session revocation, account deletion, local-network/TLS validation failure, BOLA denial, stale platform IDs, stale deep links, expired re-auth codes, and denied device-linking flows.

These fixtures do not replace the server auth implementation. They define the client-facing conformance contract: clients must scope passkeys to the selected server origin, clear or preserve local state according to the documented session event, keep bearer tokens and signed media URLs out of plaintext stores/logs/diagnostics, and revalidate access before using platform-owned launcher or deep-link IDs.

### Re-Authentication Codes (Task 7)

Task 7 implements the "Sign Out Everywhere" + re-authentication code flow from the "Session Management → Account Recovery" section above. Prior to Task 7, `reauth` and `reauth_request` handlers were `todo!()` stubs with routes, DTOs (`ReauthRequest`, `ReauthCodeResponse`), and error variants (`ReauthCodeInvalid`, `ReauthRateLimited`) already in place from Task 1.

**Re-auth code format:** `mv_reauth-` prefix + 16 base-20 characters (~69 bits entropy), formatted as 4-char dash-separated groups (e.g., `mv_reauth-BCDK-MJHT-WDJB-NPQR`). Uses the same `BASE20_CHARS` set as invite and device codes.

**Code generation:** `generate_reauth_code()` uses `rand::rng()` with `random_range(0..20)` per character, same pattern as `generate_invite_code()` but with 16 chars instead of 24.

**Rate limiting:** `create_reauth_code()` queries `reauth_codes` for the user's codes created in the last 24 hours. If the count exceeds `AuthConfig.reauth_max_requests_per_user_per_day` (default 3), returns `AuthError::ReauthRateLimited` (AUTH_016, 429). This is application-level rate limiting (not governor-based) since the limit is per-user-per-day, not per-IP-per-minute.

**Single use:** `authenticate_reauth_code()` sets `is_used = true`, `used_at = now()`, and `resulting_session_id` after successful authentication. Subsequent attempts return `AuthError::ReauthCodeInvalid` (AUTH_015, 401). The `resulting_session_id` column links the re-auth code to the session it created, enabling future audit trails.

**Code hashed at rest:** SHA-256 hash stored in `reauth_codes.code_hash`; raw code never stored. `code_prefix` (first 4 base-20 chars after prefix) stored for admin identification. Same pattern as invite codes and session tokens.

**New endpoints:**
- `POST /api/v1/auth/reauth` — unauthenticated; accepts re-auth code + device info, validates, creates session, sets cookie
- `POST /api/v1/auth/reauth/request` — authenticated; generates a new re-auth code for the requesting user
- `POST /api/v1/user/sign-out-everywhere` — authenticated; revokes all sessions, generates re-auth code, clears session cookie. Returns count of revoked sessions + re-auth prefix/expiry
- `POST /api/v1/user/request-reauth` — authenticated; generates re-auth code without revoking existing sessions (for requesting a code proactively)

**SMTP delivery deferred:** `create_reauth_code()` logs an info message that SMTP is not yet implemented, consistent with invite code pattern from Task 3. The re-auth code prefix and expiry are returned in the API response for admin/user visibility.

**No new dependencies:** Re-auth code generation uses existing `rand` 0.9 and `BASE20_CHARS`; hashing uses existing `sha256_hex`. No new workspace dependencies added.

### `Require<C>` Capability Extractor (Task 11)

Task 11 replaces all remaining inline `check_capability()` calls with a trait-based generic extractor pattern. Prior to Task 11, handlers called `auth::service::check_capability()` directly, requiring manual extraction of `AuthenticatedUser` followed by a capability check — two separate steps with boilerplate in every handler.

**`RequiredCapability` trait:** Defined in `server/src/extractors.rs`. Has one associated constant `CAPABILITY: &'static str` that maps a zero-sized marker type to a capability name string. All 12 capabilities from `ALL_CAPABILITIES` have marker types: `CanManageServer`, `CanManageUsers`, `CanManageLibraries`, `CanViewAnalytics`, `CanManageScheduledTasks`, `CanTranscode`, `CanDownload`, `CanDeleteMedia`, `CanUseLiveTv`, `CanShareContent`, `CanRemoteControl`, `PlayMedia`.

**`Require<C: RequiredCapability>` generic extractor:** Implements `FromRequestParts<AppState>`. Extracts `AuthenticatedUser` from parts, then delegates to `auth::service::check_capability()`. On failure, rejects with the appropriate `AuthError`. On success, wraps the `AuthenticatedUser` in `Require<C>`, accessible via `auth.user`.

**`AdminOnly` preserved as type alias:** `pub type AdminOnly = Require<CanManageServer>` for backward compatibility and semantic clarity.

**Handler refactoring:** 6 auth handlers (`list_invitations`, `create_invitation`, `revoke_invitation`, `resend_invitation`, `get_user_capabilities`, `update_user_capabilities`) and 4 users handlers (`list_users`, `get_user`, `update_user`, `delete_user`) refactored from inline `check_capability()` to `Require<CanManageUsers>` extractor. The `auth` import was removed from `users/handlers.rs` entirely.

**Why extractors over middleware:** The `from_fn` middleware approach was considered but rejected due to the double-extraction problem (middleware extracts `AuthenticatedUser`, handler also needs it). Extractors avoid this by combining authentication + capability check in a single step that produces the `AuthenticatedUser` for the handler to use.

### Web session restoration — October 17, 2026

Local Docker evaluation exposed a stale cached account with an expired or missing session cookie. The web shell trusted `duskcue_user`, requested profiles, and presented every `401` as a retryable profile-loading failure. Server readiness and successful asset requests did not qualify this authenticated journey.

Both web and desktop startup now await the existing `GET /api/v1/user/sessions` validation before publishing a ready shell. Cached account details are display metadata and never establish authentication alone. A definitive `401` removes the current cached account and returns protected routes to Sign In without presenting an expected session-probe failure as a form-submission error. Actual credential-storage failures remain visible. Network or server failures retain cached details without authenticating the account. A later profile-loading `401` uses the existing revision- and origin-scoped session revalidation; a confirmed expiration returns to Sign In, while temporary profile failures remain retryable. Late failures cannot clear a newer account or selected server.

This adds one startup request and prevents stale account metadata from trapping users behind the profile gate. Reusing the existing auth and startup services preserves their credential, scope, and cleanup responsibilities. This follows [RFC 9110's `401` semantics](https://www.rfc-editor.org/rfc/rfc9110.html#name-401-unauthorized) and [OWASP's server-side session expiration guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#automatic-session-expiration), reviewed October 17, 2026. Client recovery does not replace server authorization.

Regression coverage includes browser startup validation ordering, valid and expired cached-cookie sessions, transient validation failures, stale account rejection before profile/catalog requests, and expiration during the profile retry action. The existing current-scope and late-result auth cases remain required.
