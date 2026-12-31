# Authenticator

A full-stack authentication app with a FastAPI API and a React frontend. It supports local email/password accounts, Google OAuth, account onboarding, JWT sessions, and basic account security controls.

## Contents

- [What the app includes](#what-the-app-includes)
- [Repository map](#repository-map)
- [Authentication flows](#authentication-flows)
- [Run locally](#run-locally)
- [Configuration reference](#configuration-reference)
- [API overview](#api-overview)
- [Current limitations](#current-limitations)
- [Build and load testing](#build-and-load-testing)

## What the app includes

- Local sign-up and login with Argon2 password hashing.
- Google OAuth sign-in and first-time account onboarding.
- User identities with a username and a four-character discriminator, such as `maya#4x2a`.
- Short-lived access tokens and rotating refresh tokens stored in secure, HTTP-only cookies.
- PostgreSQL-backed users and device/session records.
- Redis-backed temporary onboarding state, caching, and rate limiting.
- Account screens for viewing sessions, changing a local password, and adding a password to a Google account.

## Repository map

| Path | Purpose |
| --- | --- |
| `app/main.py` | FastAPI app, startup checks, CORS, and router registration |
| `app/router/` | Authentication and user API endpoints |
| `app/services/` | Account, token, and session logic |
| `app/core/` | Settings, JWT security, and request authentication |
| `app/models/` | SQLAlchemy user, credential, and session models |
| `app/ratelimiter/` | Redis-backed rate limiting implementations |
| `alembic/` and `alembic.ini` | PostgreSQL schema migrations |
| `frontend/src/` | React pages, components, API client, and auth state |
| `locustfile.py` | Locust load-test scenarios |

## Authentication flows

### Local account

1. The frontend posts an email and password to `POST /auth/create-user`.
2. The backend hashes the password and saves short-lived onboarding data in Redis.
3. The backend redirects to the onboarding page and sets two 15-minute cookies: an HTTP-only setup token and a browser-readable verification code.
4. The frontend shows the code in an onboarding notification. The user chooses a username and discriminator and submits the code to `POST /auth/onboarding-signup-auth`.
5. The backend validates the code, creates the account and session, and returns an access token.

The signup code is currently delivered to the frontend through the `onboarding_otp` cookie because a verified email-sending domain is not configured. The frontend can read and display this cookie, so this is a development/demo flow rather than email delivery. The code is kept in Redis for 15 minutes and checked during onboarding.

To use email delivery, update `signup_onboarding_verification_mail` in [`app/utils/email_service.py`](app/utils/email_service.py) to accept the signup address, then call it from the `/auth/create-user` handler in [`app/router/auth_routers.py`](app/router/auth_routers.py) with the generated code and address. Remove the `onboarding_otp` cookie from that handler and keep server-side verification during onboarding. The helper currently has a fixed recipient, so it needs to be changed before it can send to the person signing up.

### Google OAuth

1. The frontend sends the browser to `GET /auth/oauth`.
2. Google returns the user to the backend callback configured by `GOOGLE_REDIRECT_URI`.
3. Existing users receive a session and are redirected to the frontend. First-time users get a short-lived onboarding cookie and choose a username and discriminator before a session is created.

### Tokens and sessions

- The API returns access tokens in JSON. The frontend stores the access token in `localStorage` and sends it as a Bearer token.
- Refresh tokens are stored in secure, HTTP-only cookies and are rotated by `POST /auth/refresh`.
- PostgreSQL stores session and device metadata. Redis supports profile/session caching and coordination during simultaneous refresh requests.

## Run locally

### Prerequisites

- Python 3.11
- Node.js and npm
- Docker Compose

Start only the local database and Redis services:

```bash
docker compose up -d oauth-db redis
```

PostgreSQL is exposed on port `5434`; Redis is exposed on port `6379`.

### Configure the backend

Create a `.env` file in the repository root. The checked-in `.env.example` is incomplete: it names the Google callback setting `GOOGLE_REDIRECT_URL`, while the app expects `GOOGLE_REDIRECT_URI`, and it omits `RESEND_API_KEY`, which the settings loader currently requires even when signup uses the cookie flow.

For local development, use values like these:

```env
GOOGLE_CLIENT_ID=local-placeholder
GOOGLE_SECRET=local-placeholder
GOOGLE_REDIRECT_URI=http://localhost:8000/auth/google/callback

SECRET_KEY=replace-with-a-long-random-secret
ACCESS_TOKEN_EXPIRE_MINUTES=15
REFRESH_TOKEN_EXPIRE_DAYS=7
ALGORITHM=HS256

DATABASE_URL=postgresql+asyncpg://postgres:password@localhost:5434/oauth
REDIS_URL=redis://localhost:6379

RESEND_API_KEY=local-placeholder
RESEND_FROM_EMAIL=onboarding@resend.dev
FRONTEND_URL=http://localhost:5173
```

The placeholder Google values let the local API start; Google sign-in requires real OAuth credentials. The placeholder Resend key also only allows startup. Configure a real key and a sender address authorized for your domain before using an email helper.

Install dependencies, apply migrations, and run the API:

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

The API checks PostgreSQL and Redis during startup. Its health endpoint is `GET http://localhost:8000/`; interactive API docs are at `http://localhost:8000/docs`.

`alembic.ini` points to the local PostgreSQL URL shown above. If you change the local database connection, update that Alembic URL as well as `DATABASE_URL` in `.env`.

### Run the frontend

In a second terminal:

```bash
cd frontend
npm ci
npm run dev
```

The frontend defaults to `http://localhost:8000` for its API. To override it, create `frontend/.env.local` with:

```env
VITE_API_URL=http://localhost:8000
```

Open the Vite URL printed in the terminal, usually `http://localhost:5173`.

## Configuration reference

| Variable | Required | Purpose |
| --- | --- | --- |
| `GOOGLE_CLIENT_ID` | Yes | Google OAuth client ID |
| `GOOGLE_SECRET` | Yes | Google OAuth client secret |
| `GOOGLE_REDIRECT_URI` | Yes | Exact backend callback URL, ending in `/auth/google/callback` |
| `SECRET_KEY` | Yes | Signs access and refresh JWTs |
| `DATABASE_URL` | Yes | PostgreSQL URL; use the `postgresql+asyncpg` driver locally |
| `REDIS_URL` | Yes | Redis connection URL |
| `RESEND_API_KEY` | Yes, for startup | Resend API key setting; currently required by app configuration even though signup does not call Resend |
| `RESEND_FROM_EMAIL` | No | Authorized sender address; defaults to `onboarding@resend.dev` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No | Access-token lifetime; defaults to `15` |
| `REFRESH_TOKEN_EXPIRE_DAYS` | No | Refresh-token lifetime; defaults to `7` |
| `ALGORITHM` | No | JWT algorithm; defaults to `HS256` |
| `FRONTEND_URL` | No | Comma-separated allowed frontend origins; the first is used for backend redirects. Defaults to `http://localhost:5173` |
| `VITE_API_URL` | No | Frontend API base URL; defaults to `http://localhost:8000` |

For Google sign-in, register the exact value of `GOOGLE_REDIRECT_URI` as an authorized redirect URI in Google Cloud. The frontend origin must also appear in `FRONTEND_URL` so credentialed browser requests pass CORS checks.

## API overview

All routes below are served by the FastAPI backend. Protected routes expect `Authorization: Bearer <access-token>` unless noted otherwise.

| Method and path | Purpose |
| --- | --- |
| `GET /` | Backend health response |
| `GET /auth/oauth` | Start Google OAuth |
| `GET /auth/google/callback` | Google OAuth callback |
| `POST /auth/create-user` | Begin local sign-up; redirects to onboarding and sets onboarding cookies |
| `POST /auth/onboarding-signup-auth` | Complete local sign-up with username, discriminator, and verification code |
| `POST /auth/onboarding-signup-oauth` | Complete first-time Google onboarding with username and discriminator |
| `POST /auth/login` | Log in with local credentials |
| `POST /auth/refresh` | Rotate the refresh token and return a new access token; uses the refresh cookie |
| `POST /auth/logout` | Log out and clear the refresh cookie |
| `GET /users/me` | Return the authenticated user profile |
| `GET /auth/get-session` | Return session/device activity for the authenticated user |
| `PATCH /auth/reset-password` | Change the current password for a local account |
| `POST /auth/add-password` | Add local credentials to an authenticated Google account |
| `POST /auth/forgot-password` and `PATCH /auth/set-password` | Backend recovery endpoints; the current frontend recovery screens are unavailable |

Use `/docs` for the generated request schemas and response details.

## Current limitations

- Signup verification is shown in the browser from a readable cookie; no signup email is sent yet.
- Password recovery pages currently say recovery is unavailable. The backend mail helper also uses a fixed recipient and needs completing before it can support user-directed recovery.
- [`frontend/vercel.json`](frontend/vercel.json) contains a hard-coded backend rewrite destination. Update it to match the backend you deploy, or configure the frontend API URL accordingly.
- `tests/test_token.py` imports legacy token helpers that are no longer present in `app/services/token_service.py`; repair those imports before relying on the backend test suite.

## Build and load testing

Frontend checks and production build:

```bash
cd frontend
npm run lint
npm run build
```

The repository includes Locust scenarios in `locustfile.py`. Start the backend, then launch Locust against it:

```bash
locust -f locustfile.py --host http://localhost:8000
```

Open `http://localhost:8089` to configure a run. The scenarios cover mixed auth traffic, repeated login, refresh-token contention, and signup traffic.
