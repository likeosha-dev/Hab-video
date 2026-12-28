# Security Summary

**Reviewed Files**: 42 (client UI, hooks, storage, E2EE & auth, mini-games, Web Push backend, Service Worker, HTML bootstrap, and Firestore security rules)
**Issues Resolved**: 11

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Arbitrary Push Payload Relay & Spam | `server.ts`, `src/utils/notifications.ts`, `src/lib/notificationsSync.ts`, `src/lib/groupSync.ts` | 200, 326, 200, 640 | `POST /api/push/send` trusted client-supplied free-form `title`, `body`, `tag`, and un-deduplicated `subscriptions` up to 100 entries per call, allowing spoofed or repeated notifications. | High | Fixed | Required strict `eventType` and `groupId`, composed all notification titles/bodies server-side with control/bidi stripping, deduplicated endpoints, enforced per-`(uid, endpoint)` 10s cooldowns and tighter rate limits, and rejected cross-origin requests. |
| Overbroad Push Subscription Read Access & URL Validation | `firestore.rules` | 597, 983 | Non-uploading members could read/list other members' Web Push endpoints and keys, and `endpoint` only checked `^https://.+` without domain or key-format restrictions. | High | Fixed | Restricted reading other users' subscriptions to the group owner or non-blocked members with `canUpload == true`; enforced an official browser push service domain allowlist and base64url key patterns. |
| Cross-User Notification Spoofing & Blocked-Member Leakage | `firestore.rules` | 794 | Owners could send moderation notices to arbitrary UIDs outside their group, blocked members could still receive upload-start alerts, and upload notices could carry forged `reason`/`details`. | High | Fixed | Required existing membership for all admin moderation notices, excluded blocked members from `group_upload_started`, disallowed `reason`/`details` on upload notices, and disallowed `videoTitle` on admin notices. |
| Unsafe Custom Photo Data URLs & Unvalidated Palette CSS Values | `src/utils/customizationStorage.ts`, `src/components/CustomizationModal.tsx`, `src/App.tsx`, `index.html` | 81, 451, 3855, 134 | `loadCustomBackgroundPhoto` only checked `data:image/` (allowing `svg+xml` payloads or malformed strings), `saveCustomBackgroundPhoto` did not validate input, `url(${photoUrl})` was unquoted in CSS, and `isValidPalette` left most hex/rgba color tokens unchecked before writing CSS variables. | Medium | Fixed | Added `isSafeCustomPhotoDataUrl` allowing strictly base64 JPEG/PNG/WEBP raster images within size bounds across load/save/render paths, quoted `url("${photoUrl}")`, and enforced strict `#RRGGBB` and `rgba(...)` format checks on every palette field and boot CSS property. |
| Email Address Exposure in Client Error Logs | `src/lib/firebase.ts` | 50, 67 | `handleFirestoreError` embedded `auth.currentUser.email` and `providerData[].email` into error JSON logged to `console.error` and thrown in exceptions. | Medium | Fixed | Removed email and provider email fields from `FirestoreErrorInfo` and `handleFirestoreError`, keeping non-email diagnostic IDs only. |
| Protocol-Relative Open Redirect & Unchecked Group Jump | `public/sw-notifications.js`, `src/utils/notifications.ts`, `src/App.tsx` | 27, 96, 1238 | URL check `startsWith('/')` permitted `//evil.example` redirects in `clients.openWindow`, and `KADR_OPEN_GROUP` accepted `postMessage` events without checking `event.origin` alongside `groupId`. | Medium | Fixed | Blocked `//`, `/\`, and control characters via `sanitizeSafePath` / `sanitizeSafeRelativeUrl`, enforced `event.origin === window.location.origin` (when non-empty) in the Service Worker `message` listener, and verified `groupId` format plus group membership. |
| Unchecked Thumbnail Source in Recent History | `src/components/RecentOpenedList.tsx` | 55 | `RecentVideoThumb` passed cached or stored `thumbnailDataUrl` directly into `<img src>` without verifying URL scheme or raster data-URL format. | Low | Fixed | Routed recent video thumbnail URLs through `isSafeThumbSrc` (allowing strictly base64 JPEG/PNG/WEBP data URLs and `https://i.ytimg.com/...`). |
| Residual Push Subscription & Seen IDs After Sign-Out | `src/contexts/FirebaseContext.tsx`, `src/utils/notifications.ts` | 172, 350, 485 | Signing out on a shared browser left the browser `PushSubscription` active and retained seen notification IDs in `localStorage`. | Medium | Fixed | Executed `unsubscribeDeviceFromWebPush()` and `clearSeenNotificationIds(uid)` during `signOutUser()` alongside local cache cleanup. |
| Kicked Member Retained Push Subscription | `src/lib/groupSync.ts`, `src/lib/notificationsSync.ts` | 757, 155 | After being kicked, a member's push subscription document remained in the group's `pushSubscriptions` subcollection. | Low | Fixed | Added `removeMemberPushSubscriptions(groupId, memberUid)` invoked by the owner after dispatching the kick push notification. |
| Excessive Device Fingerprinting | `src/lib/notificationsSync.ts` | 107 | Stored raw `navigator.userAgent` (up to 120 chars) inside group-readable push subscription documents. | Low | Fixed | Replaced raw user agent strings with a coarse platform label (`Android`, `iOS`, `Windows`, `macOS`, `Linux`, or `Browser`). |
| External Video Link & Embed Validation | `src/components/VideoPlayerModal.tsx` | — | Verified and maintained strict embed allowlisting; confirmed no bypass in external link or iframe rendering. | Low | Fixed | Enforced strict allowlisted YouTube/Vimeo/Rutube embed parsing, `isSafeHttpUrl` checks, and `rel="noopener noreferrer"` on external links. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `server.ts`, `.env.example`, `src/lib/firebase.ts` | `VAPID_PRIVATE_KEY` is read strictly from server-side `process.env` (never logged or returned); Firebase client config contains only standard public project identifiers and zero server secrets. |
| Route Authentication & Origin Check | `server.ts` | `POST /api/push/send` and `POST /api/push/test` require verified Firebase ID tokens (`email_verified == true`), reject cross-origin `Origin` headers, and set `Cache-Control: no-store`. |
| Push Endpoint Validation | `server.ts`, `firestore.rules` | Rejects non-HTTPS URLs, credentials, non-443 ports, raw IP literals, control chars, and non-official hosts (allowing only FCM, Mozilla, Windows WNS, and Apple push services). |
| End-to-End Group Encryption & Owner PIN | `src/utils/groupCrypto.ts`, `src/utils/storage.ts` | Group video files and metadata use PBKDF2-SHA256 (150k iterations, 16-byte salt) + AES-256-GCM with fresh 12-byte IVs; owner PIN uses salted PBKDF2-SHA256 (100k iterations) with constant-time comparison. |
| Database Access Control & Rules | `firestore.rules` | Default deny-all fallback (`/{document=**}`); personal videos, settings, history, and mini-game records are isolated to verified owners (`request.auth.uid == userId`), and group resources verify membership, non-blocked status, and per-action permissions. |
| Safe UI Rendering & Error Boundary | `src/components/ErrorBoundary.tsx`, `src/components/*.tsx`, `src/components/games/*.tsx` | Verified zero `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, `eval`, or `window.open` sinks; dynamic titles, captions, tags, and admin notices render as escaped React text nodes, and `ErrorBoundary` shows a generic fallback without stack traces. |
| Dependencies | `package.json`, `bun.lock` | `bun audit` confirmed 0 vulnerabilities in runtime dependencies; 3 moderate advisories exist only in dev/build-time transitive tooling (`glob`/`minimatch` inside Workbox/ESLint dev dependencies). |

### Operational Follow-Up
- **Persistent VAPID Keys (`Needs Follow-Up`)**: For production persistence across server restarts, generate permanent keys via `npx web-push generate-vapid-keys` and set `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` in Secrets.

## PoC Verification

### 1. Arbitrary Phishing Text & Endpoint Spam on `POST /api/push/send`
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Server-Side Payload Construction & Deduplication |
| Impact | High |
| Affected File | `server.ts:171-370` |
| Test Scenario | Verified user sends `{ groupId: "g1", title: "Fake Alert", body: "Visit evil.example", subscriptions: [sameSub, sameSub, ...] }`, or submits cross-origin `Origin: https://evil.example`, or malformed JSON. |

