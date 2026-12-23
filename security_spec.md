# Postline Security Specification

## 1. Data Invariants
1. Every document across `users`, `channels`, `posts`, `queueSlots`, `mediaAssets`, `templates`, `campaigns`, and `publishLogs` belongs exclusively to its authenticated owner (`ownerId == request.auth.uid`).
2. User PII (`email`) in `/users/{userId}` is readable only by the owning user (`request.auth.uid == userId`).
3. Every `create` verifies `request.auth.token.email_verified == true`, exact key allowlists (`hasAll` + `hasOnly`), field types, string `.size()` limits, bounded arrays (`.size() <= 10`), and server-side timestamps (`createdAt == request.time`, `updatedAt == request.time`).
4. Every `update` invokes its `isValid[Entity](incoming())` helper, preserves immutable `ownerId` and `createdAt`, sets `updatedAt == request.time`, and enforces `affectedKeys().hasOnly(...)`.
5. `publishLogs` are append-only audit entries (no client `update`).
6. No blanket `allow list`: every `allow list` verifies `resource.data.ownerId == request.auth.uid`.

## 2. The Dirty Dozen Adversarial Payloads
1. Unauthenticated read of `/posts/post_1` -> DENIED
2. Cross-user `get` of `/users/{otherUid}` (PII leak attempt) -> DENIED
3. Blanket `list` on `/posts` without `where('ownerId', '==', uid)` -> DENIED
4. Creating a post with spoofed `ownerId` -> DENIED
5. Creating a post with injected shadow field (`isVerified: true`) -> DENIED
6. Creating a post with 10,000-character `content` (size exhaustion) -> DENIED
7. Creating a document with invalid ID (`../../evil` or 200-char ID) -> DENIED
8. Creating a post with client-forged `createdAt` timestamp -> DENIED
9. Updating a post's immutable `ownerId` or `createdAt` -> DENIED
10. Updating a post with `platforms` array containing 50 entries -> DENIED
11. Unverified email account attempting `create` on `/channels/{id}` -> DENIED
12. Updating an immutable `/publishLogs/{id}` entry -> DENIED
