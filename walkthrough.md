# Security Summary

**Reviewed Files**: 29
**Issues Resolved**: 10

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Privilege Escalation via Invites | `firestore.rules`, `src/components/GroupsModal.tsx` | 162, 656, 276 | A group member granted only invite permission (`canInvite`) could create an invite granting full delete, edit, upload, and download privileges to another account. | High | Fixed | Added `canDelegatePermissions()` in Firestore rules to enforce that delegated permissions are a subset of the inviter's own permissions, and disabled/clamped unowned privilege toggles in `GroupsModal.tsx`. |
| Stale Invite & Post-Kick Rejoin | `firestore.rules`, `src/lib/groupSync.ts`, `src/components/GroupsModal.tsx` | 737, 495, 535, 257 | Pending invites remained redeemable after the inviter was removed, lost `canInvite`, after a member was kicked while duplicate invites existed, or after group deletion. | High | Fixed | Enforced active-inviter and group-existence validation in `firestore.rules`; purged all pending invites for a kicked user in `kickGroupMember`, prevented duplicate pending invites in `GroupsModal.tsx`, deleted declined invites immediately, and purged residual invites on group deletion. |
| Cross-Video Chunk Injection & Chunk Integrity | `firestore.rules`, `src/lib/groupSync.ts` | 480, 864, 1322 | Upload-only members could target arbitrary chunk IDs or non-owned videos, and incomplete or reordered chunk downloads could assemble silently. | Medium | Fixed | Restricted chunk writes in rules to canonical IDs (`0..59`) strictly under `chunkCount` by the uploader/editor/owner, and verified contiguous `0..N-1` chunk count and sequence in `downloadGroupVideoBlob`. |
| Unprotected Local Plaintext & Signed-Out Caches | `src/utils/videoDb.ts`, `src/lib/groupSync.ts`, `src/utils/storage.ts`, `src/contexts/FirebaseContext.tsx`, `src/App.tsx` | 126, 1285, 162, 166, 508 | Decrypted group video blobs stayed cached in IndexedDB even when `canDownload` was disabled, and personal synced caches in `localStorage` remained on shared devices after explicit sign-out. | Medium | Fixed | Enforced `cacheLocally: canDownload` across group playback/upload, restricted player controls/links when download is off, and purged group IndexedDB/memory caches plus personal `localStorage` sync caches on sign-out, lock, kick, and permission downgrade. |
| Weak Local PIN Hashing & No Guess Cooldowns | `src/utils/storage.ts`, `src/components/OwnerSettingsModal.tsx`, `src/components/GroupsModal.tsx`, `src/App.tsx` | 196, 97, 302, 1002 | Author PINs used fast unsalted SHA-256 and password/PIN unlock prompts had no interactive retry backoff against repeated manual guessing. | Medium | Fixed | Upgraded PIN storage to salted `PBKDF2-SHA256` (100,000 iterations) with automatic transparent migration from legacy hashes and added escalating retry cooldowns after 5 failed guesses on PIN unlock, group unlock, and invite acceptance. |
| Untrusted Metadata, Hydrated URLs & Filenames | `src/lib/groupSync.ts`, `src/lib/firestoreSync.ts`, `src/utils/storage.ts`, `src/components/VideoThumbnail.tsx`, `src/components/VideoPlayerModal.tsx` | 76, 58, 68, 29, 181 | Untrusted `videoUrl`/`publicUrl`, external thumbnail beacons, non-video MIME types, or unsafe path characters could persist in decrypted group payloads, cloud snapshots, or cached `localStorage` entries. | Medium | Fixed | Applied `isSafeHttpUrl` allowlisting on reads and storage hydration, restricted thumbnails to raster data URLs or YouTube previews, locked MIME types to `video/*`, sanitized download filenames, and set strict `referrerPolicy` on player embeds. |
| Malformed Group/Invite Handles | `firestore.rules`, `src/lib/groupSync.ts` | 372, 418, 420 | Group member and invite records checked handle string lengths without enforcing allowed handle character rules. | Low | Fixed | Enforced `isValidHandleId(handle.lower())` across `isValidGroupMember` and `isValidGroupInvite` in `firestore.rules` and sanitized alphanumeric fallback handles in `groupSync.ts`. |
| Missing HTTP Security Headers & Dotfile Protection | `server.ts` | 27, 52 | Express responses lacked baseline browser hardening headers and explicit `dotfiles: 'ignore'` static serving configuration. | Low | Fixed | Added `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin-allow-popups` (preserving Google Sign-In popups and iframe preview), production `HSTS`, and `dotfiles: 'ignore'`. |
| Unbounded Batch Titles & Tags Input | `src/components/VideoFormModal.tsx` | 364, 393, 756 | Batch file titles and individual tag strings lacked client-side length clamping before submission. | Low | Fixed | Added `maxLength={140}` on batch title inputs and clamped batch titles (`140`), captions (`2000`), and tags (`40`) before saving. |
| Stale Invite Form Permission Carryover | `src/components/GroupsModal.tsx` | 148 | Selected invite privilege toggles persisted when switching between different active groups in the groups modal. | Low | Fixed | Reset `invitePermissions` back to `DEFAULT_MEMBER_PERMISSIONS` whenever `activeGroupId` changes. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Client-Side Group Encryption | `src/utils/groupCrypto.ts` | Derives per-group AES-256-GCM keys locally using PBKDF2-SHA256 (150,000 iterations, random 16-byte salt) and checks passwords via an encrypted `keyCheck` token without storing passwords on the server. |
| Database Access Boundaries | `firestore.rules` | Enforces global default-deny; requires verified Google sign-in (`email_verified == true`) and active group ownership or membership before reading group docs, metadata, or chunks; disables listing on `/users`, `/handles`, and `/groups`. |
| Handle Directory Privacy | `firestore.rules`, `src/lib/groupSync.ts` | Enforces lowercase uniqueness (`data.handle.lower() == handleId`) and ownership binding (`uid == request.auth.uid`) on `/handles/{handleId}` and forbids collection `list` scraping. |
| DOM Rendering & Sinks | `src/` | Verified zero uses of `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`, `document.write`, or `window.open` across all frontend modules; all user strings render as React text nodes. |
| Dependencies | `package.json`, `bun.lock` | `bun audit` reported 0 vulnerabilities in runtime production dependencies (3 moderate advisories exist only inside dev-time tooling `glob`/`minimatch` via `eslint` and `vite-plugin-pwa`). |

