const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const PORT = parseInt(process.env.PORT || '3000', 10);
const OANDA_ENV = (process.env.OANDA_ENV || 'practice').toLowerCase();
const OANDA_ACCOUNT_ID = process.env.OANDA_ACCOUNT_ID || '';
const OANDA_API_TOKEN = process.env.OANDA_API_TOKEN || '';
const USER_TIMEZONE = process.env.USER_TIMEZONE || 'Asia/Phnom_Penh';
const INSTRUMENT = process.env.INSTRUMENT || 'XAU_USD';
const APP_NAME = process.env.APP_NAME || 'Web Pro';
const REFRESH_MS = parseInt(process.env.REFRESH_MS || '15000', 10);

const STATIC_DIR = __dirname;

const FALLBACK_INDEX_HTML = "<!doctype html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"utf-8\" />\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />\n  <title>Web Pro</title>\n  <meta name=\"theme-color\" content=\"#07111f\" />\n  <link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">\n  <link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>\n  <link href=\"https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap\" rel=\"stylesheet\">\n  <link rel=\"stylesheet\" href=\"/styles.css\" />\n</head>\n<body>\n  <div class=\"bg-grid\"></div>\n  <header class=\"topbar container\">\n    <div>\n      <div class=\"brand-row\">\n        <div class=\"brand-badge\">WP</div>\n        <div>\n          <div class=\"eyebrow\">Live OANDA XAUUSD website</div>\n          <h1>Web Pro</h1>\n        </div>\n      </div>\n      <p class=\"subtext\">No public login form. No exposed OANDA token. Live XAUUSD pricing and automatic ICT / IPDA-style analysis run from server-side credentials only.</p>\n    </div>\n    <div class=\"top-actions\">\n      <button id=\"refreshBtn\" class=\"btn primary\">Refresh now</button>\n      <button id=\"autoBtn\" class=\"btn ghost\" data-on=\"true\">Auto refresh: On</button>\n    </div>\n  </header>\n\n  <main class=\"container layout\">\n    <section class=\"hero card glass\">\n      <div class=\"hero-main\">\n        <div class=\"status-row\">\n          <span class=\"pill green\">Server-side OANDA</span>\n          <span class=\"pill blue\">Auto analysis</span>\n          <span class=\"pill amber\">Educational only</span>\n        </div>\n        <div class=\"price-wrap\">\n          <div>\n            <div class=\"label\">XAUUSD</div>\n            <div id=\"livePrice\" class=\"price\">--</div>\n            <div id=\"quoteTime\" class=\"muted\">Waiting for quote...</div>\n          </div>\n          <div class=\"mini-grid\">\n            <div class=\"mini-stat\">\n              <div class=\"mini-label\">Bid</div>\n              <div id=\"bidVal\" class=\"mini-value\">--</div>\n            </div>\n            <div class=\"mini-stat\">\n              <div class=\"mini-label\">Ask</div>\n              <div id=\"askVal\" class=\"mini-value\">--</div>\n            </div>\n            <div class=\"mini-stat\">\n              <div class=\"mini-label\">Spread</div>\n              <div id=\"spreadVal\" class=\"mini-value\">--</div>\n            </div>\n            <div class=\"mini-stat\">\n              <div class=\"mini-label\">Mode</div>\n              <div id=\"modeVal\" class=\"mini-value\">--</div>\n            </div>\n          </div>\n        </div>\n      </div>\n      <div class=\"hero-side\">\n        <div class=\"side-card\">\n          <div class=\"side-label\">Combined Bias</div>\n          <div id=\"biasVal\" class=\"side-value\">--</div>\n        </div>\n        <div class=\"side-card\">\n          <div class=\"side-label\">Actionability</div>\n          <div id=\"actionabilityVal\" class=\"side-value\">--</div>\n        </div>\n        <div class=\"side-card\">\n          <div class=\"side-label\">Grade / Confidence</div>\n          <div id=\"gradeConfidenceVal\" class=\"side-value\">--</div>\n        </div>\n      </div>\n    </section>\n\n    <section id=\"banner\" class=\"banner hidden\"></section>\n\n    <section class=\"grid-3\">\n      <article class=\"card compact\">\n        <h2>Service</h2>\n        <div id=\"serviceInfo\" class=\"kv\"></div>\n      </article>\n      <article class=\"card compact\">\n        <h2>Session Metadata</h2>\n        <div id=\"sessionMeta\" class=\"kv\"></div>\n      </article>\n      <article class=\"card compact\">\n        <h2>Live Market Data</h2>\n        <div id=\"marketData\" class=\"kv\"></div>\n      </article>\n    </section>\n\n    <section class=\"grid-2\">\n      <article class=\"card\">\n        <h2>Data Integrity</h2>\n        <div id=\"integrity\" class=\"kv\"></div>\n      </article>\n      <article class=\"card\">\n        <h2>News Intelligence</h2>\n        <div id=\"news\" class=\"kv\"></div>\n      </article>\n    </section>\n\n    <section class=\"grid-2\">\n      <article class=\"card\">\n        <h2>Structural Inference Report</h2>\n        <div id=\"structure\" class=\"stack\"></div>\n      </article>\n      <article class=\"card\">\n        <h2>Auto-Intelligence Report</h2>\n        <div id=\"autoIntel\" class=\"kv\"></div>\n      </article>\n    </section>\n\n    <section class=\"grid-2\">\n      <article class=\"card\">\n        <h2>Setup Scorecard</h2>\n        <div id=\"scorecard\" class=\"kv\"></div>\n      </article>\n      <article class=\"card\">\n        <h2>Trade Journal</h2>\n        <div id=\"journal\" class=\"kv\"></div>\n      </article>\n    </section>\n\n    <section class=\"card\">\n      <h2>Narrative Analysis</h2>\n      <p id=\"narrative\" class=\"prose\">Waiting for analysis...</p>\n    </section>\n\n    <section class=\"grid-2\">\n      <article class=\"card\">\n        <h2>Hypothetical Trade Plan</h2>\n        <pre id=\"tradePlan\" class=\"codebox\">Waiting for analysis...</pre>\n      </article>\n      <article class=\"card\">\n        <h2>Source Audit</h2>\n        <div id=\"sourceAudit\" class=\"stack\"></div>\n      </article>\n    </section>\n\n    <section class=\"card accent\">\n      <h2>Bottom Line</h2>\n      <p id=\"bottomLine\" class=\"bottom-line\">Waiting for analysis...</p>\n    </section>\n\n    <footer class=\"container footer\">\n      <div>Web Pro</div>\n      <div id=\"footerMeta\">Starting...</div>\n    </footer>\n  </main>\n\n  <script src=\"/app.js\"></script>\n</body>\n</html>\n";
const FALLBACK_APP_JS = "const els = {\n  livePrice: document.getElementById('livePrice'),\n  quoteTime: document.getElementById('quoteTime'),\n  bidVal: document.getElementById('bidVal'),\n  askVal: document.getElementById('askVal'),\n  spreadVal: document.getElementById('spreadVal'),\n  modeVal: document.getElementById('modeVal'),\n  biasVal: document.getElementById('biasVal'),\n  actionabilityVal: document.getElementById('actionabilityVal'),\n  gradeConfidenceVal: document.getElementById('gradeConfidenceVal'),\n  serviceInfo: document.getElementById('serviceInfo'),\n  sessionMeta: document.getElementById('sessionMeta'),\n  marketData: document.getElementById('marketData'),\n  integrity: document.getElementById('integrity'),\n  news: document.getElementById('news'),\n  structure: document.getElementById('structure'),\n  autoIntel: document.getElementById('autoIntel'),\n  scorecard: document.getElementById('scorecard'),\n  journal: document.getElementById('journal'),\n  narrative: document.getElementById('narrative'),\n  tradePlan: document.getElementById('tradePlan'),\n  sourceAudit: document.getElementById('sourceAudit'),\n  bottomLine: document.getElementById('bottomLine'),\n  banner: document.getElementById('banner'),\n  refreshBtn: document.getElementById('refreshBtn'),\n  autoBtn: document.getElementById('autoBtn'),\n  footerMeta: document.getElementById('footerMeta')\n};\n\nlet autoOn = true;\nlet timer = null;\nlet refreshMs = 15000;\nlet lastStatus = null;\n\nfunction prettify(s) {\n  return String(s).replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').replace(/^./, m => m.toUpperCase());\n}\n\nfunction escapeHtml(s) {\n  return String(s)\n    .replaceAll('&', '&amp;')\n    .replaceAll('<', '&lt;')\n    .replaceAll('>', '&gt;')\n    .replaceAll('\"', '&quot;')\n    .replaceAll(\"'\", '&#039;');\n}\n\nfunction kv(container, obj) {\n  container.innerHTML = '';\n  Object.entries(obj).forEach(([key, value]) => {\n    const row = document.createElement('div');\n    row.className = 'kv-item';\n    const k = document.createElement('div');\n    k.className = 'kv-key';\n    k.textContent = prettify(key);\n    const v = document.createElement('div');\n    v.className = 'kv-val';\n    v.textContent = typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value);\n    row.append(k, v);\n    container.appendChild(row);\n  });\n}\n\nfunction renderStack(container, entries) {\n  container.innerHTML = '';\n  entries.forEach(([title, content]) => {\n    const card = document.createElement('div');\n    card.className = 'stack-card';\n    const h = document.createElement('h3');\n    h.textContent = title;\n    const body = document.createElement('div');\n    if (Array.isArray(content)) {\n      body.innerHTML = content.map(x => `<div>${escapeHtml(String(x))}</div>`).join('');\n    } else if (typeof content === 'object' && content !== null) {\n      body.className = 'kv';\n      Object.entries(content).forEach(([k0, v0]) => {\n        const row = document.createElement('div');\n        row.className = 'kv-item';\n        const kk = document.createElement('div');\n        kk.className = 'kv-key';\n        kk.textContent = prettify(k0);\n        const vv = document.createElement('div');\n        vv.className = 'kv-val';\n        vv.textContent = typeof v0 === 'object' && v0 !== null ? JSON.stringify(v0) : String(v0);\n        row.append(kk, vv);\n        body.appendChild(row);\n      });\n    } else {\n      body.textContent = String(content);\n    }\n    card.append(h, body);\n    container.append(card, body);\n    card.innerHTML = '';\n    card.append(h, body);\n    container.appendChild(card);\n  });\n}\n\nfunction setBanner(text, kind = 'warn') {\n  els.banner.textContent = text;\n  els.banner.classList.remove('hidden');\n  els.banner.classList.toggle('banner-error', kind === 'error');\n}\n\nfunction clearBanner() {\n  els.banner.classList.add('hidden');\n  els.banner.textContent = '';\n  els.banner.classList.remove('banner-error');\n}\n\nfunction stringifyPlan(plan) {\n  return typeof plan === 'string' ? plan : JSON.stringify(plan, null, 2);\n}\n\nasync function loadStatus() {\n  const res = await fetch('/api/status', { cache: 'no-store' });\n  const data = await res.json();\n  lastStatus = data;\n  refreshMs = Number(data.refreshMs || 15000);\n  kv(els.serviceInfo, {\n    appName: data.appName,\n    environment: data.env,\n    instrument: data.instrument,\n    userTimezone: data.userTimezone,\n    configured: data.configured ? 'Yes' : 'No'\n  });\n  els.footerMeta.textContent = `${data.env.toUpperCase()} \u00b7 ${data.instrument} \u00b7 refresh ${Math.round(refreshMs / 1000)}s`;\n}\n\nasync function loadAnalysis() {\n  try {\n    clearBanner();\n    if (!lastStatus) await loadStatus();\n    const res = await fetch('/api/analysis', { cache: 'no-store' });\n    const data = await res.json();\n    if (!res.ok || data.error) {\n      throw new Error(data.message || 'Analysis request failed');\n    }\n    if (!data.configured) {\n      setBanner('Server is not configured yet. Add OANDA_ENV, OANDA_ACCOUNT_ID, and OANDA_API_TOKEN on the hosting platform. The public website itself stays form-free.', 'warn');\n      return;\n    }\n\n    const a = data.analysis;\n    els.livePrice.textContent = a.marketData.currentPrice;\n    els.quoteTime.textContent = a.marketData.quoteTime || 'Quote time unavailable';\n    els.bidVal.textContent = a.marketData.bid;\n    els.askVal.textContent = a.marketData.ask;\n    els.spreadVal.textContent = a.marketData.spread;\n    els.modeVal.textContent = a.meta.analysisMode;\n    els.biasVal.textContent = a.autoIntelligence.combinedBias;\n    els.actionabilityVal.textContent = a.meta.actionabilityStatus;\n    els.gradeConfidenceVal.textContent = `${a.tradeJournal.grade} / ${a.tradeJournal.confidence}`;\n\n    kv(els.sessionMeta, a.meta);\n    kv(els.marketData, a.marketData);\n    kv(els.integrity, a.dataIntegrity);\n    kv(els.news, a.newsIntelligence);\n    renderStack(els.structure, Object.entries(a.structuralInference));\n    kv(els.autoIntel, a.autoIntelligence);\n    kv(els.scorecard, a.setupScorecard);\n    kv(els.journal, a.tradeJournal);\n    els.narrative.textContent = a.narrativeAnalysis;\n    els.tradePlan.textContent = stringifyPlan(a.hypotheticalTradePlan);\n    renderStack(els.sourceAudit, a.sourceAudit.map((s, i) => [`Source ${i + 1}`, s]));\n    els.bottomLine.textContent = a.bottomLine;\n\n    if (a.newsIntelligence.verdict && String(a.newsIntelligence.verdict).startsWith('CAUTION')) {\n      setBanner('News risk is intentionally conservative in this build. Price and structure are live; macro scoring remains capped until you connect a separate calendar/news backend.', 'warn');\n    }\n  } catch (err) {\n    console.error(err);\n    setBanner(err.message || 'Could not load analysis.', 'error');\n  }\n}\n\nfunction syncAutoButton() {\n  els.autoBtn.dataset.on = autoOn ? 'true' : 'false';\n  els.autoBtn.textContent = `Auto refresh: ${autoOn ? 'On' : 'Off'}`;\n}\n\nfunction startLoop() {\n  if (timer) clearInterval(timer);\n  if (autoOn) timer = setInterval(loadAnalysis, refreshMs);\n}\n\nels.refreshBtn.addEventListener('click', async () => {\n  await loadStatus();\n  await loadAnalysis();\n  startLoop();\n});\n\nels.autoBtn.addEventListener('click', () => {\n  autoOn = !autoOn;\n  syncAutoButton();\n  startLoop();\n});\n\n(async function init() {\n  syncAutoButton();\n  await loadStatus();\n  await loadAnalysis();\n  startLoop();\n})();\n";
const FALLBACK_STYLES_CSS = "\n:root {\n  --bg: #07111f;\n  --bg2: #0b1630;\n  --card: rgba(10, 20, 40, 0.82);\n  --card2: rgba(17, 29, 56, 0.92);\n  --line: rgba(144, 170, 220, 0.18);\n  --text: #e9f1ff;\n  --muted: #9fb1d6;\n  --green: #25d38a;\n  --amber: #f3b54a;\n  --blue: #63a3ff;\n  --red: #ff6b7e;\n  --shadow: 0 20px 60px rgba(0,0,0,.28);\n}\n* { box-sizing: border-box; }\nbody {\n  margin: 0;\n  font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif;\n  color: var(--text);\n  background: radial-gradient(circle at top, #102047 0%, var(--bg) 55%, #050b16 100%);\n}\n.bg-grid {\n  position: fixed; inset: 0;\n  background-image: linear-gradient(rgba(255,255,255,.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.03) 1px, transparent 1px);\n  background-size: 28px 28px;\n  mask-image: radial-gradient(circle at center, rgba(0,0,0,.8), transparent 90%);\n  pointer-events: none;\n}\n.container { width: min(1200px, calc(100% - 28px)); margin: 0 auto; }\n.topbar { display: flex; justify-content: space-between; gap: 20px; padding: 28px 0 18px; align-items: flex-start; }\n.brand-row { display: flex; gap: 14px; align-items: center; }\n.brand-badge {\n  width: 52px; height: 52px; border-radius: 16px;\n  display: grid; place-items: center;\n  background: linear-gradient(135deg, #2c69ff, #38c8ff);\n  font-weight: 800;\n  letter-spacing: .06em;\n  box-shadow: 0 10px 30px rgba(52,128,255,.35);\n}\n.eyebrow { color: var(--blue); font-size: 12px; text-transform: uppercase; letter-spacing: .12em; font-weight: 700; }\nh1 { margin: 6px 0 0; font-size: clamp(32px, 5vw, 48px); line-height: 1; }\n.subtext { color: var(--muted); margin: 10px 0 0; max-width: 800px; }\n.top-actions { display: flex; gap: 10px; flex-wrap: wrap; }\n.btn {\n  border: 1px solid var(--line);\n  background: rgba(255,255,255,.04);\n  color: var(--text);\n  padding: 12px 16px;\n  border-radius: 14px;\n  cursor: pointer;\n  font-weight: 600;\n}\n.btn.primary { background: linear-gradient(135deg, #2f6cff, #418cff); border: none; }\n.btn.ghost { background: rgba(255,255,255,.03); }\n.layout { display: grid; gap: 16px; padding-bottom: 26px; }\n.card {\n  background: var(--card);\n  border: 1px solid var(--line);\n  border-radius: 22px;\n  padding: 18px;\n  box-shadow: var(--shadow);\n  backdrop-filter: blur(14px);\n}\n.compact { padding: 16px; }\n.glass { background: linear-gradient(180deg, rgba(14,28,60,.85), rgba(6,14,29,.92)); }\n.hero { display: grid; grid-template-columns: 1.55fr .8fr; gap: 16px; overflow: hidden; }\n.status-row, .pill-row { display: flex; flex-wrap: wrap; gap: 8px; }\n.pill {\n  padding: 8px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; letter-spacing: .02em;\n  border: 1px solid var(--line); background: rgba(255,255,255,.05);\n}\n.pill.green { color: #98ffcf; }\n.pill.blue { color: #bbd6ff; }\n.pill.amber { color: #ffe4a4; }\n.price-wrap { display: flex; justify-content: space-between; gap: 24px; align-items: end; margin-top: 24px; }\n.label { font-size: 13px; text-transform: uppercase; color: var(--muted); letter-spacing: .12em; }\n.price { font-size: clamp(40px, 7vw, 72px); font-weight: 800; line-height: .95; margin-top: 10px; }\n.muted { color: var(--muted); margin-top: 8px; }\n.mini-grid { display: grid; grid-template-columns: repeat(2, minmax(130px, 1fr)); gap: 12px; width: min(100%, 360px); }\n.mini-stat, .side-card { background: var(--card2); border: 1px solid var(--line); border-radius: 18px; padding: 14px; }\n.mini-label, .side-label { color: var(--muted); font-size: 12px; text-transform: uppercase; letter-spacing: .08em; }\n.mini-value, .side-value { font-size: 20px; font-weight: 700; margin-top: 8px; }\n.hero-side { display: grid; gap: 12px; }\n.grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }\n.grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }\nh2 { margin: 0 0 16px; font-size: 20px; }\n.kv { display: grid; gap: 10px; }\n.kv-item { display: flex; justify-content: space-between; gap: 20px; padding: 10px 0; border-bottom: 1px solid rgba(255,255,255,.06); }\n.kv-item:last-child { border-bottom: 0; padding-bottom: 0; }\n.kv-key { color: var(--muted); max-width: 52%; }\n.kv-val { text-align: right; font-weight: 600; max-width: 48%; }\n.stack { display: grid; gap: 12px; }\n.stack-card { padding: 14px; border-radius: 18px; background: rgba(255,255,255,.035); border: 1px solid rgba(255,255,255,.06); }\n.stack-card h3 { margin: 0 0 10px; font-size: 14px; text-transform: uppercase; letter-spacing: .08em; color: var(--muted); }\n.prose { color: var(--text); line-height: 1.75; margin: 0; }\n.codebox {\n  margin: 0; white-space: pre-wrap; word-break: break-word;\n  background: #06101d; border: 1px solid rgba(255,255,255,.06);\n  color: #d7ebff; padding: 14px; border-radius: 18px; min-height: 220px;\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 12.5px;\n}\n.bottom-line { font-size: 18px; line-height: 1.7; margin: 0; }\n.accent { background: linear-gradient(135deg, rgba(33,79,189,.28), rgba(8,18,38,.9)); }\n.banner {\n  padding: 14px 16px; border-radius: 18px; border: 1px solid rgba(255,255,255,.08);\n  background: rgba(255, 190, 80, .12); color: #ffe7b2;\n}\n.banner-error { background: rgba(255, 92, 122, .14); color: #ffd1d8; }\n.hidden { display: none; }\n.footer { display: flex; justify-content: space-between; gap: 12px; color: var(--muted); font-size: 13px; padding-bottom: 28px; }\n@media (max-width: 1040px) { .grid-3 { grid-template-columns: 1fr; } }\n@media (max-width: 980px) {\n  .hero, .grid-2, .topbar, .price-wrap { grid-template-columns: 1fr; display: grid; }\n  .top-actions { justify-content: start; }\n  .price-wrap { align-items: start; }\n}\n@media (max-width: 640px) {\n  .container { width: min(100% - 18px, 1180px); }\n  .card { border-radius: 18px; padding: 15px; }\n  .mini-grid { grid-template-columns: 1fr 1fr; }\n  .kv-item, .footer { flex-direction: column; gap: 6px; }\n  .kv-key, .kv-val { max-width: 100%; text-align: left; }\n}\n";


