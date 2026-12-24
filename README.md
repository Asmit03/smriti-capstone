# Smriti — Cognitive Gaming & Memory Assistance Platform (NER)

AI-based cognitive gaming and memory assistance platform for elderly dementia patients in the North Eastern Region. Capstone / SIH project.

> Not a diagnostic, clinical or treatment tool. Use sample data only.

## Status

**Working now**
- Accounts: caregiver signup and login, Google sign-in, forgot password (emailed reset link), email verification (6-digit code), sessions remembered for 7 days.
- Patient profiles created by caregivers (picture, optional PIN) and a "Who is playing?" screen for a shared device.
- **Picture Matching**, **Identify the Object**, **Complete the Sequence**, **Remember the Pictures**, **Sort the Objects** and **Daily Activities** (three levels each), playable signed in or as a public demo from the landing page. Results are saved per patient profile.
- Lost connection: a game finished without internet is kept on that device and sent by itself when the connection returns, once, even after a refresh or restart. The site must already be open; it does not start without internet.
- Caregiver dashboard with real activity numbers for the selected patient.
- Reminders: a caregiver sets them per patient (every day, some weekdays, or once). They appear on the patient's screen when due, with "Done", "Later" (30 minutes) and "Not today". In-app only: nothing is emailed or pushed, so they are not for medicines or anything urgent.
- Memory prompts: a caregiver adds familiar photos with a name and a few kind words (up to 20 per patient). The patient looks at them one at a time from the game chooser; nothing is asked or scored. Photos are shrunk in the browser, stored in the database, visible only to that profile's caregivers, and erased when removed.
- Activity page (`/caregiver/activity`): every game played, grouped by day, with the level, time taken and whether it was finished. No scores.
- Sharing a patient with another caregiver (*Patients → Share*): the creator records who agreed and gets a one-time code that works for 48 hours. The other caregiver enters it under *Patients*. Access can be removed, or left, at any time and ends at once.
- Admin area (`/admin`): switch a game off or on for everyone, with a list of recent changes. At least one game always stays on.
- Comfort settings (`/caregiver/settings`): three text sizes, high contrast and less motion, on every screen including the games. Saved on the caregiver's account, so they apply to everyone that caregiver hands over to.
- Hindi on the patient's screens ("Who is playing?", all six games, reminders, memories), switched on the game chooser or in Settings and saved on the caregiver's account. The words are in `frontend/src/lib/hi.js` and were checked by a fluent speaker; have new ones checked too. A sentence without Hindi shows in English; caregiver pages and the public demo are always in English.
- Sounds and reading aloud: a soft chime for a right answer and for finishing a game (never for a wrong answer), switched with the "Sound" button on the game chooser. "Read aloud" speaks the instructions when tapped, with a voice for the language on screen installed on the device; without one the button is hidden.
- Suggested activity: simple visible rules pick a game and level from recent play, with a plain-language reason. The patient can choose "Try it" or "Not today" ([rules](docs/system-design.md#5-explainable-personalization-not-clinical-ai)).

**Not built yet**
- Linking a profile to a patient's own account, opening the site without internet, managing users or editing game pictures as an admin, comfort settings per patient, languages other than English and Hindi.

Real verification emails need SMTP settings in `backend/.env` ([how](backend/README.md#email-verification-sending-real-email)). Without them the code is printed in the backend console, so everything still works for local demos.

## Run it locally

You need Node 20+ and the team's MongoDB Atlas connection string (see [backend/README.md](backend/README.md#database-setup-mongodb-atlas-once-per-team); one person sets it up, everyone shares it). Use two PowerShell windows.

```powershell
# 1. API (http://localhost:4000), after creating backend/.env
cd backend
npm install
npm run db:check
npm run seed
npm run dev
```

```powershell
# 2. Website (http://localhost:5173), in a new window
cd frontend
npm install
npm run dev
```

**Before opening a pull request**, run the checks in both folders:

```powershell
cd backend; npm run lint; npm test
```

```powershell
cd frontend; npm run lint; npm test; npm run build
```

Open the address Vite prints. Sign in with a demo account (password `demo1234`) or create your own at `/signup`:

| Account | Lands on |
|---|---|
| `caregiver@demo.test` | `/caregiver` (dashboard). **The main way in.** Has a demo patient profile ("Amma", no PIN). |
| `patient@demo.test` | `/play` (game chooser). A patient with their own account, optional |
| `admin@demo.test` | `/admin` |

Demo accounts work **only on your own computer**. The live site refuses every `@demo.test` account, because their password is public (see *Deploy to Vercel*).

### Admins

There is no admin sign-up, on purpose. To make someone an admin, they first sign up on the site as normal and verify their email; then anyone with the database connection string runs:

```powershell
cd backend; npm run make-admin -- someone@example.com
```

Add `--remove` to take admin rights away (the account goes back to being a caregiver). The person signs out and in again to see `/admin`. Every change is written to the audit log. Demo, unverified and disabled accounts cannot be made admins. Because the live site and your computer use the same database, this works for the live site too.

### Games

**Picture Matching** (three levels: 3, 4 or 6 pairs), **Identify the Object** (three levels: 3, 5 or 6 pictures, with 2, 3 or 4 names to choose from), **Complete the Sequence** (three levels: 3, 4 or 6 rows, with 2, 3 or 4 pictures to choose from), **Remember the Pictures** (three levels: 3, 4 or 5 rounds, with 2, 3 or 4 pictures to look at), **Sort the Objects** (three levels: 4, 6 or 8 objects, with 2, 3 or 4 groups) and **Daily Activities** (three levels: 1 or 2 routines of 3 steps, or 2 routines of 4 steps) are playable. All are calm by design: no timer, no "wrong" messages, a hint button ("Look again" in Remember the Pictures), and "Stop for now" at any time. Each finished or stopped game is saved to the patient profile that was playing, and the caregiver dashboard shows real numbers from it (activities this week, finished, average time, per-day chart).

**Try without signing up:** the game cards on the landing page open a public demo (`/try/<game>`). It is fully playable but nothing is saved, and the finish screen invites the visitor to create an account.

To add another game: build a component that takes `{ level, onEnd(outcome, metrics) }`, register it in `frontend/src/features/games/registry.js`, and add its key to `GAME_KEYS` in `backend/src/models/GameSession.js`. The start screen, result saving and finish screen come from the shared `GamePage`. Game rules live in plain files (`logic.js`) with tests: `cd frontend && npm test`.

### Patients do not sign up

The API enforces this too: new accounts can only be caregivers. The demo patient account still signs in.

A **caregiver** signs up (`/signup`), then adds a **profile** for each person they care for under *Patients* (`/caregiver/patients`): name, picture and an optional 4-digit PIN. The patient needs no email or password. On a shared tablet the caregiver taps **Hand over to patient** (`/who`); the patient taps their own picture (and enters their PIN, if set) and lands on the game chooser. **Not me** hands the screen back. A caregiver can have many profiles; the data model already allows a profile to be shared by several caregivers (the invite flow is not built yet).

Accounts and settings are stored in the shared database, so they are remembered between visits and devices. Unbuilt screens show a friendly `PlaceholderPage`; replace it in `frontend/src/App.jsx` when your module is ready.

## Where is the data stored?

- In a **MongoDB Atlas free cluster** (cloud, no cost). One shared database named `smriti`: an account created by one teammate exists for everyone.
- `npm run seed` resets the demo accounts for **everybody** (password back to `demo1234`).
- The free tier is small (512 MB), shared hardware, with no real backups, so treat the data as disposable. Confirm Atlas's current free-tier limits before relying on it for a demo.
- Tests use their own databases (`smriti_test_*`, wiped on every run) on the same cluster and never touch `smriti`.
- Memory photos are kept in the same database (400 KB each at most), so a few hundred photos use a noticeable part of the free 512 MB.
- **Use sample data only.** Do not add real family photos while everyone on the team shares this database. Before any real pilot the team needs an approved hosting, backup and retention plan (see `docs/SRS.md`, section 9).
- The app needs an internet connection to reach Atlas. Only finished games wait on the device when it drops; everything else shows an error.

## Deploy to Vercel (free)

One Vercel project serves both halves on one address: the built React app from `frontend/dist`, and the Express API as a serverless function (`api/index.js`, which runs the same `createApp()` as `npm start`). Because both share an address, the sign-in cookie works without any cross-site setup. `vercel.json` holds the install, build and routing settings, so leave Vercel's build settings on their defaults.

1. **Import the repo.** In Vercel: *Add New → Project → Import* `smriti-capstone`. Keep **Root Directory** as the repo root (`./`). Framework preset: *Other*.
2. **Add environment variables** (*Settings → Environment Variables*, for Production). Use the same values as `backend/.env`, except where noted:

   | Variable | Value |
   |---|---|
   | `NODE_ENV` | `production` |
   | `MONGO_URI` | Atlas connection string |
   | `JWT_SECRET` | a long random string (**required** in production) |
   | `CLIENT_ORIGIN` | the site address, for example `https://smriti-capstone.vercel.app` (no trailing slash) |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | email settings (production refuses to run without SMTP) |
   | `GOOGLE_CLIENT_ID` | optional; Google sign-in stays hidden without it |

3. **Atlas network access.** Vercel has no fixed IP addresses, so in Atlas → *Network Access* add `0.0.0.0/0`. The database password is then the main protection: use a strong one and rotate it if it was ever shared.
4. **Google sign-in** (if used). In Google Cloud → *Credentials* → your OAuth client, add the Vercel address to *Authorised JavaScript origins*.
5. **Deploy**, then open `https://<your-site>/api/v1/health`; it should show `{"ok":true}`. Every merge to `main` redeploys automatically.

Demo accounts (`@demo.test`) are refused on the live site: sign-in, reset links and existing sessions all fail, and nobody can sign up with that domain. Set `ALLOW_DEMO_ACCOUNTS=true` in Vercel only for a supervised classroom demo, and remove it afterwards.

Good to know: after the site has been idle, the first request can take a second or two while the function starts. Sign-in rate limits are counted per running instance, which is fine for a demo. On the free plan Vercel may not build preview links for branches pushed by other teammates on a private repo; merges to `main` still deploy.

## What login does and does not do yet

| Done | Not done yet |
|---|---|
| Signup, login, logout | Caregiver/admin-assisted reset for people who lost access to their email |
| **Sign in with Google** (needs a free Google Cloud client ID, see [backend/README.md](backend/README.md#google-sign-in-optional)) | Facebook/other providers |
| **Forgot password** via an emailed one-time link | |
| Session remembered for 7 days, survives refresh | Patient or representative confirming consent on their own device |
| **Patient profiles** created by caregivers, optional PIN | Linking a profile to its own patient account |
| Name and settings saved per user | Admin screens (user list, disable account) |
| Roles enforced by the API; login attempts rate-limited | Changing the email address of an account |
| **Email verification** with a 6-digit code (see [backend/README.md](backend/README.md#email-verification-sending-real-email)) | Fixing a mistyped email on an account that is not verified yet |

### Forgot password (emailed link)

On `/forgot-password` a person enters their email. If an account exists, Smriti emails a link to `/reset-password?token=...`; the page says the same thing either way, so nobody can use it to find out who has signed up. The link works **once, for 30 minutes**, and a newer link replaces an older one. One email per account per minute, and requests are rate-limited per address. Setting a new password signs out every open session and also counts as confirming the email. Only a hash of the link's token is stored. Without SMTP settings (local development), the email, including the link, is printed in the backend console.

Google accounts have no password to reset: they use *Sign in with Google*.

## Repo layout

| Path | What lives there |
|---|---|
| `frontend/` | React + Vite + Tailwind web app |
| `frontend/src/features/<module>/` | One folder per module (landing, auth, games, dashboard, ...). **Own your folder.** |
| `frontend/src/components/` | Shared UI pieces (buttons, cards) |
| `frontend/src/styles/theme.css` | Colours, fonts, spacing tokens: edit here, not in components |
| `backend/` | Express + MongoDB Atlas API (auth done; see backend/README.md) |
| `api/index.js`, `vercel.json` | Vercel deployment: runs the backend as a serverless function (see *Deploy to Vercel*) |
| `shared/` | Game config JSON and types shared by client and server (not started yet) |
| `docs/` | [SRS](docs/SRS.md) and [System Design](docs/system-design.md) |

## Adding something new

1. Create `frontend/src/features/<your-module>/`.
2. Add a `<Route>` in `frontend/src/App.jsx`.
3. Add a game: one entry in `frontend/src/features/games/gameCatalog.js`.

## Team conventions

- Branch per task: `feature/<module>-<short-name>`; open a pull request into `main`; at least one teammate reviews.
- Stay inside your module's folder; changes to `components/` or `theme.css` need a heads-up in the group chat.
- Patient screens: large text, high contrast, one main action, kind wording. Never use words like "diagnosis", "decline", "cure".
- Never commit real patient data or secrets. `.env` is git-ignored.
