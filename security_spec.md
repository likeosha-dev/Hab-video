# Security Specification — Кадр Video Hub

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document under `/users/{userId}`, `/users/{userId}/settings/{settingId}`, and `/users/{userId}/videos/{videoId}` belongs exclusively to the verified Firebase Auth user whose `uid` equals `{userId}`.
2. **Parent Existence (Master Gate)**: A `VideoRecord` or `UserSettings` document cannot be created unless the parent `/users/{userId}` document exists and matches `request.auth.uid`.
3. **Zero PII in Firestore**: No email addresses, phone numbers, or passwords are stored in Firestore documents.
4. **Immutable Identity & Creation Time**: `uid`, `ownerId`, and `createdAt` cannot change after creation.
5. **Temporal Integrity**: `createdAt` (on create) and `updatedAt` (on create/update) must equal `request.time`.
6. **Strict Schema & Bounds**: Every write validates required/allowed keys (`hasAll` + `hasOnly`), types, string lengths, URL protocols (`https://` / `http://`), numeric bounds, and array limits (`tags.size() <= 8`).
7. **Action-Based Updates**: Updates explicitly allowlist changed fields via `affectedKeys().hasOnly(...)`.
8. **Scoped List Queries**: `allow list` on `/users/{userId}/videos` checks both `isOwner(userId)` and `resource.data.ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated read/write**: Request with `auth == null` reading `/users/alice/videos/v1`.
2. **Unverified email write**: Request with `auth.uid == 'alice'` and `email_verified == false` creating `/users/alice/videos/v1`.
3. **Cross-user access**: Request with `auth.uid == 'bob'` reading/listing `/users/alice/videos`.
4. **Identity spoofing on create**: `alice` creates `/users/alice/videos/v1` with `{ "ownerId": "bob", ... }`.
5. **Shadow/ghost field on create**: `alice` creates `/users/alice/videos/v1` with an extra `{ "isAdmin": true }`.
6. **Shadow/ghost field on update**: `alice` updates `/users/alice/videos/v1` changing `{ "ownerId": "bob" }` or adding `{ "role": "admin" }`.
7. **ID poisoning**: `alice` writes `/users/alice/videos/` with a document ID containing spaces, `$`, or length > 128 chars.
8. **Client timestamp forgery**: `alice` creates a video with `{ "createdAt": "2020-01-01T00:00:00Z" }` instead of server `request.time`.
9. **Oversized string / Denial of Wallet**: `alice` writes a video with a 5000-character `caption` or 1000-character `title`.
10. **Invalid platform/status enum**: `alice` writes `{ "platform": "youtube" }` or `{ "status": "deleted" }`.
11. **Array overflow / bad element type**: `alice` writes `{ "tags": ["a","b","c","d","e","f","g","h","i"] }` or `{ "tags": [123] }`.
12. **Unsafe URL scheme**: `alice` writes `{ "sourceType": "url", "videoUrl": "javascript:alert(1)" }`.
