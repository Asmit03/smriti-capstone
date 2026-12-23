# server

Node.js + Express API with MongoDB Atlas (free cluster). Design: [../docs/system-design.md](../docs/system-design.md).

## Database setup (MongoDB Atlas, once per team)

One person creates the cluster; everyone shares the same connection string, so everyone sees the same accounts. **Use sample data only** (see the SRS privacy section).

1. Sign up at https://www.mongodb.com/atlas (free). Create a project and a **free M0 cluster**. Pick a nearby region (Mumbai, `ap-south-1`, if offered).
2. **Security -> Database Access -> Add New Database User**. Choose a username and a strong password. Role: *Read and write to any database* (the app uses `smriti`, the tests use `smriti_test_*`). Avoid `@ : / ? #` in the password, or URL-encode them.
3. **Security -> Network Access -> Add IP Address**. Use *Add current IP* if you can. College and home networks change IPs often, so the team may choose *Allow access from anywhere* (`0.0.0.0/0`). That is acceptable **only because the data is fake** and the database password is strong; never do it with real patient data.
4. **Connect -> Drivers**, copy the connection string and add the database name `smriti` before the `?`:
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/smriti?retryWrites=true&w=majority`
5. Create `backend/.env` (git-ignored, never commit it):

```
MONGO_URI=mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/smriti?retryWrites=true&w=majority
JWT_SECRET=paste-a-long-random-string
```

Generate a secret with: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Share the `.env` values with teammates privately (not in git or public chat).

## Run

```powershell
cd backend
npm install
npm run db:check   # confirms the Atlas connection and a write + read
npm run seed       # creates demo accounts (safe to re-run)
npm run make-admin -- someone@example.com   # gives an existing, verified account the admin role (--remove to undo)
npm run dev        # http://localhost:4000
npm test           # API tests: use separate `smriti_test_*` databases on the same cluster
npm run lint       # code checks (ESLint)
```

`db:check` prints what is wrong when it cannot connect (usually your IP is missing from Network Access, or the password needs URL-encoding). `seed` refuses to run when the server is in production mode, because the demo password is public.

Demo accounts (password `demo1234`): `patient@demo.test`, `caregiver@demo.test`, `admin@demo.test`. They are refused in production mode (sign-in, reset links, sessions and new `@demo.test` sign-ups) unless `ALLOW_DEMO_ACCOUNTS=true` is set.

Environment variables in `backend/.env`: `MONGO_URI` (**required**), `JWT_SECRET` (set it; required in production mode), and optional `PORT`, `CLIENT_ORIGIN`, `GOOGLE_CLIENT_ID`.

## Google sign-in (optional)

Off until you set `GOOGLE_CLIENT_ID`. Free, about 5 minutes, one person does it and shares the ID with the team (a client ID is public, not a secret, and there is no client secret in this flow).

1. Open https://console.cloud.google.com and create a project (for example `smriti-dev`).
2. **APIs & Services → OAuth consent screen**: choose *External*, fill the app name and your email, save. Leave it in **Testing** and add every teammate's Gmail under **Test users** (Testing mode allows up to 100 test users; anyone else is refused by Google).
3. **APIs & Services → Credentials → Create credentials → OAuth client ID → Web application**.
4. Under **Authorized JavaScript origins** add `http://localhost:5173`. Leave redirect URIs empty. Create.
5. Copy the **Client ID** (ends in `.apps.googleusercontent.com`) into `backend/.env`:

```
GOOGLE_CLIENT_ID=1234567890-abc.apps.googleusercontent.com
```

6. Restart `npm run dev` in `backend/`. "Continue with Google" now appears on the login and signup pages.