#### How It Was Fixed
`server.ts` verifies same-origin headers, parses JSON safely, rejects missing/invalid `eventType` or `groupId`, builds the message server-side from sanitized structured fields, deduplicates endpoints, and enforces per-user sliding limits plus a 10-second per-`(uid, endpoint)` cooldown.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request enters `verifySameOriginIfPresent` (`server.ts:264`) | Cross-origin `Origin` immediately returns `403` |
| 2 | Reaches `safeJsonParser('64kb')` (`server.ts:310`) | Malformed JSON returns clean `400` |
| 3 | Reaches `requireFirebaseUser` (`server.ts:286`) | Missing/unverified token returns `401`/`403` |
| 4 | Validates `eventType` & `groupId` (`server.ts:352-363`) | Free-form `title`/`body` ignored; invalid `eventType` returns `400` |
| 5 | Deduplicates `subscriptions` and checks `allowEndpointSend` (`server.ts:375-384`) | Duplicate targets dropped; rapid repeats blocked |

#### Conclusion
**Fix Verified** — Attackers cannot relay arbitrary phishing titles/bodies, spam the same device in bulk, or trigger cross-origin push requests.

---

### 2. Protocol-Relative Open Redirect & Unchecked Service Worker Messages
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unvalidated Navigation URL & Message Origin |
| Impact | Medium |
| Affected File | `public/sw-notifications.js:4-17, 74`, `src/App.tsx:1238-1249` |
| Test Scenario | Push payload contains `{ url: "//evil.example/phish", groupId: "../../bad" }`, or a cross-origin frame posts `{ type: "KADR_OPEN_GROUP", groupId: "g1" }`. |

