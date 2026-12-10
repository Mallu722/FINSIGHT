# FinSight AI 2.0 — Production Deployment Guide

This guide describes how to deploy FinSight AI 2.0 cleanly using Docker Compose, Render, or split Vercel + Render/Railway hosting.

---

## Pre-Deploy Security Checklist

Before deploying publicly, copy `.env.example` to `.env` (or configure secrets in your cloud dashboard) and override every default secret:

| Variable | Purpose | Production Requirement |
| :--- | :--- | :--- |
| `APP_ENV` | Runtime mode | Set to `production` |
| `SECRET_KEY` | HS256 JWT signing key | Generate random 64-char hex (`python -c "import secrets; print(secrets.token_hex(32))"`) |
| `ROLE_PASSCODE_MANAGER` | Separate password required to register/log in as **Manager** | Change from dev default |
| `ROLE_PASSCODE_DATA_SCIENTIST` | Separate password required to register/log in as **Data Scientist** | Change from dev default |
| `DATABASE_URL` | PostgreSQL connection string (`postgres://`, `postgresql://`, or `postgresql+psycopg://`) | Managed Postgres in cloud, or compose `postgres` service |
| `CORS_ORIGINS` | Allowed frontend origin(s) if not using built-in `/api/v1` proxy | Comma-separated exact origins |

---

## Option 1 — Docker Compose (Recommended for VPS / EC2 / Local Prod)

Everything runs cleanly behind three containers: PostgreSQL 16, FastAPI (`backend/Dockerfile`), and standalone Next.js (`frontend/Dockerfile`). Named volumes persist the database (`postgres_data`), uploaded datasets (`backend_uploads`), and trained model artifacts (`backend_artifacts`).

```bash
cd FINSIGHT
cp .env.example .env
# Edit .env with strong SECRET_KEY, POSTGRES_PASSWORD, and ROLE_PASSCODE_* values
docker compose up --build -d
```

Check health:
- Frontend UI: `http://your-server:3000`
- Backend Healthcheck: `http://your-server:8000/health` (verifies database `SELECT 1` connectivity)

The Next.js server automatically proxies `/api/v1/*` requests internally to `http://backend:8000/api/v1/*`, so remote users never hit cross-origin or `localhost:8000` issues.

---

## Option 2 — Render (One-Click Blueprint via `render.yaml`)

1. Push your repository to GitHub.
2. Open the Render Dashboard → **New** → **Blueprint** → select your GitHub repo (`FINSIGHT` root).
3. Render automatically creates:
   - `finsight-db` (PostgreSQL)
   - `finsight-backend` (Docker Web Service with persistent `/app/data` storage)
   - `finsight-frontend` (Docker Web Service connecting internally over Render's private network)
4. Enter your secret values for `ROLE_PASSCODE_MANAGER` and `ROLE_PASSCODE_DATA_SCIENTIST` when prompted.

*(Note: Free Render instances do not support persistent disks; upgrade `finsight-backend` to a Starter plan if you need uploaded CSVs and trained `.joblib` models to persist across restarts.)*

---

## Option 3 — Split Hosting (Vercel Frontend + Render/Railway Backend)

1. Deploy `FINSIGHT/backend/Dockerfile` on Render or Railway with PostgreSQL attached.
2. On Vercel, import the repository with **Root Directory** set to `frontend`.
3. Set Vercel Environment Variable:
   - `NEXT_PUBLIC_API_URL=https://your-backend-domain.onrender.com/api/v1`
4. Set Backend Environment Variable:
   - `CORS_ORIGINS=https://your-frontend.vercel.app`

Direct browser-to-backend requests avoid Vercel serverless function payload caps when uploading large CSV/Excel datasets (up to `50 MB`).
