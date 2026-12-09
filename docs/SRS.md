# Software Requirements Specification (SRS)

## 1. Document control

| Field | Value |
|---|---|
| Project | AI-Based Cognitive Gaming and Memory Assistance Platform for Elderly Dementia Patients in NER |
| Version | 0.1 — editable project baseline |
| Intended audience | Capstone/SIH team, mentor, reviewers, usability advisers |
| Delivery target | Local-first web application; offline-ready features where feasible |
| Cost constraint | ₹0 recurring-cost target for development and demo |

## 2. Purpose and boundaries

The platform provides simple, supportive cognitive activities, familiar-memory prompts, in-app reminders, and a caregiver view of activity. It is designed to make activities easier to access and to help a caregiver coordinate them.

It is **not** a diagnostic, clinical monitoring, emergency, treatment, or dementia-progression prediction system. Scores, participation, and recommendations are engagement signals only. The application must show a short, clear disclaimer during onboarding and must not use language such as “diagnosis,” “cure,” “improves dementia,” or “decline detected.”

### 2.1 Reference-derived items vs proposed refinements

| Basis | Items |
|---|---|
| Informed by the supplied reference PDF | Patient, caregiver and admin roles; consent-based linking; cognitive games; memory/reminder assistance; game-session tracking; caregiver dashboard; privacy/accessibility; initial rule-based personalization; regional-language configuration concept. |
| Proposed for this project baseline | Six deliberately simple games; first three limited to MVP; React + Vite, Node.js + Express, MongoDB Atlas free cluster (changed after the first draft; sample data only); local/PWA-first deployment; IndexedDB sync queue; in-app reminders instead of paid messaging; transparent rule engine; defer advanced ML, speech recognition, cloud storage, and unvalidated language packs. |

The reference report is a guide, not a source to copy. Requirements below are implementation proposals and must be validated with advisers and users before a pilot.

## 3. Stakeholders and roles

| Role | Goal | Key permissions |
|---|---|---|
| Patient | Play activities, see familiar prompts and reminders, control basic preferences. | View/use own patient experience; pause or dismiss a suggestion; no access to caregiver/admin data. |
| Caregiver | Set up a patient profile with appropriate consent, manage prompts/reminders, review engagement. | Access only linked patients and only within granted consent scope. |
| Administrator | Manage non-clinical game/content catalog, user status, and audit review. | Administrative configuration; cannot bypass consent or view more data than needed. |
| Project team (development only) | Build/test the system. | Test data only; no production patient data without approval. |

## 4. Scope

### In scope (MVP)

- Account sign-in and role-based access for patient, caregiver, and administrator.
- Patient profile, preferences, consent record, and caregiver link workflow.
- Three games: Picture Matching, Identify the Object, Complete the Sequence.
- Session recording: completion, accuracy, time, hints, skips, selected level.
- Rule-based, explainable next-activity/difficulty suggestions.
- Caregiver dashboard for linked-patient activity summaries; no clinical interpretation.
- In-app reminders, memory prompts, and familiar-person/memory items (text/image metadata).
- Accessible high-contrast, large-target patient interface.
- PWA shell/cache and IndexedDB queue for selected offline actions where feasible.

### Later scope (only after MVP works)

- Sort the Objects, Remember the Pictures, Arrange Daily Activities.
- Locally validated language packs and translated content.
- Browser text-to-speech for instructions, after device/browser testing.
- Media upload/storage and robust background sync.

### Out of scope for this capstone baseline

- Diagnosis, medical advice, crisis/emergency response, clinician decisions, or outcome claims.
- Paid AI, SMS, email, push-notification, cloud hosting, managed database, or commercial game engine.
- Automatic speech recognition as a required feature.
- Public social features, leaderboards, multiplayer play, advertising, or data sale.

## 5. User journeys / use cases

| ID | Actor | Precondition | Main success flow | Result |
|---|---|---|---|---|
| UC-01 | Caregiver | Account exists | Creates patient profile → explains consent → records decision → configures preferences. | Patient profile is available only under consent settings. |
| UC-02 | Caregiver + patient/authorized representative | Profile exists | Sends/enters caregiver link request → authorized person accepts with scope. | Caregiver can access the linked patient. |
| UC-03 | Patient | Signed in/offline cached profile | Opens “Play” → chooses recommended or desired game → completes/stops activity. | Session is saved locally and synced when possible. |
| UC-04 | Patient | Reminder due | Opens reminder → marks done, snoozes, or dismisses. | Reminder state is stored; no external message is sent in MVP. |
| UC-05 | Caregiver | Consent/link valid | Opens dashboard → selects linked patient → views neutral activity summary and reminders. | Caregiver sees permitted information only. |
| UC-06 | Caregiver | Link valid | Creates a familiar-memory prompt or recurring reminder. | Content appears in patient experience at scheduled/selected time. |
| UC-07 | Administrator | Admin account | Adds/edits reviewed game content or disables a problematic item. | Catalog changes are audited. |
| UC-08 | Patient | A suggestion displayed | Reads/hears optional plain-language reason → accepts, declines, or chooses another activity. | Preference/response informs next non-clinical suggestion. |