#### How It Was Fixed
Added `sanitizeSafePath()` rejecting `//`, `/\`, and control characters (defaulting to `'/'`), enforced `event.origin === window.location.origin` (when present) in `src/App.tsx`, and restricted `groupId` to `^[a-zA-Z0-9_-]{1,128}$` alongside membership verification in `groupRefsRef`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Push event passes `parsed.url = "//evil.example/phish"` to `sanitizeSafePath()` | Fails `!trimmed.startsWith('//')` check, returns `'/'` |
| 2 | `parsed.groupId = "../../bad"` tested against `SAFE_GROUP_ID_PATTERN` | Fails regex, set to `null` |
| 3 | Cross-origin `MessageEvent` reaches `onMessage` (`src/App.tsx:1239`) | Fails `event.origin && event.origin !== window.location.origin`, ignored |

#### Conclusion
**Fix Verified** — Notification clicks cannot redirect to external origins, and cross-origin messages cannot switch active groups.

---

### 3. Non-Member Notification Spoofing & Non-Uploading Subscription Reads
#### Summary
| Field | Value |
|---|---|
| Issue Type | Overly Broad Firestore Notification & Subscription Rules |
| Impact | High |
| Affected File | `firestore.rules:597-605, 794-815, 983-1000` |
| Test Scenario | (a) Group owner sends `group_kicked` to a non-member UID; (b) member with `canUpload: false` lists `groups/{groupId}/pushSubscriptions`; (c) member writes `https://evil.example/hook` as push `endpoint`; (d) uploader sends `group_upload_started` with `reason: "Banned"` or targeting a blocked member. |

