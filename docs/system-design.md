# System Design Package

## 1. Proposed zero-cost architecture

```mermaid
flowchart LR
  P[Patient PWA] -->|HTTPS / local HTTP for demo| API[Node.js + Express API]
  C[Caregiver Web App] --> API
  A[Admin Web App] --> API
  P <-->|cached shell + queued actions| IDB[(IndexedDB)]
  API --> DB[(MongoDB Atlas\nfree cluster)]
  API --> R[Rule-based recommendation engine]
  API --> L[Audit logger]
  P --> B[Browser features\nservice worker, local notifications\nwhere supported, optional speech synthesis]
```

### Components

| Component | Responsibility | Zero-cost implementation |
|---|---|---|
| React + Vite client | Role-specific views, games, accessible UI, sync status. | React, Vite, CSS/Tailwind optional. |
| Service worker/PWA | Cache app shell and reviewed static game content. | Workbox/Vite PWA plugin or native service worker. |
| IndexedDB | Store cached catalog, settings, and append-only offline action queue. | IndexedDB via a small wrapper such as `idb` (free) or native API. |
| Express API | Authentication, validation, authorization, CRUD, sync endpoints. | Node.js + Express. |
| MongoDB Atlas (free M0) | Persistent users, consent, links, catalog, sessions, reminders, audit logs. | Atlas free cluster shared by the team (sample data only). |
| Rule engine | Explainable non-clinical activity/level suggestion. | Pure JavaScript, configuration-driven rules. |

Use external services only if later approved; the baseline has no paid API, cloud database, SMS/email gateway, or dependency on speech recognition.

## 2. Data-flow diagrams

### Level 0 — context diagram

```mermaid
flowchart LR
  PAT[Patient] -->|plays games; views prompts; acts on reminders| SYS((Cognitive Gaming & Memory Assistance Platform))
  SYS -->|instructions; supportive suggestions; reminders| PAT
  CG[Caregiver] -->|profile, consent, links, content, reminders| SYS
  SYS -->|permitted activity summary and reminder state| CG
  ADM[Administrator] -->|catalog/user administration| SYS
  SYS -->|audit and administration status| ADM
```

### Level 1 — core processes and stores

```mermaid
flowchart TB
  PAT[Patient] --> P1[1. Identity & Consent Access]
  CG[Caregiver] --> P1
  ADM[Administrator] --> P1
  P1 <--> D1[(D1 Users, Profiles, Consent, Links)]
  PAT --> P2[2. Games & Session Capture]
  P2 <--> D2[(D2 Game Catalog & Sessions)]
  P2 --> P3[3. Explainable Personalization]
  D2 --> P3
  P3 --> PAT
  CG --> P4[4. Memory & Reminder Management]
  P4 <--> D3[(D3 Memories & Reminders)]
  D3 --> PAT
  CG --> P5[5. Caregiver Dashboard]
  D2 --> P5
  D3 --> P5
  D1 --> P5
  P5 --> CG
  P1 --> D4[(D4 Audit Log)]
  P4 --> D4
  P5 --> D4
```

### Level 2 — game session, personalization, and offline sync

```mermaid
flowchart TB
  U[Patient selects game] --> G1[2.1 Load reviewed game configuration]
  G1 --> G2[2.2 Run accessible game interaction]
  G2 --> G3[2.3 Calculate neutral session metrics]
  G3 --> Q[(IndexedDB offline queue)]
  Q -->|online| S1[2.4 Validate + authorize sync event]
  S1 -->|idempotency key checked| GS[(Game Sessions)]
  GS --> R1[3.1 Read recent sessions + preferences]
  R1 --> R2[3.2 Evaluate configured rule]
  R2 --> R3[3.3 Store suggestion with reason]
  R3 --> SR[(Suggestions)]
  SR --> U
  Q -->|offline| U
```

## 3. MongoDB model

Use references for ownership/cross-role relationships and embed small immutable snapshots/configuration where retrieval benefits. Object IDs below are illustrative. Always verify authorization from the authenticated user plus patient link/consent scope; do not rely on a client-provided `patientId` alone.

### 3.1 Collections and key indexes