const OANDA_BASE = OANDA_ENV === 'live'
  ? 'https://api-fxtrade.oanda.com'
  : 'https://api-fxpractice.oanda.com';

function isConfigured() {
  return Boolean(OANDA_ACCOUNT_ID && OANDA_API_TOKEN && INSTRUMENT);
}

function json(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function sendText(res, contentType, body, status = 200) {
  res.writeHead(status, { 'Content-Type': contentType, 'Cache-Control': 'no-store' });
  res.end(body);
}

function sendFile(res, filePath, requestPath = '') {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      if (requestPath === '/' || requestPath === '/index.html') {
        return sendText(res, 'text/html; charset=utf-8', FALLBACK_INDEX_HTML);
      }
      if (requestPath === '/app.js') {
        return sendText(res, 'application/javascript; charset=utf-8', FALLBACK_APP_JS);
      }
      if (requestPath === '/styles.css') {
        return sendText(res, 'text/css; charset=utf-8', FALLBACK_STYLES_CSS);
      }
      return sendText(res, 'text/plain; charset=utf-8', 'Not found', 404);
    }
    const ext = path.extname(filePath).toLowerCase();
    const contentType = {
      '.html': 'text/html; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.js': 'application/javascript; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.svg': 'image/svg+xml',
      '.png': 'image/png'
    }[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-store' });
    res.end(data);
  });
}