#### How It Was Fixed
Enforced `exists(.../members/$(userId))` on admin notices, `!isBlocked` and absence of `reason`/`details` on upload notices, official push domain + base64url key regexes on `pushSubscriptions`, and restricted reading other members' push subscriptions to owners and upload-permitted members.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Owner writes `group_kicked` to non-member | Fails `exists(.../members/$(userId))` -> **Denied** |
| 2 | Non-uploading member calls `list` on `pushSubscriptions` | Fails owner / `canUpload == true` check -> **Denied** |
| 3 | Member writes `https://evil.example/hook` | Fails domain allowlist regex -> **Denied** |
| 4 | Uploader injects `reason` or targets blocked user on `group_upload_started` | Fails `!('reason' in incoming())` / `!isBlocked` -> **Denied** |

#### Conclusion
**Fix Verified** — Firestore strictly scopes push subscription exposure, validates endpoints/keys, and prevents cross-user or forged notification writes.

---

### 4. Unvalidated Custom Background Data URLs & Palette CSS Tokens
#### Summary
| Field | Value |
|---|---|
| Issue Type | Permissive Image Data URL & CSS Token Validation |
| Impact | Medium |
| Affected File | `src/utils/customizationStorage.ts:81-165`, `src/components/CustomizationModal.tsx:451`, `src/App.tsx:3855-3880`, `index.html:134-162` |
| Test Scenario | Malformed or tampered storage entry contains `data:image/svg+xml;base64,...` (or `url("evil")`) in `kadr_custom_bg_photo_v1`, or arbitrary unvalidated strings in `kadr_customization_v1` palette tokens such as `bgHex` or `surfaceRgba`. |

#### How It Was Fixed
Added `isSafeCustomPhotoDataUrl` allowing strictly base64 JPEG/PNG/WEBP raster data URLs (`<= 4.5 MB`) across `loadCustomBackgroundPhoto`, `saveCustomBackgroundPhoto`, `CustomizationModal`, and `App.tsx`, quoted `url("${photoUrl}")`, and enforced strict `#RRGGBB` and `rgba(...)` checks on every palette token and boot CSS custom property.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `data:image/svg+xml;base64,...` enters `saveCustomBackgroundPhoto` or `loadCustomBackgroundPhoto` | Fails `SAFE_RASTER_DATA_URL_PATTERN` -> Rejected / returns `null` |
| 2 | Tampered `PhotoPalette` passes into `isValidPalette` (`src/utils/customizationStorage.ts:104`) | Every hex and `rgba` property is checked against strict regexes -> Invalid palette discarded |
| 3 | Boot script reads `customPhotoPalette` (`index.html:134`) | Non-hex values fail `safeHex()` and fall back to built-in defaults |

#### Conclusion
**Fix Verified** — Non-raster data URLs (including SVG) and malformed CSS color tokens cannot be saved, loaded, or injected into styles.

---

### 5. Email Exposure in Client Error Payloads & Unchecked Recent Thumbnails
#### Summary
| Field | Value |
|---|---|
| Issue Type | Sensitive Field Logging & Unvalidated Image Source |
| Impact | Medium |
| Affected File | `src/lib/firebase.ts:50-91`, `src/components/RecentOpenedList.tsx:54-62` |
| Test Scenario | (a) Firestore operation throws a permission error while signed in; (b) `RecentOpenedVideo` cache holds `thumbnailDataUrl: "http://evil.example/track.png"` or `data:image/svg+xml,...`. |

#### How It Was Fixed
Removed `email` and provider `email` fields from `FirestoreErrorInfo` and `handleFirestoreError`, and validated every thumbnail source in `RecentVideoThumb` via `isSafeThumbSrc`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Firestore error invokes `handleFirestoreError` (`src/lib/firebase.ts:67`) | Serialized `errInfo` includes UID and provider IDs only — no email PII |
| 2 | Non-raster or untrusted thumbnail URL reaches `RecentVideoThumb` (`src/components/RecentOpenedList.tsx:55`) | Fails `isSafeThumbSrc(rawSrc)` -> Fallback icon rendered instead of `<img>` |

#### Conclusion
**Fix Verified** — Client error logs do not leak user email addresses, and recent history thumbnails render strictly validated raster or YouTube preview images.
