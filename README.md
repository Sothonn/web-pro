# Web Pro

This package updates Web Pro with:
- smart auto refresh
- live chart with PDH / PDL / current-price lines
- ICT / IPDA panels
- session box with countdown
- news / calendar box (full mode when `FMP_API_KEY` is configured)
- local trade journal with screenshot save/export
- browser alerts
- detailed 100-point scorecard
- premium dark glass theme
- multi-symbol mode
- replay / historical frames
- SMT / correlation panel

## Replace in your existing repo
Replace these files in your `web-pro` repo:
- `server.js`
- `index.html`
- `app.js`
- `styles.css`
- `package.json`
- `render.yaml`
- `Dockerfile`
- `.env.example`
- `.gitignore`

Then commit and on Render use **Manual Deploy -> Deploy latest commit**.

## Optional
Add `FMP_API_KEY` in Render environment variables to turn on the full calendar/news engine.