## PoC Verification

### 1. Invite Privilege Escalation
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Role Delegation Boundary |
| Impact | High |
| Affected File | `firestore.rules:162`, `firestore.rules:660`, `src/components/GroupsModal.tsx:276` |
| Test Scenario | A group member with only `{ canInvite: true, canDelete: false, canDownload: false }` sends a forged `setDoc` invite granting `{ canDelete: true, canDownload: true, canEdit: true, canUpload: true }`. |

#### How It Was Fixed
Added `canDelegatePermissions(groupId, targetPerms)` in `firestore.rules` and disabled/clamped unowned privilege toggles in `GroupsModal.tsx`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Inviter submits invite payload to `/invites/{inviteId}` | Enters `allow create` rule |
| 2 | `firestore.rules:660` calls `canDelegatePermissions(incoming().groupId, incoming().permissions)` | Evaluates `(!targetPerms.canDelete \|\| memberPermissions(groupId).canDelete == true)` |
| 3 | Since `memberPermissions(groupId).canDelete` is `false`, rule evaluates to `false` | **Handled Safely (Denied by Firestore Rules)** |

#### Conclusion
**Fix Verified** — A member cannot delegate permissions they do not possess.

---

### 2. Stale / Post-Kick Invite Acceptance
#### Summary
| Field | Value |
|---|---|
| Issue Type | Incomplete Membership & Invite Lifecycle Cleanup |
| Impact | High |
| Affected File | `firestore.rules:740-757`, `src/lib/groupSync.ts:495-525`, `src/lib/groupSync.ts:535-560` |
| Test Scenario | A kicked member or user invited by a removed member attempts to accept an earlier `pending` invite to rejoin the group. |

#### How It Was Fixed
`firestore.rules` verifies active group existence and active inviter authority (`owner` or active member with `canInvite`), while `kickGroupMember` queries and deletes any residual invites targeting the kicked user and `GroupsModal.tsx` prevents duplicate pending invites.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Creator kicks member via `kickGroupMember(groupId, memberUid, ownerId)` | Deletes member record, `groupRefs`, and queries/deletes pending `invites` where `toUid == memberUid` |
| 2 | If a non-owner inviter was removed instead and an old invite remained, removed user attempts batch accept | Hits `firestore.rules:750-754` |
| 3 | Rule confirms neither `fromUid == ownerId` nor active `canInvite == true` holds | **Handled Safely (Denied by Firestore Rules)** |

#### Conclusion
**Fix Verified** — Kicked users and users from removed inviters or deleted groups cannot rejoin with stale invitations.

---