function getNYDateParts(date = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false, weekday: 'short'
  });
  const parts = Object.fromEntries(fmt.formatToParts(date).map(p => [p.type, p.value]));
  return parts;
}

function getTimeParts(tz, date = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false, weekday: 'short'
  });
  return Object.fromEntries(fmt.formatToParts(date).map(p => [p.type, p.value]));
}

function formatHuman(tz, date = new Date()) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric', month: 'short', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false, weekday: 'short', timeZoneName: 'short'
  }).format(date);
}

function getNYMinutes(date = new Date()) {
  const p = getNYDateParts(date);
  return parseInt(p.hour, 10) * 60 + parseInt(p.minute, 10);
}

function getNYWeekday(date = new Date()) {
  return getNYDateParts(date).weekday;
}

function isWeekendNY(date = new Date()) {
  const wd = getNYWeekday(date);
  return wd === 'Sat' || wd === 'Sun';
}

function getSessionStatus(date = new Date()) {
  if (isWeekendNY(date)) {
    return {
      sessionStatus: 'Weekend / closed context',
      analysisMode: 'WEEKEND',
      actionability: 'BLOCKED',
      currentWindow: 'Weekend',
      nextWindow: 'Market reopen required'
    };
  }

  const m = getNYMinutes(date);
  const windows = [
    { name: 'Asia', start: 19 * 60, end: 24 * 60, mode: 'LIVE' },
    { name: 'Asia', start: 0, end: 0, mode: 'LIVE' },
    { name: 'London Open', start: 2 * 60, end: 5 * 60, mode: 'LIVE' },
    { name: 'London / NY Overlap', start: 7 * 60, end: 8 * 60 + 30, mode: 'LIVE' },
    { name: 'NY AM', start: 8 * 60 + 30, end: 11 * 60, mode: 'LIVE' },
    { name: 'London Close', start: 10 * 60, end: 12 * 60, mode: 'LIVE' },
    { name: 'NY Lunch', start: 12 * 60, end: 13 * 60, mode: 'PREP', actionability: 'NARRATIVE-ONLY' },
    { name: 'NY PM', start: 13 * 60 + 30, end: 15 * 60, mode: 'LIVE' }
  ];

  const micro = [
    { name: '09:50–10:10 ET micro window', start: 9 * 60 + 50, end: 10 * 60 + 10 },
    { name: '10:50–11:10 ET micro window', start: 10 * 60 + 50, end: 11 * 60 + 10 },
    { name: '14:50–15:10 ET micro window', start: 14 * 60 + 50, end: 15 * 60 + 10 }
  ].find(w => m >= w.start && m <= w.end);

  let active = null;
  for (const w of windows) {
    const inRange = w.start <= w.end ? (m >= w.start && m < w.end) : (m >= w.start || m < w.end);
    if (inRange) { active = w; break; }
  }

  if (m >= 15 * 60 && m < 16 * 60) {
    return {
      sessionStatus: 'Thin / rollover',
      analysisMode: 'THIN',
      actionability: 'BLOCKED',
      currentWindow: '15:00–16:00 ET degraded window',
      nextWindow: 'Next active session required',
      microWindow: micro ? micro.name : null
    };
  }

  if (!active) {
    return {
      sessionStatus: 'Outside active kill zones',
      analysisMode: 'PREP',
      actionability: 'CONDITIONAL',
      currentWindow: 'No active window',
      nextWindow: 'Next valid session window',
      microWindow: micro ? micro.name : null
    };
  }

  return {
    sessionStatus: active.name,
    analysisMode: active.mode,
    actionability: active.actionability || (active.mode === 'LIVE' ? 'CONDITIONAL' : 'NARRATIVE-ONLY'),
    currentWindow: active.name,
    nextWindow: active.mode === 'LIVE' ? 'Monitor active window' : 'Next valid session window',
    microWindow: micro ? micro.name : null
  };
}

