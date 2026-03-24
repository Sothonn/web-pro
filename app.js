const state = {
  config: null,
  symbol: 'XAU_USD',
  tf: 'M5',
  autoOn: true,
  timer: null,
  data: null,
  replayIndex: 0,
  chartReady: false,
  journalShot: null,
  lastAlertState: null,
  settings: loadSettings()
};

const els = {
  refreshBtn: document.getElementById('refreshBtn'),
  autoBtn: document.getElementById('autoBtn'),
  notifBtn: document.getElementById('notifBtn'),
  symbolTabs: document.getElementById('symbolTabs'),
  tfTabs: document.getElementById('tfTabs'),
  freshnessPill: document.getElementById('freshnessPill'),
  modePill: document.getElementById('modePill'),
  sessionPill: document.getElementById('sessionPill'),
  newsPill: document.getElementById('newsPill'),
  symbolLabel: document.getElementById('symbolLabel'),
  priceVal: document.getElementById('priceVal'),
  quoteTime: document.getElementById('quoteTime'),
  bidVal: document.getElementById('bidVal'),
  askVal: document.getElementById('askVal'),
  spreadVal: document.getElementById('spreadVal'),
  refreshVal: document.getElementById('refreshVal'),
  biasVal: document.getElementById('biasVal'),
  actionVal: document.getElementById('actionVal'),
  scoreVal: document.getElementById('scoreVal'),
  chartCanvas: document.getElementById('chartCanvas'),
  chartMeta: document.getElementById('chartMeta'),
  ictPanels: document.getElementById('ictPanels'),
  sessionBox: document.getElementById('sessionBox'),
  newsBox: document.getElementById('newsBox'),
  scorecardBox: document.getElementById('scorecardBox'),
  alertPdhPdl: document.getElementById('alertPdhPdl'),
  alertPd: document.getElementById('alertPd'),
  alertSession: document.getElementById('alertSession'),
  alertSpread: document.getElementById('alertSpread'),
  alertAction: document.getElementById('alertAction'),
  alertLog: document.getElementById('alertLog'),
  correlationBox: document.getElementById('correlationBox'),
  replaySlider: document.getElementById('replaySlider'),
  replayPrev: document.getElementById('replayPrev'),
  replayNext: document.getElementById('replayNext'),
  replayCard: document.getElementById('replayCard'),
  historyList: document.getElementById('historyList'),
  journalBias: document.getElementById('journalBias'),
  journalOutcome: document.getElementById('journalOutcome'),
  journalComment: document.getElementById('journalComment'),
  journalLesson: document.getElementById('journalLesson'),
  journalShot: document.getElementById('journalShot'),
  saveJournalBtn: document.getElementById('saveJournalBtn'),
  exportJournalBtn: document.getElementById('exportJournalBtn'),
  clearJournalBtn: document.getElementById('clearJournalBtn'),
  journalPreview: document.getElementById('journalPreview'),
  metaBox: document.getElementById('metaBox'),
  bottomLine: document.getElementById('bottomLine')
};

function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem('webpro-settings') || '{}');
  } catch {
    return {};
  }
}

function saveSettings() {
  localStorage.setItem('webpro-settings', JSON.stringify(state.settings));
}

function setSetting(key, value) {
  state.settings[key] = value;
  saveSettings();
}

function fmtTimeDiff(minutes) {
  if (minutes == null) return '--';
  const m = Math.abs(minutes);
  const h = Math.floor(m / 60);
  const mm = m % 60;
  const label = h ? `${h}h ${mm}m` : `${mm}m`;
  return minutes >= 0 ? label : `-${label}`;
}

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

function cardKV(container, title, value, tone='') {
  const card = el('div', `mini-panel ${tone}`);
  card.append(el('div', 'mini-k', title), el('div', 'mini-v', value == null ? '--' : String(value)));
  container.append(card);
}