| Collection | Purpose | Suggested indexes |
|---|---|---|
| `users` | Login identity and role. | unique `email`; `{ role: 1, status: 1 }` |
| `patientProfiles` | Preferences and minimal patient details. | unique `userId`; `{ caregiverIds: 1 }` optional derived index |
| `caregiverLinks` | Explicit many-to-many relationship and scope. | unique compound `{ patientId: 1, caregiverId: 1 }`; `{ caregiverId: 1, status: 1 }` |
| `consents` | Versioned consent/withdrawal records. | `{ patientId: 1, status: 1, capturedAt: -1 }` |
| `gameCatalog` | Reviewed game/item configuration. | unique `{ gameKey: 1, version: 1 }`; `{ status: 1 }` |
| `gameSessions` | Append-only game results. | unique `clientEventId`; `{ patientId: 1, endedAt: -1 }`; `{ patientId: 1, gameKey: 1, endedAt: -1 }` |
| `suggestions` | Explainable rule output and user response. | `{ patientId: 1, createdAt: -1 }` |
| `reminders` | In-app schedule and acknowledgement. | `{ patientId: 1, nextDueAt: 1, status: 1 }` |
| `memoryItems` | Familiar prompts/items metadata. | `{ patientId: 1, archivedAt: 1 }` |
| `auditLogs` | Security/accountability events. | `{ actorId: 1, createdAt: -1 }`; `{ patientId: 1, createdAt: -1 }` |

### 3.2 Example documents

```json
// users
{
  "_id": "ObjectId('...')",
  "email": "caregiver@example.test",
  "passwordHash": "argon2-or-bcrypt-hash-only",
  "role": "caregiver",
  "displayName": "Demo Caregiver",
  "status": "active",
  "createdAt": "2026-12-10T00:00:00.000Z",
  "updatedAt": "2026-12-10T00:00:00.000Z"
}
```

```json
// caregiverLinks — do not embed permissions only in the browser
{
  "_id": "ObjectId('...')",
  "patientId": "ObjectId('patient-user-or-profile-id')",
  "caregiverId": "ObjectId('caregiver-user-id')",
  "relationshipLabel": "family caregiver",
  "status": "active",
  "scope": ["dashboard", "reminders", "memoryItems"],
  "consentId": "ObjectId('...')",
  "grantedAt": "2026-12-10T00:00:00.000Z",
  "revokedAt": null
}
```

```json
// consents
{
  "patientId": "ObjectId('...')",
  "type": "caregiver-data-access",
  "status": "granted",
  "grantedBy": { "userId": "ObjectId('...')", "capacity": "patient-or-authorized-representative" },
  "scope": ["dashboard", "reminders", "memoryItems"],
  "consentTextVersion": "v1.0",
  "capturedAt": "2026-12-10T00:00:00.000Z",
  "withdrawnAt": null
}
```

```json
// gameSessions — append-only and idempotent for offline synchronization
{
  "clientEventId": "9a87f6f7-2c1a-4b07-9c07-uuid",
  "patientId": "ObjectId('...')",
  "gameKey": "picture-matching",
  "gameVersion": "1.0",
  "level": 1,
  "startedAt": "2026-12-10T10:00:00.000Z",
  "endedAt": "2026-12-10T10:03:12.000Z",
  "outcome": "completed",
  "metrics": { "attempts": 8, "correct": 4, "total": 4, "accuracy": 1, "hintsUsed": 1, "skips": 0, "durationSeconds": 192 },
  "source": "pwa",
  "syncedAt": "2026-12-10T10:05:00.000Z"
}
```

```json
// reminders
{
  "patientId": "ObjectId('...')",
  "title": "Drink water",
  "kind": "wellbeing",
  "instructions": "Please have a glass of water if you would like one.",
  "schedule": { "timezone": "Asia/Kolkata", "localTime": "10:00", "rrule": "FREQ=DAILY" },
  "nextDueAt": "2026-12-11T04:30:00.000Z",
  "status": "active",
  "lastAction": { "state": "acknowledged", "at": "2026-12-10T04:32:00.000Z" },
  "createdBy": "ObjectId('...')"
}
```

**Reminders as built** (`backend/src/lib/reminders.js`): the schedule is `time` + `timezone` plus either `days` (weekdays, 0 = Sunday) or one `date`, instead of an `rrule`. Whether a reminder is due is worked out when it is asked for, so there is no stored `nextDueAt` and no background job. The patient's answers are in `reminderevents`, one per reminder per local day (unique index), instead of `lastAction`. Changing the time starts the schedule again from that moment.

### 3.3 Relationship view

