# Web Pro

A deployment-ready website for live **XAUUSD** prices from **OANDA** with automatic ICT / IPDA-style analysis.

## What this build is for

- Public website with **no credential form**
- OANDA secrets stay on the **server side only**
- Mobile-friendly front end for iPhone or Android
- One-click-friendly deployment using **Render** Blueprint or normal deploy on **Railway / Docker / VPS**

## Files

- `server.js` — backend proxy and analysis engine
- `public/` — UI files
- `render.yaml` — one-click Render Blueprint
- `Dockerfile` — Docker deploy option
- `.env.example` — local environment variable example

## Required environment variables

- `OANDA_ENV=practice` or `live`
- `OANDA_ACCOUNT_ID=...`
- `OANDA_API_TOKEN=...`
- `USER_TIMEZONE=Asia/Phnom_Penh` (optional)
- `INSTRUMENT=XAU_USD` (optional)
- `REFRESH_MS=15000` (optional)

## Local run

```bash
cp .env.example .env
# fill the values in .env or export them manually
node server.js
```

Open `http://localhost:3000`.

## Render deploy

1. Put this folder in a GitHub repo.
2. In Render, create a new Blueprint service from that repo.
3. Render reads `render.yaml` automatically.
4. Add the secret values for `OANDA_ACCOUNT_ID` and `OANDA_API_TOKEN` in the Render dashboard.
5. Deploy.

## Railway deploy

1. Put this folder in a GitHub repo.
2. Create a new Railway project from the repo.
3. Add the same environment variables in Railway.
4. Deploy.

## Security note

Never put the OANDA token into the frontend or commit it to GitHub. Keep it server-side only.