async function oandaFetch(endpoint) {
  const url = `${OANDA_BASE}${endpoint}`;
  const resp = await fetch(url, {
    headers: {
      'Authorization': `Bearer ${OANDA_API_TOKEN}`,
      'Accept-Datetime-Format': 'RFC3339'
    }
  });
  const text = await resp.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  if (!resp.ok) {
    const err = new Error(data?.errorMessage || `OANDA request failed with ${resp.status}`);
    err.status = resp.status;
    err.payload = data;
    throw err;
  }
  return data;
}

function num(v) {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function parseCandle(c) {
  const mid = c.mid || {};
  return {
    time: c.time,
    complete: !!c.complete,
    open: num(mid.o),
    high: num(mid.h),
    low: num(mid.l),
    close: num(mid.c),
    volume: c.volume ?? null
  };
}

function last(arr) {
  return arr && arr.length ? arr[arr.length - 1] : null;
}

function dateInNY(dateString) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date(dateString));
}

function safeFixed(n, d = 2) {
  return typeof n === 'number' && Number.isFinite(n) ? Number(n.toFixed(d)) : null;
}

function gradeFromScore(score) {
  if (score >= 85) return 'A';
  if (score >= 70) return 'B';
  if (score >= 55) return 'C';
  if (score >= 40) return 'D';
  return 'F';
}