```mermaid
erDiagram
  USERS ||--o| PATIENT_PROFILES : has
  USERS ||--o{ CAREGIVER_LINKS : caregiver
  PATIENT_PROFILES ||--o{ CAREGIVER_LINKS : patient
  PATIENT_PROFILES ||--o{ CONSENTS : owns
  PATIENT_PROFILES ||--o{ GAME_SESSIONS : plays
  GAME_CATALOG ||--o{ GAME_SESSIONS : defines
  PATIENT_PROFILES ||--o{ SUGGESTIONS : receives
  PATIENT_PROFILES ||--o{ REMINDERS : receives
  PATIENT_PROFILES ||--o{ MEMORY_ITEMS : owns
  USERS ||--o{ AUDIT_LOGS : acts
```

## 4. API outline

All routes are versioned under `/api/v1`. Validate JSON with a schema library (for example Zod/Joi), authenticate before resource lookup where possible, and perform relationship/scope checks on every patient resource.

| Method | Route | Roles | Purpose |
|---|---|---|---|
| POST | `/auth/register` | public (demo policy) | Create account; production policy may restrict this. |
| POST | `/auth/login` | public | Start secure authenticated session/token flow. |
| POST | `/auth/logout` | authenticated | End session/revoke refresh token where applicable. |
| GET/PATCH | `/me` | authenticated | Read/update safe own-account preferences. |
| POST | `/patients` | caregiver/admin per policy | Create profile with required consent record. |
| GET/PATCH | `/patients/:patientId` | patient self; linked caregiver scoped; admin limited | Read/update permitted profile fields. |
| POST | `/patients/:patientId/consents` | authorized policy | Grant/withdraw consent; creates immutable record. |
| POST | `/patients/:patientId/caregiver-links` | authorized policy | Create or invite link. |
| PATCH | `/caregiver-links/:id` | authorized participants/admin policy | Accept, revoke, or change approved scope. Built as `/patients/:id/sharing/...` and `/patients/join`, with one-time codes. The `caregiverlinks` record also holds the consent, and access is all or nothing (no separate scopes). |
| GET | `/games` | authenticated | Return active reviewed catalog, localized if available. |
| POST | `/game-sessions/sync` | patient self / authorized client | Idempotently ingest one or batched offline events. |
| GET | `/patients/:patientId/game-sessions` | patient self; linked caregiver `dashboard` scope | Paginated neutral history. |
| GET | `/patients/:patientId/suggestions/current` | patient self; scoped caregiver | Latest suggestion + rule explanation. |
| POST | `/suggestions/:id/response` | patient self | Accept/dismiss/choose-other response. |
| CRUD | `/patients/:patientId/reminders` | patient self; caregiver `reminders` scope | Manage in-app reminders. |
| CRUD | `/patients/:patientId/memory-items` | patient self; caregiver `memoryItems` scope | Manage prompts. Built as `/patients/:id/memories`, with small photos kept in MongoDB for the demo; a real pilot needs reviewed file storage. |
| GET | `/patients/:patientId/dashboard` | linked caregiver `dashboard` scope | Summary only; must not generate clinical labels. |
| CRUD | `/admin/game-catalog` | admin | Version/review game content. |

### Standard API safeguards

- Return `401` for unauthenticated, `403` for authenticated-but-not-permitted, and avoid leaking existence of other patients.
- Use a unique `clientEventId` per offline event and a unique MongoDB index to make retries safe.
- Paginate list endpoints; set payload-size limits, especially before introducing media.
- Use UTC storage and explicit IANA timezone values for schedule calculation.
- Log security-relevant actions without logging passwords, tokens, or raw sensitive media.

## 5. Explainable personalization (not clinical AI)

The recommendation engine adjusts the next activity’s presentation or suggested level based on recent engagement. It does not assess cognition, diagnose any condition, or infer clinical change. Rules should be in versioned configuration and visible to the team.

| Rule ID | Conditions (example) | Action | Patient-facing reason |
|---|---|---|---|
| R-01 | Last 3 completed sessions: accuracy ≥80%, hints ≤1, no skips | Offer next level or one extra pair/item. | “You completed recent activities comfortably. Would you like to try one small extra step?” |
| R-02 | Two recent sessions: accuracy <50% or hints ≥3 | Suggest current/easier level and a break option. | “Let’s keep this one simple, or take a break. You can choose.” |
| R-03 | Two voluntary skips of same game in 7 days | Suggest another game type. | “Would you prefer a different activity today?” |
| R-04 | Session ended early | Offer resume or an easier activity later. | “You can continue later, or choose a shorter activity.” |
| R-05 | No activity for configurable period | Show optional gentle invitation. | “A short activity is available whenever you feel like it.” |

