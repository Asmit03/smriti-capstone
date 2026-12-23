# Use-case traceability

Maps each use case in [SRS.md](SRS.md) (UC-01 to UC-08) to the code that implements it today.

Status: **Built** = works end to end. **Partial** = the core works, with the gaps listed. **Not built** = designed only.

| UC | Use case | Status | API (`backend/src/routes`) | Screen (`frontend/src`) | Tests (`backend/tests`) | Gaps |
|---|---|---|---|---|---|---|
| UC-01 | Caregiver creates a patient profile, records consent, sets preferences | Partial | `patients.js`: `POST /patients`, `PATCH /patients/:id`, `DELETE /patients/:id`; `auth.js`: `POST /auth/register` (stores consent time and wording version), `PATCH /me` (preferences) | `features/patients/ManagePatientsPage.jsx`, `features/auth/SignupPage.jsx` | `patients.test.js`, `auth.test.js` | Consent is recorded once, at caregiver sign-up, not per patient profile. Text size, contrast and motion are set in `features/settings/SettingsPage.jsx`, per caregiver account and not per patient. Language cannot be chosen, and the sound choice is stored but there are no sounds yet (FR-12). |
| UC-02 | Caregiver link request accepted by the patient or representative | Not built | none | none | none | `PatientProfile.caregivers` is an array, so sharing is possible in the data model, but there is no invitation flow. Only the creator has access. |
| UC-03 | Patient opens Play, chooses a game, completes or stops it | Partial | `patients.js`: `POST /patients/:id/verify-pin`, `POST /patients/:id/game-sessions` (saved once per `clientEventId`) | `features/patients/WhoIsPlayingPage.jsx`, `features/games/GameChooserPage.jsx`, `GamePage.jsx`, `pictureMatching/`, `identifyObject/`, `completeSequence/` | `patients.test.js`, `games.test.js`, and `logic.test.js` in each game folder | The signed-in caregiver hands the device to the patient; there is no separate patient login. No offline cache or later sync. The three MVP games are playable; the other three in the catalog are not built. |
| UC-04 | Patient opens a reminder and marks it done, snoozes or dismisses it | Built | `reminders.js`: `GET /patients/:id/reminders`, `POST /patients/:id/reminders/:reminderId/action` (uses `lib/reminders.js`) | `features/reminders/DueReminders.jsx` on the game chooser | `reminders.test.js` | Shown only while the patient's game chooser is open; no sound or phone alert, and no offline queue. |
| UC-05 | Caregiver views a neutral activity summary and reminders for a linked patient | Built | `patients.js`: `GET /patients/:id/summary?tz=` (uses `lib/summary.js`), `GET /patients/:id/game-sessions` (history); `reminders.js`: `GET /patients/:id/reminders` | `features/dashboard/DashboardPage.jsx`, `features/activity/ActivityPage.jsx` | `games.test.js` (summary, time zone and history), `reminders.test.js` | Patients are "linked" only by creating them. |
| UC-06 | Caregiver creates a familiar-memory prompt or recurring reminder | Built | `reminders.js`: `POST /patients/:id/reminders`, `PUT` and `DELETE /patients/:id/reminders/:reminderId`; `memories.js`: `POST /patients/:id/memories`, `PUT` and `DELETE /patients/:id/memories/:memoryId` | `features/reminders/RemindersPage.jsx`, `features/memories/MemoriesPage.jsx` (caregiver), `features/memories/MemoryViewPage.jsx` (patient) | `reminders.test.js`, `memories.test.js` | Memories are opened by the patient at any time; they are not scheduled. Photos are stored in the database, which suits a demo only. |
| UC-07 | Administrator edits game content or disables an item, audited | Not built | none (`lib/admin.js` and `npm run make-admin` only grant the role, with an `admin.grant` or `admin.revoke` audit entry) | `/admin` shows a placeholder page | `admin.test.js` (role grant only) | No catalog editing. The game list is in code (`features/games/gameCatalog.js`). |
| UC-08 | Patient sees a suggestion with a plain-language reason and accepts or declines | Built | `patients.js`: `GET /patients/:id/suggestions/current`, `POST /patients/:id/suggestions/responses` (uses `lib/suggestion.js`) | `features/games/GameChooserPage.jsx` ("Today's idea"), `features/dashboard/DashboardPage.jsx` ("Suggested for today"), `features/games/useSuggestion.js` | `games.test.js` (rules, answers, access) | Works for profiles a caregiver hands over to. A patient with their own account sees a fixed idea. The reason is shown as text only, not read aloud. |

## Summary

- Built: UC-04, UC-05, UC-06, UC-08.
- Partial: UC-01, UC-03.
- The core path works from start to finish (caregiver signs up, adds a profile, hands over, the patient plays, the caregiver reads the weekly summary).
- Not built: UC-02, UC-07.

Account security (sign-up, email code, sign-in, Google, reset link) is not a numbered use case in the SRS. It supports UC-01 and is covered by `auth.test.js`, `email.test.js`, `google.test.js` and `admin.test.js`.