### 3. Weak Local Author PIN Storage & Repeated Password Guessing
#### Summary
| Field | Value |
|---|---|
| Issue Type | Fast Unsalted Credential Digest & Unthrottled Interactive Prompts |
| Impact | Medium |
| Affected File | `src/utils/storage.ts:196-267`, `src/components/OwnerSettingsModal.tsx:97-130`, `src/App.tsx:1002-1035` |
| Test Scenario | Someone extracts `ownerPinHash` from `localStorage` to precompute/brute-force a 4-digit PIN, or repeatedly tests wrong passwords/PINs in the UI dialogs. |

#### How It Was Fixed
Upgraded `hashPin`/`verifyPin` to salted `PBKDF2-SHA256` (`100,000` iterations, 16-byte random salt, constant-time byte compare) with seamless upgrade for legacy SHA-256 hashes upon unlock, and added 15s+ escalating cooldown locks after 5 consecutive wrong guesses.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Author sets or unlocks PIN in `OwnerSettingsModal.tsx` | Derives 256-bit key via `crypto.subtle.deriveBits('PBKDF2', ...)` with random 16-byte salt |
| 2 | Legacy hash entered on first unlock after upgrade | `verifyPin` accepts legacy digest once and immediately persists `pbkdf2_v1:...` replacement |
| 3 | Attacker submits 5 incorrect PINs or group passwords | `failedAttempts >= 5` activates `lockedUntil` cooldown before allowing further attempts |

#### Conclusion
**Fix Verified** — Stored local PIN hashes resist fast precomputed/dictionary lookup and UI password/PIN prompts enforce exponential backoff.

---

### 4. Residual Cloud & Decrypted Media Caches on Shared Devices
#### Summary
| Field | Value |
|---|---|
| Issue Type | Residual Sensitive Data in Browser Storage |
| Impact | Medium |
| Affected File | `src/utils/storage.ts:162-186`, `src/contexts/FirebaseContext.tsx:164-175`, `src/utils/videoDb.ts:126` |
| Test Scenario | A user signs out on a shared browser or loses `canDownload` permission in a group while previously cached videos and synced metadata remain in IndexedDB or `localStorage`. |

#### How It Was Fixed
Enforced `cacheLocally: canDownload` for group media, purged `group_*` IndexedDB/thumbnail caches on lock/kick/leave/revocation, and cleared `kadr_cloud_*` `localStorage` sync caches alongside group caches inside `signOutUser()`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | User clicks sign-out (`signOutUser` in `FirebaseContext.tsx:164`) | Captures `uid`, runs `clearUserCloudCaches(uid)`, `clearThumbMemoryCache('group_')`, and `purgeGroupVideoCaches()` |
| 2 | Group member without `canDownload` plays or uploads video | `cacheLocally` evaluates `false`; IndexedDB `saveVideoBlob` is bypassed |
| 3 | Signed-out or downgraded browser storage is inspected | Contains no synced user queue/history keys or decrypted group media blobs |

#### Conclusion
**Fix Verified** — Explicit sign-out and group revocation scrub synced metadata and decrypted video caches from browser persistence while preserving offline support for active sessions.

---

### 5. Unsafe Decrypted / Hydrated URLs, MIME Types & Filenames
#### Summary
| Field | Value |
|---|---|
| Issue Type | Untrusted URI, Content-Type & Filename Handling |
| Impact | Medium |
| Affected File | `src/lib/groupSync.ts:76-101`, `src/lib/firestoreSync.ts:58-75`, `src/utils/storage.ts:68-120`, `src/components/VideoThumbnail.tsx:29` |
| Test Scenario | Corrupted or malicious decrypted group payloads or tampered cache records contain `javascript:` URLs, non-raster thumbnails, `text/html` MIME types, or traversal filenames. |

#### How It Was Fixed
Applied strict `isSafeHttpUrl` checks, raster-image/YouTube thumbnail allowlisting, `video/*` MIME allowlisting, control/path character filename stripping, and HTTP security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy`, `COOP`).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Personal or group video records enter from Firestore, group decryption, or `localStorage` | Routed through `hydrateVideos`, `subscribeToCloudVideos`, or `subscribeToGroupVideos` |
| 2 | Non-HTTP(S) URLs, invalid thumbnails, non-video MIMEs, and unsafe filename characters are stripped/dropped | Unsafe fields never enter React state or `<a download>`/`<video>` attributes |
| 3 | Express serves the SPA with `X-Content-Type-Options: nosniff` and `dotfiles: 'ignore'` | **Handled Safely** |

#### Conclusion
**Fix Verified** — Untrusted URLs, tracking image beacons, non-video MIME types, and unsafe filenames are rejected across both cloud and encrypted group paths.