How it behaves: Google gives the browser a signed token; the server verifies it was issued for our client ID and that the email is verified. A first-time person must pick a role and accept the terms on the signup page. A Google user with no matching account is told to sign up first. Google accounts have no password (Google handles recovery). If someone already had a password account with the same email, signing in with Google links it and **removes the old password and any pending reset link** (email is not verified at normal signup, so this stops someone pre-registering another person's address). Going live later needs Google's app verification and a real HTTPS domain.

## Email verification (sending real email)

At signup a caregiver gets a 6-digit code by email and must enter it before the account can use anything (the API answers `403 email_unverified` on data routes until then). The code is stored only as a hash, works for 15 minutes, dies after 5 wrong tries, and a new one can be requested once a minute. Google sign-in counts as verified because Google already checked the address. Accounts that existed before this feature (and the demo accounts) count as verified.

**Without SMTP settings (the default for development) no email is sent.** The backend prints the email, including the code, in its console, so you can still try the flow. **Production refuses to send without SMTP settings.**

To send real email add these to `backend/.env`, then restart the backend:

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your.address@gmail.com
SMTP_PASS=<a Google app password, not your normal password>
MAIL_FROM=Smriti <your.address@gmail.com>
```

Gmail steps (free, roughly 500 emails a day; confirm the current limit with Google): turn on 2-Step Verification for the Gmail account, then create an **app password** at Google Account -> Security -> App passwords, and paste the 16 characters as `SMTP_PASS`. Use a dedicated team Gmail account for this, not a personal one, and never commit the password. Mail from a personal Gmail can land in spam, so tell testers to check there. Any other SMTP provider (for example Brevo's free plan) works with the same five settings.

## What exists

| Endpoint | Purpose |
|---|---|
| `POST /api/v1/auth/register` | Create caregiver or patient account (admins are never self-registered; the website only offers caregiver); records consent; emails a 6-digit verification code |
| `POST /api/v1/auth/verify-email` | Confirm the emailed 6-digit code (signed in; wrong tries are counted) |
| `POST /api/v1/auth/resend-verification` | Email a new code (signed in; once a minute) |
| `POST /api/v1/auth/login` | Sign in (rate-limited, generic error on failure) |
| `POST /api/v1/auth/logout` | End the session |
| `POST /api/v1/auth/forgot-password` | `{ email }`: emails a one-time reset link (30 minutes). Always answers `{ ok: true }`, whether or not the account exists |
| `POST /api/v1/auth/reset-password` | `{ token, newPassword }` from the link: sets the password, signs out all sessions; `400 reset_link_invalid` if expired or used |
| `POST /api/v1/auth/google` | Sign in or sign up with a Google ID token (503 until `GOOGLE_CLIENT_ID` is set) |
| `GET /api/v1/auth/providers` | Tells the client whether Google sign-in is set up |
| `GET/POST /api/v1/patients` | Caregiver only: list / create patient profiles (name, picture, optional 4-digit PIN; max 20) |
| `PATCH/DELETE /api/v1/patients/:id` | Caregiver only: edit (`pin: null` removes the PIN) / delete (only the creator). Another caregiver's profile answers 404 |
| `POST /api/v1/patients/:id/verify-pin` | Check a profile's PIN for the shared-device screen (rate-limited, 10 tries per 15 min per client) |
| `POST /api/v1/patients/:id/game-sessions` | Caregiver only: save one finished or stopped game (level, times, attempts, matches, hints). Safe to retry: the same `clientEventId` is stored once |
| `GET /api/v1/patients/:id/game-sessions?before=` | Caregiver only: play history, newest first, 20 at a time. No scores |
| `GET /api/v1/patients/:id/summary?tz=` | Caregiver only: last 7 days of participation (counts per day, finished, average time) for the dashboard. Neutral numbers only |
| `GET /api/v1/patients/:id/suggestions/current` | Caregiver only: one suggested game and level, with its rule ID and plain-language reason (`null` when there is nothing to suggest) |
| `POST /api/v1/patients/:id/suggestions/responses` | Caregiver only: store `accepted` or `declined` and return the next suggestion. A declined game is not suggested for 24 hours |
| `GET/POST /api/v1/patients/:id/reminders` | Caregiver only: list reminders with today's state and a 7-day count / add one (`title`, `note`, `time`, `timezone`, and `days` or a single `date`; max 30) |
| `PUT/DELETE /api/v1/patients/:id/reminders/:reminderId` | Caregiver only: edit / remove (archived, not erased) |
| `POST /api/v1/patients/:id/reminders/:reminderId/action` | The patient's answer: `{ action: done, snooze or dismiss, day }`. Stored once per reminder per day; `409` if `day` is not today |
| `GET/POST /api/v1/patients/:id/memories` | Caregiver only: list memories (`title`, `text`, `photoUrl`) / add one (`title`, `text`, and `photo` as base64 JPEG up to 400 KB; max 20) |
| `PUT/DELETE /api/v1/patients/:id/memories/:memoryId` | Caregiver only: edit (without `photo`, the old one stays) / delete for good |
| `GET /api/v1/patients/:id/memories/:memoryId/photo` | Caregiver only: the picture itself, never cached |
| `GET /api/v1/patients/:id/sharing` | Caregivers of this patient: who has access, and whether an invite is waiting |
| `POST/DELETE /api/v1/patients/:id/sharing/invite` | Creator only: record the consent (`{ consentBy: patient or representative, confirmed: true }`) and return a one-time code / cancel it. Only a hash of the code is stored |
| `POST /api/v1/patients/join` | Caregiver: use an invite `{ code }` (rate-limited, 10 tries per 15 min per client) |
| `DELETE /api/v1/patients/:id/sharing/people/:userId` | Creator removes a caregiver, or a caregiver leaves. Access ends at once |
| `GET /api/v1/games` | Public: keys of the games an admin switched off (`{ off: [] }`) |
| `GET /api/v1/admin/games` | Admin only: every game with its on/off state, and the last 20 changes |
| `PATCH /api/v1/admin/games/:gameKey` | Admin only: `{ enabled }`. Written to the audit log. The last game cannot be switched off |
| `GET /api/v1/me` | Who am I (also used to restore the session on refresh) |
| `PATCH /api/v1/me` | Update display name and preferences (sound, text size, contrast, motion) |

Session = signed JWT in an `httpOnly` cookie, 7 days. Passwords are bcrypt-hashed and never returned. Login/register events go to the `auditLogs` collection.

## Layout

`src/{routes,middleware,models,validators,scripts}/`, `tests/`. To add an API area: new file in `routes/`, mount it in `src/app.js`, use `requireAuth` / `requireRole('caregiver')` from `middleware/auth.js`.
