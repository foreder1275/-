# YEMC Safety Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Identity & Privilege Invariant**: A non-bootstrap user can only create their own `/users/{uid}` document with `role == 'user'`, `status == 'pending'`, `rejectionReason == ''`, and `reviewedBy == ''`. Self-approval and self-promotion to `admin` are strictly impossible.
2. **Verified Email Invariant**: Every write operation and bootstrap-admin recognition requires `request.auth.token.email_verified == true`.
3. **PII Isolation Invariant**: `/users/{userId}` contains PII (`email`, `name`, `department`, `position`). `get` is restricted exclusively to `request.auth.uid == userId || isAdmin()`, and `list` is restricted exclusively to `isAdmin()`.
4. **Approval Gate Invariant**: Access to `/checklists/{checklistId}` and `/safetyDocs/{docId}` (`get`, `list`, `create`, `update`, `delete`) requires `isApprovedUser()`. Pending or rejected users receive `PERMISSION_DENIED`.
5. **Immutable & Server-Timestamp Invariant**: `uid`, `email`, `ownerUid`, `id`, `docType`, and `createdAt` cannot be modified after creation. `createdAt` (on create) and `updatedAt` (on create/update) must strictly equal `request.time`.
6. **Strict Schema & Bounds Invariant**: All keys must match the exact allowlist (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update). Every string and array enforces upper bounds matching `firebase-blueprint.json`. No raw base64 images or JSON blobs are stored in `/safetyDocs/{docId}`—only native Maps and bounded Lists.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Self-Admin Escalation on Create**: Non-bootstrap user creates `/users/{uid}` with `{ "role": "admin", "status": "approved" }`.
2. **Self-Approval on Create**: Non-bootstrap user creates `/users/{uid}` with `{ "role": "user", "status": "approved" }`.
3. **Self-Approval on Update**: Pending user updates `/users/{uid}` changing `{ "status": "approved" }`.
4. **Shadow/Ghost Field Injection**: User creates or updates `/users/{uid}`, `/checklists/{id}`, or `/safetyDocs/{id}` with an extra key `{ "isSuperAdmin": true }` or `{ "attachedPhotos": [...] }`.
5. **Email Spoofing Without Verification**: Unverified token (`email_verified: false`) with `email: "foreder127@gmail.com"` attempts to list `/users` or create an admin profile.
6. **Cross-User PII Snooping**: Approved regular user attempts `get` on another user's `/users/{otherUid}` or `list` on `/users`, or attempts to `get`/`list` another worker's `/safetyDocs/{otherDocId}`.
7. **Pending User Document Write**: User with `status: "pending"` attempts to create a document in `/checklists/{checklistId}` or `/safetyDocs/{docId}`.
8. **Document Ownership Hijack**: Approved user creates `/checklists/{id}` or `/safetyDocs/{id}` with `ownerUid: "someone-else"` or updates an existing document's `ownerUid` or `docType`.
9. **Client Timestamp Forgery**: User creates `/users/{uid}`, `/checklists/{id}`, or `/safetyDocs/{id}` with a fabricated `createdAt` or `updatedAt` != `request.time`.
10. **Path Variable ID Poisoning**: User attempts to write to `/checklists/` or `/safetyDocs/` with a 200-char or invalid-character ID (`"../../evil"`).
11. **Value & Size Poisoning**: User updates `/checklists/{id}` with a 5,000-char `memo`, or `/safetyDocs/{id}` with an unbounded `riskRows` list (50+ rows), invalid `docType`, invalid `approvalLine`, or oversized `title`/`summaryText`.
12. **Bootstrap Admin Lockout / Self-Delete**: An admin attempts to delete their own `/users/{uid}` document or demote the bootstrap admin account (`foreder127@gmail.com`).