function badgeClass(text) {
  const t = String(text || '').toLowerCase();
  if (t.includes('live') || t.includes('actionable') || t.includes('clear') || t.includes('bull')) return 'live';
  if (t.includes('delay') || t.includes('prep') || t.includes('caution') || t.includes('mixed')) return 'warn';
  if (t.includes('sleep') || t.includes('block') || t.includes('high risk') || t.includes('bear')) return 'sleep';
  return '';
}

async function getConfig() {
  const r = await fetch('/api/config', { cache: 'no-store' });
  const data = await r.json();
  state.config = data;
  state.symbol = state.settings.symbol || data.defaultSymbol || 'XAU_USD';
  renderSymbolTabs();
  renderTfTabs();
  bindAlertToggles();
}

function renderSymbolTabs() {
  els.symbolTabs.innerHTML = '';
  (state.config?.symbols || []).forEach(symbol => {
    const b = el('button', `seg-btn ${state.symbol === symbol ? 'active' : ''}`, symbol.replace('_', '/'));
    b.onclick = () => { state.symbol = symbol; setSetting('symbol', symbol); refreshNow(); };
    els.symbolTabs.append(b);
  });
}

function renderTfTabs() {
  els.tfTabs.innerHTML = '';
  ['M1','M5','M15','H1'].forEach(tf => {
    const b = el('button', `seg-btn ${state.tf === tf ? 'active' : ''}`, tf.replace('M','') + (tf.startsWith('M') ? 'm' : 'H1'));
    b.onclick = () => { state.tf = tf; refreshNow(); };
    els.tfTabs.append(b);
  });
}

async function fetchDashboard() {
  const r = await fetch(`/api/dashboard?symbol=${encodeURIComponent(state.symbol)}&tf=${encodeURIComponent(state.tf)}`, { cache: 'no-store' });
  const data = await r.json();
  if (!r.ok || data.error) throw new Error(data.message || 'Failed to load dashboard');
  if (!data.configured) throw new Error(data.message || 'Server not configured');
  state.data = data;
  state.replayIndex = (data.replay?.frames?.length || 1) - 1;
  renderAll();
  checkAlerts();
  scheduleNext();
}

function scheduleNext() {
  clearTimeout(state.timer);
  const ms = state.autoOn ? (state.data?.refresh?.suggestedMs || 12000) : 0;
  syncAutoLabel(ms);
  if (state.autoOn) state.timer = setTimeout(refreshNow, ms);
}

function syncAutoLabel(ms) {
  els.autoBtn.textContent = `Auto: ${state.autoOn ? 'On' : 'Off'}`;
  els.refreshVal.textContent = state.autoOn ? `${Math.round(ms/1000)}s` : 'Off';
}

function renderHeader() {
  const d = state.data;
  els.symbolLabel.textContent = d.symbol.replace('_','/');
  els.priceVal.textContent = d.top.price?.toFixed?.(2) || d.top.price || '--';
  els.quoteTime.textContent = d.metadata.userLocalDateTime;
  els.bidVal.textContent = d.top.bid?.toFixed?.(2) || d.top.bid || '--';
  els.askVal.textContent = d.top.ask?.toFixed?.(2) || d.top.ask || '--';
  els.spreadVal.textContent = d.top.spread?.toFixed?.(2) || d.top.spread || '--';
  els.biasVal.textContent = d.top.combinedBias;
  els.actionVal.textContent = d.top.actionability;
  els.scoreVal.textContent = `${d.scorecard.total} / 100`;
  [
    [els.freshnessPill, d.refresh.statusLabel],
    [els.modePill, d.top.mode],
    [els.sessionPill, d.sessions.current],
    [els.newsPill, d.news.verdict]
  ].forEach(([node, text]) => {
    node.textContent = text;
    node.className = `pill ${badgeClass(text)}`;
  });
}