## 6. Functional requirements

Priority: **Must** = required for MVP; **Should** = implement if capacity permits; **Could** = post-MVP.

| ID | Priority | Requirement | Acceptance criterion |
|---|---|---|---|
| FR-01 | Must | The system shall authenticate a user and enforce patient, caregiver, or admin role access. | A user cannot reach a route/API outside their role and permitted patient links. |
| FR-02 | Must | A caregiver shall create/update a minimal patient profile after capturing a consent decision. | Consent status, grantor, timestamp, scope, and withdrawal are stored. |
| FR-03 | Must | The system shall support caregiver–patient links with explicit status and scope. | Unlinked caregiver receives 403 for patient data. |
| FR-04 | Must | The patient UI shall offer Picture Matching. | A session records start/end, level, completion, attempts, matches, and hints. |
| FR-05 | Must | The patient UI shall offer Identify the Object. | Questions/options are presented in a large, touch-friendly form and results are recorded. |
| FR-06 | Must | The patient UI shall offer Complete the Sequence. | A chosen answer is checked against a configured sequence answer and result recorded. |
| FR-07 | Must | The system shall save a game session locally first when offline and sync it later. | A queued session retains a stable client event ID and is not duplicated on retry. |
| FR-08 | Must | The system shall generate a rule-based suggestion from recent activity. | The suggestion includes a rule ID and a plain-language reason; it can be declined. |
| FR-09 | Must | A caregiver shall view neutral summaries for a linked patient. | Dashboard shows dates, game/session counts, completion/accuracy trends, and reminder status; no diagnosis labels. |
| FR-10 | Must | The system shall allow authorized users to create/edit/archive in-app reminders. | Reminder supports title, local schedule, recurrence, state, and acknowledgement. |
| FR-11 | Must | The system shall display authorized memory prompts/items. | An item is visible only to its patient and permitted linked caregiver. |
| FR-12 | Must | The patient UI shall offer accessibility preferences. | Text size, high contrast, reduced motion, sound toggle, and language preference can be changed. |
| FR-13 | Should | The system shall cache the patient shell and reviewed game content as a PWA. | Previously visited core screens start without a network connection. |
| FR-14 | Should | The system shall display browser text-to-speech instructions when available and enabled. | Failure/unavailability falls back to text; no cloud TTS required. |
| FR-15 | Should | The system shall support language-pack keys and fallback text. | Missing translations fall back to English; no language is claimed supported until validated. |
| FR-16 | Should | The system shall permit consent withdrawal and caregiver unlinking. | Access ends promptly and withdrawal is audit-logged. |
| FR-17 | Must | The system shall record sensitive actions in an audit log. | Consent, login, link, view/export/delete request, reminder/memory update, and admin catalog edits are logged. |
| FR-18 | Could | The system shall offer three additional easy games. | Sorting, picture recall, and daily-activity ordering reuse the same session model. |

## 7. Game catalog and MVP

| # | Game | Implementation complexity | Main interaction | MVP status |
|---|---|---:|---|---|
| 1 | Picture Matching | Very low | Flip two large cards; find matching pair. | **MVP** |
| 2 | Identify the Object | Very low | Select one of 3–4 labeled choices for a familiar picture. | **MVP** |
| 3 | Complete the Sequence | Very low | Choose the missing item in a simple visual/picture sequence. | **MVP** |
| 4 | Sort the Objects | Low | Use large category buttons first; avoid drag/drop initially. | Phase 2 |
| 5 | Remember the Pictures | Low | View a small set, then identify what appeared. | Phase 2 |
| 6 | Arrange Daily Activities | Low | Tap items in a familiar routine order. | Phase 2 |

Game configuration must be content-driven JSON so the team can edit item sets without rewriting UI logic. Use only rights-cleared, original, or appropriately licensed assets. Avoid countdown pressure, harsh “wrong” language, leaderboards, and competitive scoring.

## 8. Non-functional requirements