**As built** (`backend/src/lib/suggestion.js`, rule version 1):

- R-01 and R-02 look at sessions of the same game and level as the latest one, from the last 7 days.
- Picture Matching uses 60% and 30% instead of 80% and 50%, because turning over cards that do not match is a normal part of that game.
- The games have no skip button, so R-03 uses "Not today" on a suggestion instead: one is enough, and that game is not suggested again for 24 hours. If every game is turned down, nothing more is suggested.
- R-06 was added for when no other rule applies: the game played longest ago, with “Here is something a little different, if you feel like it.”
- Suggestions are worked out when asked for. Only the answers ("Try it" or "Not today") are stored, in `suggestionresponses`, with the rule and its version.

Original pseudocode:

```text
recent = latest completed/started sessions for patient, bounded to 7 days
if strong-comfort pattern then emit R-01
else if repeated-difficulty pattern then emit R-02
else if repeated-voluntary-skip pattern then emit R-03
else if recent early-exit then emit R-04
else if inactive threshold reached then emit R-05
else no suggestion

store ruleId, ruleVersion, inputsSummary, proposedGame/level, plainLanguageReason
never store a clinical label or make an inference beyond activity behavior
```

## 6. Offline/PWA data strategy

1. Cache static app shell, fonts/assets, and reviewed game configurations after first load.
2. Write every game completion, reminder action, and suggestion response to IndexedDB with `clientEventId`, local timestamp, operation, payload, and `syncState`.
3. When online/authenticated, submit queued events in order to `/game-sessions/sync` or the appropriate sync endpoint.
4. Server uses `clientEventId` uniqueness and returns accepted/rejected status. Client removes only accepted events; rejected events remain visible for review.
5. Prefer append-only events. For conflicting edits to reminders/memory items, use `updatedAt`/version and show a simple “newer change exists” prompt rather than silently overwriting.
6. Show a plain sync state: “Saved on this device,” “Syncing,” “Synced,” or “Needs attention.” Never imply a local action reached a caregiver when offline.

Built so far (`frontend/src/lib/offlineQueue.js`): finished games only. They are sent one by one to the normal `/patients/:id/game-sessions` route, which already ignores a repeated `clientEventId`, so there is no separate sync endpoint. A game the server refuses for good (invalid, or the profile is deleted or no longer shared) is dropped. The app shell is not cached, and reminder and suggestion actions are not queued.

Do not promise background sync or local notifications on every browser/device; feature-detect and provide in-app fallback.

## 7. Security and privacy design checklist

| Area | Baseline control |
|---|---|
| Credentials | Hash passwords with Argon2id or bcrypt; never log/return hashes; short-lived access tokens or secure server sessions. |
| Authorization | Central middleware checks role + patient ownership/link status + consent scope for each resource. |
| Transport | Use HTTPS whenever not on localhost; secure cookies when using cookie sessions. |
| Input safety | Schema validation, allowlisted fields, Mongo query sanitization, payload limits, output encoding, helmet/CSP. |
| Abuse controls | Login rate limiting, generic sign-in errors, audit suspicious failures. |
| Data minimization | Store only fields needed for the demo; avoid medical records by default. |
| Consent | Versioned, withdrawable records; immediately deactivate links on withdrawal as policy requires. |
| Logs | Audit actor/action/target/time/outcome; redact tokens and sensitive content. |
| Backup/demo | Use encrypted local device/storage practices where available; define retention and secure disposal before collecting real data. |
| Dependencies | Lock versions, run dependency audit, patch critical issues before demo. |

## 8. Suggested repository layout

```text
project/
  frontend/
    src/features/{auth,games,reminders,memory,dashboard,accessibility}/
    src/lib/{api,db,offline,i18n}/
    src/sw/
  backend/
    src/{routes,controllers,services,models,middleware,rules,validators}/
    tests/
  shared/
    game-config/
    types/
  docs/
    SRS.md
    system-design.md
    consent-draft.md
```

## 9. MVP completion definition

The MVP is ready for a capstone/SIH demo when a seeded caregiver can create/link a test patient through consent flow; the patient can complete all three games; sessions persist offline and sync idempotently; the caregiver sees only linked test data; reminders and memory prompts work in-app; a rule-based suggestion includes its reason; the patient interface passes agreed accessibility smoke checks; and all demo data can be reset safely.
