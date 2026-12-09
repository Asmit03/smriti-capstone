# Smriti — Cognitive Gaming & Memory Assistance Platform (NER)

AI-based cognitive gaming and memory assistance platform for elderly dementia patients in the North Eastern Region. Capstone / SIH project.

> Not a diagnostic, clinical or treatment tool. Use sample data only.

## Status

Prototype stage: static, presentable screens (landing, login, caregiver dashboard, game chooser). Interactions, backend and games come next.

## Run the client

```powershell
cd client
npm install
npm run dev
```

Open http://localhost:5173. Sign-in is a **demo**: pick a role, any email/password works.

| Role | Lands on |
|---|---|
| Patient | `/play` (game chooser) |
| Caregiver | `/caregiver` (dashboard) |
| Admin | `/admin` (placeholder) |

Unbuilt screens show a friendly `PlaceholderPage`. Replace it in `client/src/App.jsx` when your module is ready.

## Repo layout

| Path | What lives there |
|---|---|
| `client/` | React + Vite + Tailwind front end |
| `client/src/features/<module>/` | One folder per module (landing, auth, games, dashboard, ...). **Own your folder.** |
| `client/src/components/` | Shared UI pieces (buttons, cards) |
| `client/src/styles/theme.css` | Colours, fonts, spacing tokens: edit here, not in components |
| `server/` | Express API (not started yet) |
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
