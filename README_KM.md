# Web Pro

Package នេះ update Web Pro អោយមាន:
- auto refresh ឆ្លាត
- chart មាន PDH / PDL / current price
- ICT / IPDA panels
- session box មាន countdown
- news / calendar (ពេញលេញពេលដាក់ `FMP_API_KEY`)
- trade journal save នៅក្នុង browser
- alert system
- scorecard 100 ពិន្ទុ
- premium dark glass theme
- multi-symbol mode
- replay / historical frames
- SMT / correlation panel

## Replace file ក្នុង repo ចាស់
សូម replace file ទាំងនេះក្នុង repo `web-pro`:
- `server.js`
- `index.html`
- `app.js`
- `styles.css`
- `package.json`
- `render.yaml`
- `Dockerfile`
- `.env.example`
- `.gitignore`

រួច commit ហើយទៅ Render -> **Manual Deploy -> Deploy latest commit**.

## Optional
ដាក់ `FMP_API_KEY` នៅ Render environment variables បើអ្នកចង់បើក calendar/news engine ពេញលេញ។