function confidenceLabel(score, integrity, hasChart) {
  if (integrity === 'UNRELIABLE') return 'UNRELIABLE';
  if (score >= 82 && hasChart) return 'HIGH';
  if (score >= 72) return 'MEDIUM-HIGH';
  if (score >= 55) return 'MEDIUM';
  return 'LOW';
}

function roundOrNA(v) {
  return v == null ? 'N/A — not retrieved' : safeFixed(v, 2);
}

function buildAnalysis({ priceData, dayCandles, weekCandles, intradayCandles }) {
  const now = new Date();
  const session = getSessionStatus(now);

  const prices = priceData.prices || [];
  const quote = prices[0] || null;
  const bid = num(quote?.closeoutBid || quote?.bids?.[0]?.price);
  const ask = num(quote?.closeoutAsk || quote?.asks?.[0]?.price);
  const currentPrice = bid != null && ask != null ? (bid + ask) / 2 : num(quote?.closeoutBid || quote?.closeoutAsk);
  const spread = bid != null && ask != null ? ask - bid : null;
  const quoteTime = quote?.time || null;

  const daily = (dayCandles.candles || []).map(parseCandle);
  const weekly = (weekCandles.candles || []).map(parseCandle);
  const intraday = (intradayCandles.candles || []).map(parseCandle);

  const latestDaily = last(daily);
  const completedDaily = daily.filter(c => c.complete);
  const completedWeekly = weekly.filter(c => c.complete);
  const intradayComplete = intraday.filter(c => c.complete);

  const currentNYDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(now);

  let currentDayCandle = null;
  let prevDayCandle = null;
  if (latestDaily && !latestDaily.complete) {
    currentDayCandle = latestDaily;
    prevDayCandle = completedDaily[completedDaily.length - 1] || null;
  } else if (latestDaily && dateInNY(latestDaily.time) === currentNYDate) {
    currentDayCandle = latestDaily;
    prevDayCandle = completedDaily[completedDaily.length - 2] || completedDaily[completedDaily.length - 1] || null;
  } else {
    prevDayCandle = completedDaily[completedDaily.length - 1] || null;
  }

  const prevWeekCandle = completedWeekly[completedWeekly.length - 1] || null;
  const priorWeekCandle = completedWeekly[completedWeekly.length - 2] || null;

  const dailyOpen = currentDayCandle?.open ?? null;
  const dailyHigh = currentDayCandle?.high ?? null;
  const dailyLow = currentDayCandle?.low ?? null;
  const pdh = prevDayCandle?.high ?? null;
  const pdl = prevDayCandle?.low ?? null;
  const pwo = prevWeekCandle?.open ?? null;
  const pwh = prevWeekCandle?.high ?? null;
  const pwl = prevWeekCandle?.low ?? null;

  const completeness = {
    currentPrice: currentPrice != null,
    dailyHigh: dailyHigh != null,
    dailyLow: dailyLow != null,
    dailyOpen: dailyOpen != null,
    pdh: pdh != null,
    pdl: pdl != null,
    pwh: pwh != null,
    pwl: pwl != null
  };

  const coreComplete = completeness.currentPrice && completeness.pdh && completeness.pdl;
  const allCount = Object.values(completeness).filter(Boolean).length;

  let integrity = 'HIGH';
  const gaps = [];
  for (const [k, ok] of Object.entries(completeness)) {
    if (!ok) gaps.push(k);
  }
  if (!coreComplete) integrity = 'LOW';
  if (allCount <= 4) integrity = 'UNRELIABLE';
  if (dailyHigh != null && dailyLow != null && dailyHigh < dailyLow) integrity = 'UNRELIABLE';

  const sslRaid = dailyLow != null && pdl != null ? dailyLow < pdl : null;
  const bslRaid = dailyHigh != null && pdh != null ? dailyHigh > pdh : null;
  const weeklySslRaid = dailyLow != null && pwl != null ? dailyLow < pwl : null;
  const weeklyBslRaid = dailyHigh != null && pwh != null ? dailyHigh > pwh : null;

  let rangeBasis = 'N/A — not retrieved';
  let drHigh = null;
  let drLow = null;
  if (pdh != null && pdl != null) {
    drHigh = pdh;
    drLow = pdl;
    rangeBasis = 'Previous day high / low range';
  } else if (pwh != null && pwl != null) {
    drHigh = pwh;
    drLow = pwl;
    rangeBasis = 'Previous week high / low range';
  }
  const eq = drHigh != null && drLow != null ? (drHigh + drLow) / 2 : null;

  let positionVsEq = 'N/A — not retrieved';
  if (currentPrice != null && eq != null) {
    if (Math.abs(currentPrice - eq) <= ((drHigh - drLow) * 0.02)) positionVsEq = 'Near equilibrium';
    else positionVsEq = currentPrice > eq ? 'Premium' : 'Discount';
  }

  let positionVsOpen = 'N/A — not retrieved';
  if (currentPrice != null && dailyOpen != null) {
    positionVsOpen = currentPrice > dailyOpen ? 'Above source daily open' : (currentPrice < dailyOpen ? 'Below source daily open' : 'At source daily open');
  }

  let avgIntradayRange = null;
  const recentIntraday = intradayComplete.slice(-24);
  if (recentIntraday.length >= 5) {
    avgIntradayRange = recentIntraday.reduce((sum, c) => sum + (c.high - c.low), 0) / recentIntraday.length;
  }

  let displacement = 'None';
  if (recentIntraday.length >= 2) {
    const lastBar = recentIntraday[recentIntraday.length - 1];
    const move = Math.abs(lastBar.close - lastBar.open);
    if (avgIntradayRange != null && move > avgIntradayRange * 0.8) displacement = 'Probable Strong';
    else if (avgIntradayRange != null && move > avgIntradayRange * 0.45) displacement = 'Probable Moderate';
    else displacement = 'Weak';
  }

  let probableMss = 'None';
  if (sslRaid && currentPrice != null && eq != null && currentPrice > eq) probableMss = 'Probable bullish MSS';
  if (bslRaid && currentPrice != null && eq != null && currentPrice < eq) probableMss = 'Probable bearish MSS';
  if ((sslRaid && bslRaid) || (!sslRaid && !bslRaid)) probableMss = 'None';

  let dol = 'Neutral';
  if (sslRaid && !bslRaid) dol = pdh != null ? 'Draw on buy-side liquidity / PDH' : 'Upside draw not confirmed';
  else if (bslRaid && !sslRaid) dol = pdl != null ? 'Draw on sell-side liquidity / PDL' : 'Downside draw not confirmed';
  else if (currentPrice != null && eq != null) dol = currentPrice > eq ? 'Potential reversion lower unless further expansion' : 'Potential reversion higher unless further expansion';

  let structuralBias = 'NEUTRAL';
  if (sslRaid && currentPrice != null && dailyOpen != null && currentPrice > dailyOpen) structuralBias = 'BULLISH';
  else if (bslRaid && currentPrice != null && dailyOpen != null && currentPrice < dailyOpen) structuralBias = 'BEARISH';
  else if (currentPrice != null && eq != null) structuralBias = currentPrice > eq ? 'BULLISH-LEAN' : 'BEARISH-LEAN';

  const macroBias = 'NEUTRAL — no macro/news feed configured in this build';
  const hasConflict = (structuralBias.includes('BULL') && positionVsOpen === 'Below source daily open') || (structuralBias.includes('BEAR') && positionVsOpen === 'Above source daily open');
  const combinedBias = hasConflict ? 'MIXED / REDUCED CONFIDENCE' : structuralBias;

  let score = 50;
  if (session.analysisMode === 'LIVE') score += 10; else if (session.analysisMode === 'PREP') score += 2; else score -= 15;
  if (sslRaid || bslRaid) score += 12;
  if (weeklySslRaid || weeklyBslRaid) score += 6;
  if (displacement === 'Probable Strong') score += 10;
  else if (displacement === 'Probable Moderate') score += 5;
  if (positionVsEq === 'Discount' && structuralBias.startsWith('BULL')) score += 5;
  if (positionVsEq === 'Premium' && structuralBias.startsWith('BEAR')) score += 5;
  if (integrity === 'LOW') score -= 12;
  if (integrity === 'UNRELIABLE') score -= 25;
  if (hasConflict) score -= 10;
  if (!coreComplete) score -= 10;
  score = Math.max(0, Math.min(100, score));

  let grade = gradeFromScore(score);
  const confidence = confidenceLabel(score, integrity, false);
  if (grade === 'A') grade = 'B'; // no chart/news confirmation in this build
  if (!sslRaid && !bslRaid && grade < 'C') grade = 'C';

  let actionability = session.actionability;
  if (!coreComplete) actionability = 'CONDITIONAL';
  if (session.analysisMode === 'WEEKEND' || session.analysisMode === 'THIN') actionability = 'BLOCKED';

  const tradePlanAllowed = ['A', 'B'].includes(grade) && !['LOW', 'UNRELIABLE'].includes(confidence) && !['BLOCKED', 'NARRATIVE-ONLY'].includes(actionability) && coreComplete;

  const estimatedRetracement = (() => {
    if (sslRaid && currentPrice != null && pdl != null && dailyHigh != null) {
      return `${safeFixed((pdl + (dailyHigh - pdl) * 0.33), 2)} - ${safeFixed((pdl + (dailyHigh - pdl) * 0.5), 2)}`;
    }
    if (bslRaid && currentPrice != null && pdh != null && dailyLow != null) {
      return `${safeFixed((dailyLow + (pdh - dailyLow) * 0.5), 2)} - ${safeFixed((dailyLow + (pdh - dailyLow) * 0.67), 2)}`;
    }
    return 'Estimated / Proxy only — not confirmed';
  })();

  const probableObArea = (() => {
    if (sslRaid && pdl != null) return `Probable OB area near ${safeFixed(pdl, 2)} sweep extreme`;
    if (bslRaid && pdh != null) return `Probable OB area near ${safeFixed(pdh, 2)} sweep extreme`;
    return 'Estimated / Proxy only — not confirmed';
  })();

  const report = {
    meta: {
      appName: APP_NAME,
      symbol: INSTRUMENT,
      methodology: 'ICT / IPDA evidence-based auto analysis',
      inputMode: 'Server-side OANDA credentials; no user form on website',
      userLocalDateTime: formatHuman(USER_TIMEZONE, now),
      nyDateTime: formatHuman('America/New_York', now),
      tradingDay: `${new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'short', day: '2-digit' }).format(now)} (New York basis)`,
      sessionStatus: session.sessionStatus,
      analysisMode: session.analysisMode,
      actionabilityStatus: actionability,
      currentWindow: session.currentWindow,
      nextWindow: session.nextWindow,
      microWindow: session.microWindow || 'None active'
    },
    marketData: {
      source: `OANDA ${OANDA_ENV === 'live' ? 'fxTrade' : 'fxTrade Practice'} REST v20`,
      delayNote: 'Broker API quote/candle data; verify execution on your platform',
      quoteTime,
      currentPrice: roundOrNA(currentPrice),
      bid: roundOrNA(bid),
      ask: roundOrNA(ask),
      spread: roundOrNA(spread),
      dailyOpenType: 'Source Daily Open',
      dailyOpen: roundOrNA(dailyOpen),
      dailyHigh: roundOrNA(dailyHigh),
      dailyLow: roundOrNA(dailyLow),
      pdh: roundOrNA(pdh),
      pdl: roundOrNA(pdl),
      pwh: roundOrNA(pwh),
      pwl: roundOrNA(pwl),
      previousWeekOpen: roundOrNA(pwo)
    },
    dataIntegrity: {
      completeness,
      sourceAgreement: 'Single primary source for price/OHLC; no secondary cross-check in this build',
      sourceQuality: 'HIGH for OANDA market data; no chart/news source attached',
      integrityRating: integrity,
      keyGaps: gaps.length ? gaps : ['No critical gaps'],
      excludedSources: ['Forecast / prediction sites excluded by design', 'Economic calendar/news feeds not configured in this build']
    },
    newsIntelligence: {
      highImpactEvents: 'SKIPPED — no economic calendar source configured in this build.',
      mediumImpactEvents: 'SKIPPED — no economic calendar source configured in this build.',
      verdict: 'CAUTION — news risk not evaluated, so actionability is capped conservatively.',
      postEventContext: 'N/A — not retrieved'
    },
    visionReport: 'SKIPPED — no chart uploaded; candle-level PD arrays remain inference/proxy only.',
    structuralInference: {
      confirmedSweepData: {
        pdlSweep: sslRaid === null ? 'N/A — not retrieved' : (sslRaid ? 'SSL raid confirmed' : 'No PDL sweep confirmed'),
        pdhSweep: bslRaid === null ? 'N/A — not retrieved' : (bslRaid ? 'BSL raid confirmed' : 'No PDH sweep confirmed'),
        pwlSweep: weeklySslRaid === null ? 'N/A — not retrieved' : (weeklySslRaid ? 'Major weekly SSL raid confirmed' : 'No PWL sweep confirmed'),
        pwhSweep: weeklyBslRaid === null ? 'N/A — not retrieved' : (weeklyBslRaid ? 'Major weekly BSL raid confirmed' : 'No PWH sweep confirmed')
      },
      probableMss,
      displacementAssessment: displacement,
      estimatedRepricingRegion: estimatedRetracement,
      probableObArea,
      limitations: [
        'Exact FVG / IFVG / OB / breaker / mitigation block cannot be confirmed without chart-level structure.',
        'MSS remains capped at proxy confidence without chart confirmation.',
        'No macro/news feed is attached, so event risk remains unscored.'
      ]
    },
    autoIntelligence: {
      rangeBasis,
      eq: roundOrNA(eq),
      premiumDiscount: positionVsEq,
      positionVsOpen,
      amdPhase: sslRaid || bslRaid ? 'Manipulation / distribution candidate — proxy only' : 'Accumulation / balance candidate — proxy only',
      dol,
      structuralBias,
      macroContextBias: macroBias,
      combinedBias,
      overallConfidence: confidence
    },
    setupScorecard: {
      timing: session.analysisMode === 'LIVE' ? '7/10' : (session.analysisMode === 'PREP' ? '4/10' : '1/10'),
      structuralClarity: sslRaid || bslRaid ? '7/10' : '4/10',
      sweepQuality: sslRaid || bslRaid ? '8/10' : '3/10',
      displacementLogic: displacement === 'Probable Strong' ? '8/10' : (displacement === 'Probable Moderate' ? '6/10' : '3/10'),
      repricingQuality: estimatedRetracement.includes('Estimated / Proxy') ? '4/10' : '6/10',
      premiumDiscountFit: (positionVsEq === 'Discount' && structuralBias.startsWith('BULL')) || (positionVsEq === 'Premium' && structuralBias.startsWith('BEAR')) ? '7/10' : '4/10',
      sessionContext: session.analysisMode === 'LIVE' ? '7/10' : '4/10',
      penalties: {
        newsRisk: 'No calendar feed attached',
        dataIntegrity: integrity,
        structuralConflict: hasConflict ? 'Present' : 'None'
      },
      alignmentScore: `${score}/100`,
      note: 'This score reflects analytical alignment, not guaranteed trade probability.'
    },
    narrativeAnalysis: (() => {
      const lines = [];
      if (sslRaid) {
        lines.push(`Confirmed data shows today traded below PDL, so a sell-side liquidity raid is confirmed.`);
      } else if (bslRaid) {
        lines.push(`Confirmed data shows today traded above PDH, so a buy-side liquidity raid is confirmed.`);
      } else {
        lines.push(`Confirmed data does not yet show a prior-day sweep, so the setup basis remains incomplete.`);
      }
      if (eq != null && currentPrice != null) {
        lines.push(`Current price is ${currentPrice > eq ? 'above' : currentPrice < eq ? 'below' : 'at'} the selected dealing-range equilibrium, which places price in ${positionVsEq.toLowerCase()}.`);
      }
      lines.push(`Probable MSS is labeled as ${probableMss} because chart-level structure is not attached.`);
      if (session.analysisMode === 'PREP') {
        lines.push(`This is PREP mode, so the only valid next step is conditional monitoring during the next active ICT session window.`);
      }
      if (session.analysisMode === 'WEEKEND' || session.analysisMode === 'THIN') {
        lines.push(`Execution context is degraded, so no valid ICT setup is allowed right now.`);
      }
      lines.push(`What must happen next for a stronger setup: a clean sweep plus sustained move away from the extreme and acceptance above/below a key threshold such as daily open or equilibrium.`);
      lines.push(`Narrative invalidation: loss of the reclaimed threshold after a sweep, or failure to expand away from the extreme.`);
      return lines.join(' ');
    })(),
    sourceAudit: [
      {
        sourceName: 'OANDA Pricing endpoint',
        sourceType: 'HIGH reliability',
        useCase: 'Current / last quote',
        freshness: 'Live broker API request',
        status: 'used'
      },
      {
        sourceName: 'OANDA Instrument Candles endpoint (D, W, H1)',
        sourceType: 'HIGH reliability',
        useCase: 'OHLC structure and sweep math',
        freshness: 'Live broker API request',
        status: 'used'
      },
      {
        sourceName: 'Forecast / prediction sites',
        sourceType: 'EXCLUDED',
        useCase: 'Rejected by design',
        freshness: 'N/A',
        status: 'excluded'
      }
    ],
    riskReport: 'SKIPPED — account balance, broker model, and execution assumptions for risk sizing are not configured in this website.',
    hypotheticalTradePlan: tradePlanAllowed ? {
      disclaimer: 'EDUCATIONAL ONLY — NOT A TRADE SIGNAL',
      symbol: INSTRUMENT,
      analysis_mode: session.analysisMode,
      actionability,
      bias: combinedBias.includes('BULL') ? 'LONG' : combinedBias.includes('BEAR') ? 'SHORT' : 'NEUTRAL',
      setup_type: sslRaid || bslRaid ? 'Turtle Soup / liquidity reversal candidate' : 'None',
      grade,
      confidence,
      data_basis: 'Inference Only',
      data_delay_warning: 'Broker API data; verify on execution platform',
      condition_type: session.analysisMode === 'LIVE' ? 'Immediate' : 'Conditional',
      activation_condition: session.analysisMode === 'LIVE' ? 'N/A' : 'Wait for sweep + displacement during the next active session window',
      entry_zone: estimatedRetracement,
      entry_basis: 'Estimated repricing zone',
      stop_loss: sslRaid ? roundOrNA(dailyLow != null ? dailyLow - 0.25 : null) : (bslRaid ? roundOrNA(dailyHigh != null ? dailyHigh + 0.25 : null) : 'N/A'),
      take_profit_1: sslRaid ? roundOrNA(eq) : (bslRaid ? roundOrNA(eq) : 'N/A'),
      take_profit_2: sslRaid ? roundOrNA(pdh) : (bslRaid ? roundOrNA(pdl) : 'N/A'),
      invalidation: sslRaid ? 'Reject long narrative if price breaks back through the sweep low and fails to reclaim the daily open / EQ.' : (bslRaid ? 'Reject short narrative if price breaks back through the sweep high and fails to trade below the daily open / EQ.' : 'N/A'),
      structural_basis: {
        liquidity_sweep: sslRaid || bslRaid ? 'Confirmed' : 'None',
        mss: probableMss.includes('Probable') ? 'Probable' : 'None',
        displacement,
        pd_array_status: 'Estimated'
      },
      risk_note: 'Execution levels must be verified on broker data.'
    } : 'No numerical trade plan allowed under current caps.',
    tradeJournal: {
      bias: combinedBias,
      setupStatus: tradePlanAllowed ? 'Conditional valid setup candidate' : 'No valid ICT setup currently',
      grade,
      confidence,
      dataBasis: 'OANDA quote + OANDA candles; no chart / no news feed',
      newsVerdict: 'CAUTION — unscored',
      oneLineNarrative: structuralBias.includes('BULL') ? 'Bullish lean only if the sweep holds and price sustains above reclaimed thresholds.' : structuralBias.includes('BEAR') ? 'Bearish lean only if the sweep holds and price sustains below reclaimed thresholds.' : 'Neutral until a clearer liquidity event and post-sweep acceptance develop.',
      finalStatus: actionability
    },
    bottomLine: (() => {
      if (session.analysisMode === 'WEEKEND' || session.analysisMode === 'THIN') return 'No valid ICT setup currently. Session conditions are degraded, so this website stays in narrative-only mode.';
      if (!sslRaid && !bslRaid) return 'No valid ICT setup currently. Price has not yet produced a confirmed prior-day liquidity sweep on the retrieved OANDA data.';
      if (!tradePlanAllowed) return 'There is a structural idea on the board, but the website is correctly capping it to conditional / watchlist status. A chart-confirmed shift and a scored news context would be needed for higher conviction.';
      return 'A conditional setup candidate exists, but it remains educational and must be verified on your broker chart before any execution decision.';
    })()
  };

  return report;
}

