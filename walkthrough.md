# Security Summary

**Reviewed Files**: 9 (notifications, Web Push backend, Service Worker, Firestore rules, and auth cleanup)
**Issues Resolved**: 7

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Arbitrary Push Payload Relay & Spam | `server.ts`, `src/utils/notifications.ts`, `src/lib/notificationsSync.ts`, `src/lib/groupSync.ts` | 200, 326, 200, 640 | `POST /api/push/send` trusted client-supplied free-form `title`, `body`, `tag`, and un-deduplicated `subscriptions` up to 100 entries per call (30 req/min), allowing spoofed or repeated notifications. | High | Fixed | Required strict `eventType` and `groupId`, composed all notification titles/bodies server-side with control/bidi character stripping, validated base64url push keys, deduplicated endpoints, enforced per-`(uid, endpoint)` 10s cooldowns and tighter rate limits, rejected cross-origin requests, and returned clean JSON `400` on malformed bodies. |
| Overbroad Push Subscription Read Access & URL Validation | `firestore.rules` | 597, 983 | Any non-uploading member could read/list other members' Web Push endpoints and encryption keys, and `endpoint` only checked `^https://.+` without domain or key-format restrictions. | High | Fixed | Restricted `list` and reading other users' subscriptions to the group owner or non-blocked members with `canUpload == true`; enforced an official browser push service domain allowlist and base64url key patterns in `isValidGroupPushSubscription`. |
| Cross-User Notification Spoofing & Blocked-Member Leakage | `firestore.rules` | 794 | Owners could send moderation notices to arbitrary UIDs outside their group, blocked members could still receive upload-start alerts (exposing titles), and upload notices could carry forged `reason`/`details`. | High | Fixed | Required existing membership for all admin moderation notices (compatible with atomic kick batches), excluded blocked members from `group_upload_started`, disallowed `reason`/`details` on upload notices, and disallowed `videoTitle` on admin notices. |
| Protocol-Relative Open Redirect & Unchecked Group Jump | `public/sw-notifications.js`, `src/utils/notifications.ts`, `src/App.tsx` | 27, 96, 1028 | URL check `startsWith('/')` permitted `//evil.example` redirects in `clients.openWindow`, and `KADR_OPEN_GROUP` accepted unvalidated `groupId` values. | Medium | Fixed | Blocked `//`, `/\`, and control characters via `sanitizeSafePath` / `sanitizeSafeRelativeUrl`, stripped control/bidi chars in the Service Worker, and validated `groupId` format plus membership in `groupRefsRef` before switching groups. |
| Residual Push Subscription & Seen IDs After Sign-Out | `src/contexts/FirebaseContext.tsx`, `src/utils/notifications.ts` | 170, 305, 413 | Signing out on a shared browser left the browser `PushSubscription` active and retained `kadr_seen_notifs_v1_<uid>` in `localStorage`. | Medium | Fixed | Added `unsubscribeDeviceFromWebPush()` and `clearSeenNotificationIds(uid)` and executed both inside `signOutUser()`. |
| Kicked Member Retained Push Subscription | `src/lib/groupSync.ts`, `src/lib/notificationsSync.ts` | 757, 155 | After being kicked, a member's push subscription document remained in the group's `pushSubscriptions` subcollection. | Low | Fixed | Added `removeMemberPushSubscriptions(groupId, memberUid)` invoked by the owner after dispatching the kick push notification (and on owner kicks without notify). |
| Excessive Device Fingerprinting | `src/lib/notificationsSync.ts` | 107 | Stored raw `navigator.userAgent` (up to 120 chars) inside group-readable push subscription documents. | Low | Fixed | Replaced raw user agent strings with a coarse platform label (`Android`, `iOS`, `Windows`, `macOS`, `Linux`, or `Browser`). |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| VAPID Private Key Boundary | `server.ts`, `.env.example` | `VAPID_PRIVATE_KEY` is read strictly from server-side `process.env` (with ephemeral preview fallback never logged or returned); only the public key is exposed via `GET /api/push/public-key`. |
| Route Authentication & Origin Check | `server.ts` | `POST /api/push/send` and `POST /api/push/test` require verified Firebase ID tokens (`email_verified == true`), reject cross-origin `Origin` headers, and set `Cache-Control: no-store`. |
| Push Endpoint Validation | `server.ts`, `firestore.rules` | Rejects non-HTTPS URLs, credentials, non-443 ports, raw IP literals, control chars, and non-official hosts (allowing only FCM, Mozilla, Windows WNS, and Apple push services). |
| Safe Rendering | `src/components/NotificationsModal.tsx`, `src/components/AdminNoticeModal.tsx`, `src/components/GroupsModal.tsx` | Verified zero `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `window.open` sinks; all titles, bodies, details, and admin reasons render via safe React text nodes. |
| Dependencies | `package.json`, `bun.lock` | `bun audit` confirmed 0 vulnerabilities in runtime packages (`web-push`, `firebase-admin`); 3 moderate advisories exist only in dev-time transitive tooling (`glob`/`minimatch`). |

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

### 2. Protocol-Relative Open Redirect in Service Worker
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unvalidated Navigation URL on Notification Click |
| Impact | Medium |
| Affected File | `public/sw-notifications.js:4-17, 74` |
| Test Scenario | Push payload contains `{ url: "//evil.example/phish", groupId: "../../bad" }`. |

#### How It Was Fixed
Added `sanitizeSafePath()` rejecting `//`, `/\`, and control characters (defaulting to `'/'`), and restricted `groupId` to `^[a-zA-Z0-9_-]{1,128}$` in both the Service Worker and `src/App.tsx`'s `message` listener (alongside membership verification).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Push event passes `parsed.url = "//evil.example/phish"` to `sanitizeSafePath()` | Fails `!trimmed.startsWith('//')` check, returns `'/'` |
| 2 | `parsed.groupId = "../../bad"` tested against `SAFE_GROUP_ID_PATTERN` | Fails regex, set to `null` |
| 3 | User clicks notification | Opens `'/'` only; never posts invalid `groupId` |

#### Conclusion
**Fix Verified** — Notification clicks cannot redirect to external origins or switch to unauthorized/malformed group IDs.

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
