const els = {
  livePrice: document.getElementById('livePrice'),
  quoteTime: document.getElementById('quoteTime'),
  bidVal: document.getElementById('bidVal'),
  askVal: document.getElementById('askVal'),
  spreadVal: document.getElementById('spreadVal'),
  modeVal: document.getElementById('modeVal'),
  biasVal: document.getElementById('biasVal'),
  actionabilityVal: document.getElementById('actionabilityVal'),
  gradeConfidenceVal: document.getElementById('gradeConfidenceVal'),
  serviceInfo: document.getElementById('serviceInfo'),
  sessionMeta: document.getElementById('sessionMeta'),
  marketData: document.getElementById('marketData'),
  integrity: document.getElementById('integrity'),
  news: document.getElementById('news'),
  structure: document.getElementById('structure'),
  autoIntel: document.getElementById('autoIntel'),
  scorecard: document.getElementById('scorecard'),
  journal: document.getElementById('journal'),
  narrative: document.getElementById('narrative'),
  tradePlan: document.getElementById('tradePlan'),
  sourceAudit: document.getElementById('sourceAudit'),
  bottomLine: document.getElementById('bottomLine'),
  banner: document.getElementById('banner'),
  refreshBtn: document.getElementById('refreshBtn'),
  autoBtn: document.getElementById('autoBtn'),
  footerMeta: document.getElementById('footerMeta')
};

let autoOn = true;
let timer = null;
let refreshMs = 15000;
let lastStatus = null;

function prettify(s) {
  return String(s).replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').replace(/^./, m => m.toUpperCase());
}

function escapeHtml(s) {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function kv(container, obj) {
  container.innerHTML = '';
  Object.entries(obj).forEach(([key, value]) => {
    const row = document.createElement('div');
    row.className = 'kv-item';
    const k = document.createElement('div');
    k.className = 'kv-key';
    k.textContent = prettify(key);
    const v = document.createElement('div');
    v.className = 'kv-val';
    v.textContent = typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value);
    row.append(k, v);
    container.appendChild(row);
  });
}

function renderStack(container, entries) {
  container.innerHTML = '';
  entries.forEach(([title, content]) => {
    const card = document.createElement('div');
    card.className = 'stack-card';
    const h = document.createElement('h3');
    h.textContent = title;
    const body = document.createElement('div');
    if (Array.isArray(content)) {
      body.innerHTML = content.map(x => `<div>${escapeHtml(String(x))}</div>`).join('');
    } else if (typeof content === 'object' && content !== null) {
      body.className = 'kv';
      Object.entries(content).forEach(([k0, v0]) => {
        const row = document.createElement('div');
        row.className = 'kv-item';
        const kk = document.createElement('div');
        kk.className = 'kv-key';
        kk.textContent = prettify(k0);
        const vv = document.createElement('div');
        vv.className = 'kv-val';
        vv.textContent = typeof v0 === 'object' && v0 !== null ? JSON.stringify(v0) : String(v0);
        row.append(kk, vv);
        body.appendChild(row);
      });
    } else {
      body.textContent = String(content);
    }
    card.append(h, body);
    container.append(card, body);
    card.innerHTML = '';
    card.append(h, body);
    container.appendChild(card);
  });
}

function setBanner(text, kind = 'warn') {
  els.banner.textContent = text;
  els.banner.classList.remove('hidden');
  els.banner.classList.toggle('banner-error', kind === 'error');
}

function clearBanner() {
  els.banner.classList.add('hidden');
  els.banner.textContent = '';
  els.banner.classList.remove('banner-error');
}

function stringifyPlan(plan) {
  return typeof plan === 'string' ? plan : JSON.stringify(plan, null, 2);
}

async function loadStatus() {
  const res = await fetch('/api/status', { cache: 'no-store' });
  const data = await res.json();
  lastStatus = data;
  refreshMs = Number(data.refreshMs || 15000);
  kv(els.serviceInfo, {
    appName: data.appName,
    environment: data.env,
    instrument: data.instrument,
    userTimezone: data.userTimezone,
    configured: data.configured ? 'Yes' : 'No'
  });
  els.footerMeta.textContent = `${data.env.toUpperCase()} · ${data.instrument} · refresh ${Math.round(refreshMs / 1000)}s`;
}

async function loadAnalysis() {
  try {
    clearBanner();
    if (!lastStatus) await loadStatus();
    const res = await fetch('/api/analysis', { cache: 'no-store' });
    const data = await res.json();
    if (!res.ok || data.error) {
      throw new Error(data.message || 'Analysis request failed');
    }
    if (!data.configured) {
      setBanner('Server is not configured yet. Add OANDA_ENV, OANDA_ACCOUNT_ID, and OANDA_API_TOKEN on the hosting platform. The public website itself stays form-free.', 'warn');
      return;
    }

    const a = data.analysis;
    els.livePrice.textContent = a.marketData.currentPrice;
    els.quoteTime.textContent = a.marketData.quoteTime || 'Quote time unavailable';
    els.bidVal.textContent = a.marketData.bid;
    els.askVal.textContent = a.marketData.ask;
    els.spreadVal.textContent = a.marketData.spread;
    els.modeVal.textContent = a.meta.analysisMode;
    els.biasVal.textContent = a.autoIntelligence.combinedBias;
    els.actionabilityVal.textContent = a.meta.actionabilityStatus;
    els.gradeConfidenceVal.textContent = `${a.tradeJournal.grade} / ${a.tradeJournal.confidence}`;

    kv(els.sessionMeta, a.meta);
    kv(els.marketData, a.marketData);
    kv(els.integrity, a.dataIntegrity);
    kv(els.news, a.newsIntelligence);
    renderStack(els.structure, Object.entries(a.structuralInference));
    kv(els.autoIntel, a.autoIntelligence);
    kv(els.scorecard, a.setupScorecard);
    kv(els.journal, a.tradeJournal);
    els.narrative.textContent = a.narrativeAnalysis;
    els.tradePlan.textContent = stringifyPlan(a.hypotheticalTradePlan);
    renderStack(els.sourceAudit, a.sourceAudit.map((s, i) => [`Source ${i + 1}`, s]));
    els.bottomLine.textContent = a.bottomLine;

    if (a.newsIntelligence.verdict && String(a.newsIntelligence.verdict).startsWith('CAUTION')) {
      setBanner('News risk is intentionally conservative in this build. Price and structure are live; macro scoring remains capped until you connect a separate calendar/news backend.', 'warn');
    }
  } catch (err) {
    console.error(err);
    setBanner(err.message || 'Could not load analysis.', 'error');
  }
}

function syncAutoButton() {
  els.autoBtn.dataset.on = autoOn ? 'true' : 'false';
  els.autoBtn.textContent = `Auto refresh: ${autoOn ? 'On' : 'Off'}`;
}

function startLoop() {
  if (timer) clearInterval(timer);
  if (autoOn) timer = setInterval(loadAnalysis, refreshMs);
}

els.refreshBtn.addEventListener('click', async () => {
  await loadStatus();
  await loadAnalysis();
  startLoop();
});

els.autoBtn.addEventListener('click', () => {
  autoOn = !autoOn;
  syncAutoButton();
  startLoop();
});

(async function init() {
  syncAutoButton();
  await loadStatus();
  await loadAnalysis();
  startLoop();
})();