async function getAnalysis() {
  if (!isConfigured()) {
    return {
      configured: false,
      message: 'Server is not configured. Set OANDA_ENV, OANDA_ACCOUNT_ID, and OANDA_API_TOKEN first.'
    };
  }

  const [account, pricing, dayCandles, weekCandles, intradayCandles] = await Promise.all([
    oandaFetch(`/v3/accounts/${encodeURIComponent(OANDA_ACCOUNT_ID)}`),
    oandaFetch(`/v3/accounts/${encodeURIComponent(OANDA_ACCOUNT_ID)}/pricing?instruments=${encodeURIComponent(INSTRUMENT)}`),
    oandaFetch(`/v3/instruments/${encodeURIComponent(INSTRUMENT)}/candles?price=M&granularity=D&count=10`),
    oandaFetch(`/v3/instruments/${encodeURIComponent(INSTRUMENT)}/candles?price=M&granularity=W&count=6`),
    oandaFetch(`/v3/instruments/${encodeURIComponent(INSTRUMENT)}/candles?price=M&granularity=H1&count=72`)
  ]);

  return {
    configured: true,
    env: OANDA_ENV,
    accountAlias: account?.account?.alias || 'Primary',
    analysis: buildAnalysis({ priceData: pricing, dayCandles, weekCandles, intradayCandles })
  };
}