function drawChart() {
  const d = state.data.chart;
  const canvas = els.chartCanvas;
  const rect = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  const width = Math.max(320, Math.round(rect.width || window.innerWidth - 32));
  const height = 320;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  ctx.clearRect(0,0,width,height);

  const pad = { t: 20, r: 10, b: 24, l: 10 };
  const candles = d.candles.slice(-60);
  const vals = candles.flatMap(c => [c.h, c.l]).filter(v => v != null);
  if (!vals.length) return;
  const max = Math.max(...vals, d.markers.pdh || -Infinity, d.markers.current || -Infinity);
  const min = Math.min(...vals, d.markers.pdl || Infinity, d.markers.current || Infinity);
  const range = max - min || 1;
  const cw = (width - pad.l - pad.r) / candles.length;
  const yOf = (v) => pad.t + (max - v) / range * (height - pad.t - pad.b);
  const xOf = (i) => pad.l + i * cw + cw / 2;

  // backdrop
  const grad = ctx.createLinearGradient(0,0,0,height);
  grad.addColorStop(0,'rgba(19,44,95,0.25)');
  grad.addColorStop(1,'rgba(9,17,36,0.1)');
  ctx.fillStyle = grad;
  ctx.fillRect(0,0,width,height);

  // grid
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  for (let i=0;i<4;i++) {
    const y = pad.t + i * ((height-pad.t-pad.b)/3);
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(width-pad.r, y); ctx.stroke();
  }

  // reference lines
  const refs = [
    { v: d.markers.pdh, color: '#f5b942', label: 'PDH' },
    { v: d.markers.pdl, color: '#ff6b6b', label: 'PDL' },
    { v: d.markers.current, color: '#54a8ff', label: 'PX' }
  ];
  refs.forEach(ref => {
    if (ref.v == null) return;
    const y = yOf(ref.v);
    ctx.setLineDash([5,5]);
    ctx.strokeStyle = ref.color;
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(width-pad.r, y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = ref.color;
    ctx.font = '11px Inter';
    ctx.fillText(`${ref.label} ${Number(ref.v).toFixed(2)}`, width - 94, y - 4);
  });

  // candles
  candles.forEach((c, i) => {
    const x = xOf(i);
    const yo = yOf(c.o), yc = yOf(c.c), yh = yOf(c.h), yl = yOf(c.l);
    const up = c.c >= c.o;
    ctx.strokeStyle = up ? '#33d18f' : '#ff6b6b';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x, yh); ctx.lineTo(x, yl); ctx.stroke();
    ctx.fillStyle = up ? '#33d18f' : '#ff6b6b';
    const bodyTop = Math.min(yo, yc);
    const bodyH = Math.max(2, Math.abs(yc - yo));
    ctx.fillRect(x - cw*0.28, bodyTop, cw*0.56, bodyH);
  });

  // highest / lowest markers
  [['H', d.markers.highest, '#33d18f'], ['L', d.markers.lowest, '#33d18f']].forEach(([lbl, val, color]) => {
    if (val == null) return;
    const y = yOf(val);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(width - 8, y, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillText(`${lbl} ${Number(val).toFixed(2)}`, width - 82, y - 4);
  });

  els.chartMeta.textContent = `${d.timeframe} · ${candles.length} candles · current ${d.markers.current?.toFixed?.(2) || '--'}`;
}

function renderIctPanels() {
  const p = state.data.panels;
  const box = els.ictPanels;
  box.innerHTML = '';
  cardKV(box, 'Liquidity Sweep', `${p.liquiditySweep.pdlSweep} / ${p.liquiditySweep.pdhSweep}`);
  cardKV(box, 'PDH / PDL', `${p.pdStatus.pdh ?? '--'} / ${p.pdStatus.pdl ?? '--'}`);
  cardKV(box, 'PWH / PWL', `${p.pdStatus.pwh ?? '--'} / ${p.pdStatus.pwl ?? '--'}`);
  cardKV(box, 'Premium / Discount', p.premiumDiscount.state);
  cardKV(box, 'Draw on Liquidity', p.drawOnLiquidity);
  cardKV(box, 'Session Bias', p.sessionBias);
  cardKV(box, 'Actionability', p.actionability, badgeClass(p.actionability));
  cardKV(box, 'Displacement', p.displacement);
}

function renderSessions() {
  const s = state.data.sessions;
  els.sessionBox.innerHTML = '';
  cardKV(els.sessionBox, 'Current', s.current);
  cardKV(els.sessionBox, 'Next', s.next);
  cardKV(els.sessionBox, 'Countdown', fmtTimeDiff(s.countdownMinutes));
  cardKV(els.sessionBox, 'State', s.state, badgeClass(s.state));
  cardKV(els.sessionBox, 'Mode', s.mode, badgeClass(s.mode));
  cardKV(els.sessionBox, 'Windows', s.windows.join(' · '));
}

function renderNews() {
  const n = state.data.news;
  els.newsBox.innerHTML = '';
  const top = el('div', 'news-top');
  top.append(el('div', `pill ${badgeClass(n.verdict)}`, n.verdict), el('div', 'muted', n.note));
  els.newsBox.append(top);
  if (n.nextEvent) els.newsBox.append(el('div', 'line-item', `Next: ${n.nextEvent} (${fmtTimeDiff(n.countdownMinutes)})`));
  els.newsBox.append(el('div', 'line-title', 'USD red folder'));
  if (!n.redFolder.length) els.newsBox.append(el('div', 'muted', 'No red-folder events returned.'));
  n.redFolder.forEach(x => els.newsBox.append(el('div', 'line-item', x)));
  els.newsBox.append(el('div', 'line-title', 'Medium impact'));
  if (!n.mediumImpact.length) els.newsBox.append(el('div', 'muted', 'No medium-impact events returned.'));
  n.mediumImpact.forEach(x => els.newsBox.append(el('div', 'line-item', x)));
  if (n.headlines?.length) {
    els.newsBox.append(el('div', 'line-title', 'Headlines'));
    n.headlines.forEach(h => {
      const a = document.createElement('a');
      a.href = h.url || '#';
      a.target = '_blank';
      a.rel = 'noreferrer';
      a.className = 'line-item link';
      a.textContent = `${h.title} — ${h.site}`;
      els.newsBox.append(a);
    });
  }
}

function renderScorecard() {
  const s = state.data.scorecard;
  els.scorecardBox.innerHTML = '';
  Object.entries({
    Timing: s.timing,
    'Sweep quality': s.sweepQuality,
    'Bias alignment': s.biasAlignment,
    'Session fit': s.sessionFit,
    'News risk': s.newsRisk,
    'Data confidence': s.dataConfidence,
    Total: s.total
  }).forEach(([k, v]) => {
    const row = el('div', 'score-row');
    row.append(el('div', 'score-k', k), el('div', 'score-v', `${v}`));
    els.scorecardBox.append(row);
  });
  els.scorecardBox.append(el('div', 'muted', `${s.grade} / ${s.confidence} — ${s.note}`));
}

function addAlertLog(text) {
  const row = el('div', 'line-item', `${new Date().toLocaleTimeString()} · ${text}`);
  els.alertLog.prepend(row);
  while (els.alertLog.childElementCount > 8) els.alertLog.lastChild.remove();
}

function notify(title, body) {
  if ('Notification' in window && Notification.permission === 'granted') {
    try { new Notification(title, { body }); } catch {}
  }
}

function alertEnabled(key) {
  return els[key].checked;
}

function bindAlertToggles() {
  ['alertPdhPdl','alertPd','alertSession','alertSpread','alertAction'].forEach(k => {
    els[k].checked = state.settings[k] !== false;
    els[k].onchange = () => setSetting(k, els[k].checked);
  });
}

function checkAlerts() {
  const d = state.data;
  const prev = state.lastAlertState || {};
  const next = {
    actionability: d.top.actionability,
    premiumDiscount: d.alertsReference.premiumDiscount,
    spread: d.top.spread,
    session: d.sessions.current,
    price: d.top.price
  };

  const ref = d.alertsReference;
  if (alertEnabled('alertPdhPdl') && next.price != null) {
    if (ref.pdh != null && prev.price != null && prev.price < ref.pdh && next.price >= ref.pdh) {
      addAlertLog(`Price touched PDH ${ref.pdh}`); notify('Web Pro', `Price touched PDH ${ref.pdh}`);
    }
    if (ref.pdl != null && prev.price != null && prev.price > ref.pdl && next.price <= ref.pdl) {
      addAlertLog(`Price touched PDL ${ref.pdl}`); notify('Web Pro', `Price touched PDL ${ref.pdl}`);
    }
  }
  if (alertEnabled('alertPd') && prev.premiumDiscount && prev.premiumDiscount !== next.premiumDiscount) {
    addAlertLog(`Premium/Discount changed to ${next.premiumDiscount}`); notify('Web Pro', `Premium/Discount: ${next.premiumDiscount}`);
  }
  if (alertEnabled('alertSession') && prev.session && prev.session !== next.session) {
    addAlertLog(`Session changed to ${next.session}`); notify('Web Pro', `Session: ${next.session}`);
  }
  if (alertEnabled('alertSpread') && next.spread != null && next.spread > ref.spreadWarn && (!prev.spread || prev.spread <= ref.spreadWarn)) {
    addAlertLog(`Spread widened to ${next.spread}`); notify('Web Pro', `Spread warning: ${next.spread}`);
  }
  if (alertEnabled('alertAction') && prev.actionability && prev.actionability !== next.actionability) {
    addAlertLog(`Actionability changed to ${next.actionability}`); notify('Web Pro', `Actionability: ${next.actionability}`);
  }
  state.lastAlertState = next;
}

function renderCorrelation() {
  const c = state.data.correlation;
  els.correlationBox.innerHTML = '';
  [['Gold vs DXY', c.goldVsDxy], ['Gold vs Yields', c.goldVsYields]].forEach(([name, item]) => {
    const row = el('div', 'line-item');
    row.textContent = `${name}: ${item.relation} · ${item.changePct ?? '--'}%`;
    els.correlationBox.append(row);
  });
  els.correlationBox.append(el('div', 'line-title', 'SMT-style proxies'));
  c.proxies.forEach(p => {
    els.correlationBox.append(el('div', 'line-item', `${p.symbol}: ${p.relation} · ${p.changePct ?? '--'}% · ${p.smtProxy}`));
  });
}

function renderReplay() {
  const frames = state.data.replay.frames || [];
  els.replaySlider.max = Math.max(0, frames.length - 1);
  els.replaySlider.value = Math.min(state.replayIndex, frames.length - 1);
  const frame = frames[state.replayIndex] || state.data.replay.yesterday || {};
  els.replayCard.innerHTML = '';
  cardKV(els.replayCard, 'Time', frame.time ? new Date(frame.time).toLocaleString() : 'Yesterday');
  cardKV(els.replayCard, 'Bias', frame.bias || '--');
  cardKV(els.replayCard, 'Close', frame.close ?? '--');
  cardKV(els.replayCard, 'Range', frame.high != null && frame.low != null ? `${frame.high} / ${frame.low}` : '--');
  cardKV(els.replayCard, 'Note', frame.note || '--');
  els.historyList.innerHTML = '';
  (state.data.history || []).slice(0, 8).forEach(h => {
    els.historyList.append(el('div', 'line-item', `${new Date(h.at).toLocaleTimeString()} · ${h.bias} · ${h.actionability} · ${h.price}`));
  });
}

function journalKey() {
  return `webpro-journal-${state.symbol}`;
}

function loadJournal() {
  try { return JSON.parse(localStorage.getItem(journalKey()) || '{}'); } catch { return {}; }
}

function renderJournal() {
  const j = loadJournal();
  const seed = state.data.journalSeed;
  els.journalBias.value = j.bias || seed.bias || '';
  els.journalOutcome.value = j.outcome || '';
  els.journalComment.value = j.comment || '';
  els.journalLesson.value = j.lesson || '';
  state.journalShot = j.screenshot || null;
  els.journalPreview.innerHTML = '';
  Object.entries({
    date: j.date || seed.date,
    bias: j.bias || seed.bias,
    actionability: seed.actionability,
    grade: seed.grade,
    confidence: seed.confidence,
    outcome: j.outcome || '--'
  }).forEach(([k,v]) => els.journalPreview.append(el('div', 'line-item', `${k}: ${v}`)));
  if (state.journalShot) {
    const img = document.createElement('img');
    img.src = state.journalShot;
    img.className = 'shot-preview';
    els.journalPreview.append(img);
  }
}

function saveJournal() {
  const payload = {
    date: new Date().toISOString(),
    symbol: state.symbol,
    bias: els.journalBias.value,
    outcome: els.journalOutcome.value,
    comment: els.journalComment.value,
    lesson: els.journalLesson.value,
    screenshot: state.journalShot
  };
  localStorage.setItem(journalKey(), JSON.stringify(payload));
  renderJournal();
}

function exportJournal() {
  const data = loadJournal();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${state.symbol.toLowerCase()}-journal.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function clearJournal() {
  localStorage.removeItem(journalKey());
  state.journalShot = null;
  renderJournal();
}

function renderMeta() {
  els.metaBox.innerHTML = '';
  const meta = state.data.metadata;
  Object.entries(meta).forEach(([k,v]) => els.metaBox.append(el('div', 'line-item', `${k}: ${v}`)));
  els.metaBox.append(el('div', 'line-title', 'Sources'));
  state.data.sourceAudit.forEach(s => els.metaBox.append(el('div', 'line-item', `${s.name} · ${s.status} · ${s.purpose}`)));
}

function renderAll() {
  renderHeader();
  drawChart();
  renderIctPanels();
  renderSessions();
  renderNews();
  renderScorecard();
  renderCorrelation();
  renderReplay();
  renderJournal();
  renderMeta();
  els.bottomLine.textContent = state.data.bottomLine;
}

async function refreshNow() {
  try {
    await fetchDashboard();
  } catch (err) {
    console.error(err);
    els.bottomLine.textContent = err.message;
  }
}

els.refreshBtn.onclick = () => refreshNow();
els.autoBtn.onclick = () => { state.autoOn = !state.autoOn; scheduleNext(); syncAutoLabel(state.data?.refresh?.suggestedMs || 12000); };
els.notifBtn.onclick = async () => {
  if (!('Notification' in window)) return addAlertLog('Notifications not supported in this browser.');
  const perm = await Notification.requestPermission();
  addAlertLog(`Notification permission: ${perm}`);
};
els.replaySlider.oninput = (e) => { state.replayIndex = Number(e.target.value); renderReplay(); };
els.replayPrev.onclick = () => { state.replayIndex = Math.max(0, state.replayIndex - 1); renderReplay(); els.replaySlider.value = state.replayIndex; };
els.replayNext.onclick = () => { state.replayIndex = Math.min((state.data?.replay?.frames?.length || 1) - 1, state.replayIndex + 1); renderReplay(); els.replaySlider.value = state.replayIndex; };
els.saveJournalBtn.onclick = saveJournal;
els.exportJournalBtn.onclick = exportJournal;
els.clearJournalBtn.onclick = clearJournal;
els.journalShot.onchange = (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => { state.journalShot = reader.result; renderJournal(); };
  reader.readAsDataURL(file);
};

window.addEventListener('resize', () => { if (state.data) drawChart(); });

(async function init() {
  await getConfig();
  await refreshNow();
})();
