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
