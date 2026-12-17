# Vercel Multi-Service Deployment Guide

CarbonTrack deploys as a multi-service Vercel project using `vercel.json`:
- **`app` service (`.`):** Vite SPA frontend with `/api/(.*)` proxied to the backend and `/(.*)` routed to `/index.html`.
- **`backend` service (`backend/`):** Flask WSGI entrypoint `app:app`.

---

## 1. Provision Cloud MySQL

Vercel serverless functions **cannot** reach `localhost:3306`. Provision a managed cloud MySQL 8.0 database on **PlanetScale**, **Railway**, or **Aiven**, and create the `carbontrack` database:

```sql
CREATE DATABASE IF NOT EXISTS carbontrack CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

---

## 2. Configure Vercel Environment Variables

Add these environment variables in **Vercel Project Settings → Environment Variables**:

| Variable | Example / Description |
| :--- | :--- |
| `DATABASE_URL` | `mysql+pymysql://user:pass@host:port/carbontrack` |
| `JWT_SECRET_KEY` | Long random secret string for signing JWTs |
| `FRONTEND_ORIGIN` | `https://<your-app>.vercel.app,http://localhost:5173` |
| `GEMINI_API_KEY` | Optional Gemini API key for multimodal OCR |
| `OPENAI_API_KEY` | Optional OpenAI API key for `gpt-4o-mini` fallback |
| `AI_PROVIDER` | `auto` (`auto`, `gemini`, `openai`, or `fallback`) |

---

## 3. Seed the Cloud Database Once Before First Use

Run `seed.py` once from your local machine (or CI) pointing `DATABASE_URL` at your cloud MySQL instance to create all 5 tables and seed the 5 `GLEC_v3` emission factors:

```powershell
cd backend
$env:DATABASE_URL="mysql+pymysql://user:pass@host:port/carbontrack"
.\.venv\Scripts\python.exe seed.py
```

`seed.py` is idempotent and will not duplicate factors on re-run.
