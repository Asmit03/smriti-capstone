# Smriti — Cognitive Gaming & Memory Assistance Platform (NER)

AI-based cognitive gaming and memory assistance platform for elderly dementia patients in the North Eastern Region. Capstone / SIH project.

> Not a diagnostic, clinical or treatment tool. Use sample data only.

## Status

Working: real accounts (signup, login, remembered sessions, saved preferences) and the main screens (landing, login, signup, caregiver dashboard, game chooser). Dashboard data is still sample data. Games come next.

## Run it locally

You need Node 20+ and Docker Desktop (for MongoDB). Use three PowerShell windows, or run them one after another.

```powershell
# 1. Database (from the repo root, Docker Desktop must be running)
docker compose up -d

# 2. API (http://localhost:4000)
cd server
npm install
npm run seed
npm run dev
```

```powershell
# 3. Website (http://localhost:5173), in a new window
cd client
npm install
npm run dev
```

Open http://localhost:5173. Sign in with a demo account (password `demo1234`) or create your own at `/signup`:

| Account | Lands on |
|---|---|
| `patient@demo.test` | `/play` (game chooser) |
| `caregiver@demo.test` | `/caregiver` (dashboard) |
| `admin@demo.test` | `/admin` (placeholder) |

Accounts and settings are stored in MongoDB, so they are remembered between visits and devices. Unbuilt screens show a friendly `PlaceholderPage`; replace it in `client/src/App.jsx` when your module is ready. More detail in [server/README.md](server/README.md).

## Where is the data stored?

- Accounts and settings live in a **MongoDB database named `smriti`, running in a Docker container on your own computer**. There is no cloud account and no cost.
- The files are kept in a Docker volume (named like `<folder>_smriti-mongo-data`), so data survives restarts and `docker compose down`. It is deleted only by `docker compose down -v` or by removing the volume in Docker Desktop.
- **Every teammate has their own separate database.** An account created on one laptop does not exist on another. Run `npm run seed` to get the same demo accounts everywhere.
- Capacity is limited only by disk space. A local MongoDB handles millions of user records, far beyond what a demo needs.
- Use sample data only. Before any real pilot, the team needs an approved hosting, backup and retention plan (see `docs/SRS.md`, section 9).

## What login does and does not do yet

| Done | Not done yet |
|---|---|
| Signup, login, logout | Email verification |
| **Sign in with Google** (needs a free Google Cloud client ID, see [server/README.md](server/README.md#google-sign-in-optional)) | Facebook/other providers |
| **Forgot password** via a one-time recovery code (no email needed) | Caregiver/admin-assisted reset for people who lost the code |
| Session remembered for 7 days, survives refresh | Linking a caregiver to a patient, consent withdrawal |
| Name and settings saved per user | Admin screens (user list, disable account) |
| Roles enforced by the API; login attempts rate-limited | Email verification |

### Forgot password (recovery code)

At signup each person gets a one-time **recovery code** (like `XXXX-XXXX-XXXX-XXXX`) and must confirm they saved it. On `/forgot-password` they enter their email, the code and a new password. A code works once: after a reset a new code is shown, the old one stops working, and other open sessions are signed out. Only a hash of the code is stored. `npm run seed` prints fresh codes for the demo accounts (they change on every seed).

## Repo layout

| Path | What lives there |
|---|---|
| `client/` | React + Vite + Tailwind front end |
| `client/src/features/<module>/` | One folder per module (landing, auth, games, dashboard, ...). **Own your folder.** |
| `client/src/components/` | Shared UI pieces (buttons, cards) |
| `client/src/styles/theme.css` | Colours, fonts, spacing tokens: edit here, not in components |
| `server/` | Express + MongoDB API (auth done; see server/README.md) |
| `shared/` | Game config JSON and types shared by client and server (not started yet) |
| `docs/` | [SRS](docs/SRS.md) and [System Design](docs/system-design.md) |

## Adding something new

1. Create `client/src/features/<your-module>/`.
2. Add a `<Route>` in `client/src/App.jsx`.
3. Add a game: one entry in `client/src/features/games/gameCatalog.js`.

## Team conventions

- Branch per task: `feature/<module>-<short-name>`; open a pull request into `main`; at least one teammate reviews.
- Stay inside your module's folder; changes to `components/` or `theme.css` need a heads-up in the group chat.
- Patient screens: large text, high contrast, one main action, kind wording. Never use words like "diagnosis", "decline", "cure".
- Never commit real patient data or secrets. `.env` is git-ignored.
