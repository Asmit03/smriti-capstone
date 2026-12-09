# server

Node.js + Express API with MongoDB (via Docker). Design: [../docs/system-design.md](../docs/system-design.md).

## Run

```powershell
# from the repo root: start MongoDB (needs Docker Desktop running)
docker compose up -d

cd server
npm install
npm run seed   # creates demo accounts (safe to re-run)
npm run dev    # http://localhost:4000
npm test       # API tests, use their own `smriti_test` database
```

Demo accounts (password `demo1234`): `patient@demo.test`, `caregiver@demo.test`, `admin@demo.test`.

Optional environment variables (defaults work locally): `PORT`, `MONGO_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`. Put them in `server/.env` (git-ignored). `JWT_SECRET` is **required** when `NODE_ENV=production`.

## What exists

| Endpoint | Purpose |
|---|---|
| `POST /api/v1/auth/register` | Create caregiver or patient account (admins are never self-registered); records consent; returns the one-time recovery code |
| `POST /api/v1/auth/login` | Sign in (rate-limited, generic error on failure) |
| `POST /api/v1/auth/logout` | End the session |
| `POST /api/v1/auth/reset-password` | Forgot password: email + recovery code + new password; returns a new recovery code (stricter rate limit) |
| `GET /api/v1/me` | Who am I (also used to restore the session on refresh) |
| `PATCH /api/v1/me` | Update display name and preferences (sound, text size, contrast, motion) |

Session = signed JWT in an `httpOnly` cookie, 7 days. Passwords are bcrypt-hashed and never returned. Login/register events go to the `auditLogs` collection.

## Layout

`src/{routes,middleware,models,validators,scripts}/`, `tests/`. To add an API area: new file in `routes/`, mount it in `src/app.js`, use `requireAuth` / `requireRole('caregiver')` from `middleware/auth.js`.