const server = http.createServer(async (req, res) => {
  try {
    const parsed = new URL(req.url, `http://${req.headers.host}`);
    const pathname = decodeURIComponent(parsed.pathname);

    if (pathname === '/api/status') {
      return json(res, 200, {
        appName: APP_NAME,
        configured: isConfigured(),
        env: OANDA_ENV,
        instrument: INSTRUMENT,
        userTimezone: USER_TIMEZONE,
        refreshMs: REFRESH_MS,
        serverTime: new Date().toISOString()
      });
    }

    if (pathname === '/healthz') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('ok');
      return;
    }

    if (pathname === '/api/analysis') {
      try {
        const data = await getAnalysis();
        return json(res, 200, data);
      } catch (error) {
        return json(res, 500, {
          configured: isConfigured(),
          error: true,
          message: error.message,
          status: error.status || 500,
          details: error.payload || null,
          hint: 'Check server-side OANDA environment, token, account ID, and practice/live match.'
        });
      }
    }

    let normalizedPath = pathname === '/index.html' ? '/' : pathname;
    let filePath = normalizedPath === '/' ? path.join(STATIC_DIR, 'index.html') : path.join(STATIC_DIR, normalizedPath);
    if (!filePath.startsWith(STATIC_DIR)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }
    sendFile(res, filePath, normalizedPath);
  } catch (e) {
    json(res, 500, { error: true, message: e.message || 'Server error' });
  }
});

server.listen(PORT, () => {
  console.log(`${APP_NAME} running on http://localhost:${PORT}`);
});