| ID | Category | Requirement / measurable target |
|---|---|---|
| NFR-01 | Accessibility | Core patient flows are keyboard usable; touch targets aim for at least 44×44 CSS px; no action relies on color alone. |
| NFR-02 | Usability | Patient screens show one primary action at a time, plain words, large text, predictable back/home navigation, and optional instructions. |
| NFR-03 | Performance | On the local demo environment, a cached game screen should become interactive in ≤3 seconds under normal conditions. |
| NFR-04 | Reliability | Unsynced session/reminder actions remain in IndexedDB after refresh/restart; sync is idempotent. |
| NFR-05 | Privacy | Data minimization, consent-scoped access, least privilege, audit records, and deletion/retention workflow are implemented. |
| NFR-06 | Security | Password hashes only; authenticated HTTPS deployment if exposed beyond localhost; validation, rate limits, role/relationship authorization. |
| NFR-07 | Compatibility | Latest stable Chrome/Edge on laptop/tablet are primary demo targets; test at 320 px and tablet widths. |
| NFR-08 | Maintainability | Frontend games, API routes, rules, and database models are modular and documented. |
| NFR-09 | Localization readiness | UI text is externalized as translation keys; content includes locale and reviewed-by metadata. |
| NFR-10 | Cost | Normal development/demo operation uses free/open-source local tools and browser features. |

## 9. Consent, privacy, and safety requirements

- Use a clear consent screen before entering personal data. Record who granted it, their relationship/authority, scope, timestamp, version of the consent text, and any withdrawal.
- Confirm the appropriate legal/ethical process with the institution before using real patient data. Use synthetic/anonymized data during development and presentation unless approval exists.
- Keep only necessary data. Do not request diagnosis/stage/medical records for the MVP unless a reviewed purpose and consent basis are agreed.
- Explain caregiver visibility plainly. A caregiver sees only linked patient data permitted by the consent scope.
- Provide a way to withdraw access, request correction, and request export/deletion, subject to an agreed retention policy.
- Store timestamps with timezone; display them in the patient’s configured local timezone.
- Use supportive, non-judgmental language. The rules engine must never label a patient’s ability or health status.

## 10. Acceptance and test plan

| Test area | Example checks |
|---|---|
| Unit | Scoring, matching/sequence logic, rule thresholds, input validation, authorization helpers. |
| API/integration | Caregiver cannot read unlinked patient; withdrawn link blocks access; duplicate sync event only creates one session. |
| UI | Large button navigation, game completion/stop, reminder acknowledgement, preference changes, empty/error states. |
| Accessibility | Keyboard flow, visible focus, contrast, screen-reader labels, text zoom to 200%, reduced motion. |
| Offline | Start cached app offline; play game; inspect queued data; reconnect; confirm one server record per event. |
| Security | Password never returned; JWT/session expiry; invalid payload rejected; rate-limited login; audit event generated. |
| Usability review | Observe 3–5 representative users/advisers with a scripted prototype; record confusion points, not clinical outcomes. |
| Regression | Execute MVP smoke tests before each demo. |

## 11. Assumptions and open questions

| Type | Item | Owner / decision needed |
|---|---|---|
| Assumption | Demo will run on a local computer or local network; external deployment is not required. | Team |
| Assumption | A caregiver helps with account setup and content entry when needed. | Team + adviser |
| Open question | Which language(s) and dialect(s) should be piloted, and who will validate wording, imagery, and audio? | Local adviser/community reviewer |
| Open question | Who may grant consent for profiles in the intended pilot context? | Institution/mentor/legal/ethics contact |
| Open question | What is the approved retention/deletion period for demo or pilot data? | Mentor + institution |
| Open question | Are images stored only locally for the demo, or will a reviewed file-storage solution be needed? | Team |
| Open question | Does the SIH problem statement require a specific submission format or feature beyond this scoped MVP? | SIH coordinator/team |
| Risk | Offline sync conflicts and service-worker caching can be confusing. | Build simple append-only session events; clearly show sync status. |
| Risk | Real-user needs may differ from team assumptions. | Schedule early usability review; treat feedback as a change request. |

## 12. Twelve-week implementation plan

| Week | Outcome |
|---:|---|
| 1 | Confirm scope, advisers, consent wording needs, users, success measures, and language-validation plan. |
| 2 | Create user flows, low-fidelity accessible wireframes, content rules, data dictionary, and test-data policy. |
| 3 | Set up React/Vite, Express, MongoDB Atlas, lint/test tooling, authentication skeleton, and seeded data. |
| 4 | Implement roles, patient profile, consent records, caregiver link authorization, and audit logging. |
| 5 | Build Picture Matching plus session/event model and unit tests. |
| 6 | Build Identify the Object and Complete the Sequence; finalize reusable game-shell component. |
| 7 | Implement caregiver dashboard, summaries, memory prompts, and in-app reminders. |
| 8 | Implement explainable rule engine; review suggestions and wording with adviser. |
| 9 | Add PWA cache, IndexedDB queue, idempotent sync API, and offline test cases. |
| 10 | Accessibility pass, responsive refinement, translation-key setup, and optional browser TTS trial. |
| 11 | Security/privacy review, end-to-end tests, usability sessions, defect fixing, and demo-data reset process. |
| 12 | Final test/report/screenshots/video, deployment rehearsal, SIH pitch/demo script, and backlog for phase 2. |
