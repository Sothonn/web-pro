
const state = {
  config: null,
  symbol: 'XAU_USD',
  tf: 'M5',
  autoOn: true,
  timer: null,
  data: null,
  replayIndex: 0,
  journalShot: null,
  lastAlertState: null,
  settings: loadSettings(),
  focusTargetId: null
};

const els = {
  mainGrid: document.getElementById('mainGrid'),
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
  briefPill: document.getElementById('briefPill'),
  briefLead: document.getElementById('briefLead'),
  briefMeta: document.getElementById('briefMeta'),
  briefBullets: document.getElementById('briefBullets'),
  focusPill: document.getElementById('focusPill'),
  focusTitle: document.getElementById('focusTitle'),
  focusReason: document.getElementById('focusReason'),
  focusTargets: document.getElementById('focusTargets'),
  focusNote: document.getElementById('focusNote'),
  focusJumpBtn: document.getElementById('focusJumpBtn'),
  whyToggleBtn: document.getElementById('whyToggleBtn'),
  whySummary: document.getElementById('whySummary'),
  whyBody: document.getElementById('whyBody'),
  whyConfirmed: document.getElementById('whyConfirmed'),
  whyProxy: document.getElementById('whyProxy'),
  whyEstimated: document.getElementById('whyEstimated'),
  whyInvalidation: document.getElementById('whyInvalidation'),
  confidenceSplit: document.getElementById('confidenceSplit'),
  doNothingPill: document.getElementById('doNothingPill'),
  doNothingState: document.getElementById('doNothingState'),
  doNothingReasons: document.getElementById('doNothingReasons'),
  doNothingWaitFor: document.getElementById('doNothingWaitFor'),
  doNothingAllow: document.getElementById('doNothingAllow'),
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
  memoryHero: document.getElementById('memoryHero'),
  memoryMetrics: document.getElementById('memoryMetrics'),
  memoryInsights: document.getElementById('memoryInsights'),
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
  try { return JSON.parse(localStorage.getItem('webpro-settings') || '{}'); } catch { return {}; }
}
function saveSettings() { localStorage.setItem('webpro-settings', JSON.stringify(state.settings)); }
function setSetting(key, value) { state.settings[key] = value; saveSettings(); }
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
function clearNode(node) { while (node.firstChild) node.removeChild(node.firstChild); }
function cardKV(container, title, value, tone='') {
  const card = el('div', `mini-panel ${tone}`.trim());
  card.append(el('div', 'mini-k', title), el('div', 'mini-v', value == null ? '--' : String(value)));
  container.append(card);
}
function badgeClass(text) {
  const t = String(text || '').toLowerCase();
  if (t.includes('live') || t.includes('actionable') || t.includes('clear') || t.includes('bull') || t.includes('ready')) return 'live';
  if (t.includes('delay') || t.includes('prep') || t.includes('caution') || t.includes('mixed') || t.includes('wait')) return 'warn';
  if (t.includes('sleep') || t.includes('block') || t.includes('high risk') || t.includes('bear') || t.includes('do nothing')) return 'sleep';
  return '';
}
function humanKey(key) {
  return key.replace(/_/g, ' ').replace(/\b\w/g, m => m.toUpperCase());
}
function outcomeTag(text) {
  const t = String(text || '').toLowerCase();
  if (!t) return 'Unknown';
  if (/(win|tp|profit|green|good)/.test(t)) return 'Win';
  if (/(loss|sl|stop|bad|red)/.test(t)) return 'Loss';
  if (/(break|scratch|flat|be)/.test(t)) return 'Scratch';
  return 'Note';
}
function getCurrentEq(data) {
  const num = Number(data?.panels?.pdStatus?.eq);
  return Number.isFinite(num) ? num : null;
}
function getPrice(data) {
  const num = Number(data?.top?.price);
  return Number.isFinite(num) ? num : null;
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
  clearNode(els.symbolTabs);
  (state.config?.symbols || []).forEach(symbol => {
    const b = el('button', `seg-btn ${state.symbol === symbol ? 'active' : ''}`, symbol.replace('_', '/'));
    b.onclick = () => { state.symbol = symbol; setSetting('symbol', symbol); refreshNow(); };
    els.symbolTabs.append(b);
  });
}
function renderTfTabs() {
  clearNode(els.tfTabs);
  ['M1','M5','M15','H1'].forEach(tf => {
    const label = tf.startsWith('M') ? `${tf.slice(1)}m` : '1H';
    const b = el('button', `seg-btn ${state.tf === tf ? 'active' : ''}`, label);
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
  els.refreshVal.textContent = state.autoOn ? `${Math.round(ms / 1000)}s` : 'Off';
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
  const grad = ctx.createLinearGradient(0,0,0,height);
  grad.addColorStop(0,'rgba(19,44,95,0.25)');
  grad.addColorStop(1,'rgba(9,17,36,0.1)');
  ctx.fillStyle = grad; ctx.fillRect(0,0,width,height);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1;
  for (let i=0;i<4;i++) {
    const y = pad.t + i * ((height-pad.t-pad.b)/3);
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(width-pad.r, y); ctx.stroke();
  }
  [
    { v: d.markers.pdh, color: '#f5b942', label: 'PDH' },
    { v: d.markers.pdl, color: '#ff6b6b', label: 'PDL' },
    { v: d.markers.current, color: '#54a8ff', label: 'PX' }
  ].forEach(ref => {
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
  const p = state.data.panels; clearNode(els.ictPanels);
  cardKV(els.ictPanels, 'Liquidity Sweep', `${p.liquiditySweep.pdlSweep} / ${p.liquiditySweep.pdhSweep}`);
  cardKV(els.ictPanels, 'PDH / PDL', `${p.pdStatus.pdh ?? '--'} / ${p.pdStatus.pdl ?? '--'}`);
  cardKV(els.ictPanels, 'PWH / PWL', `${p.pdStatus.pwh ?? '--'} / ${p.pdStatus.pwl ?? '--'}`);
  cardKV(els.ictPanels, 'Premium / Discount', p.premiumDiscount.state);
  cardKV(els.ictPanels, 'Draw on Liquidity', p.drawOnLiquidity);
  cardKV(els.ictPanels, 'Session Bias', p.sessionBias);
  cardKV(els.ictPanels, 'Actionability', p.actionability, badgeClass(p.actionability));
  cardKV(els.ictPanels, 'Displacement', p.displacement);
}
function renderSessions() {
  const s = state.data.sessions; clearNode(els.sessionBox);
  cardKV(els.sessionBox, 'Current', s.current);
  cardKV(els.sessionBox, 'Next', s.next);
  cardKV(els.sessionBox, 'Countdown', fmtTimeDiff(s.countdownMinutes));
  cardKV(els.sessionBox, 'State', s.state, badgeClass(s.state));
  cardKV(els.sessionBox, 'Mode', s.mode, badgeClass(s.mode));
  cardKV(els.sessionBox, 'Windows', s.windows.join(' · '));
}
function renderNews() {
  const n = state.data.news; clearNode(els.newsBox);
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
      a.href = h.url || '#'; a.target = '_blank'; a.rel = 'noreferrer'; a.className = 'line-item link';
      a.textContent = `${h.title} — ${h.site}`; els.newsBox.append(a);
    });
  }
}
function renderScorecard() {
  const s = state.data.scorecard; clearNode(els.scorecardBox);
  Object.entries({Timing:s.timing,'Sweep quality':s.sweepQuality,'Bias alignment':s.biasAlignment,'Session fit':s.sessionFit,'News risk':s.newsRisk,'Data confidence':s.dataConfidence,Total:s.total}).forEach(([k,v]) => {
    const row = el('div','score-row'); row.append(el('div','score-k',k), el('div','score-v',`${v}`)); els.scorecardBox.append(row);
  });
  els.scorecardBox.append(el('div','muted',`${s.grade} / ${s.confidence} — ${s.note}`));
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
function alertEnabled(key) { return els[key].checked; }
function bindAlertToggles() {
  ['alertPdhPdl','alertPd','alertSession','alertSpread','alertAction'].forEach(k => {
    els[k].checked = state.settings[k] !== false;
    els[k].onchange = () => setSetting(k, els[k].checked);
  });
}
function checkAlerts() {
  const d = state.data;
  const prev = state.lastAlertState || {};
  const next = { actionability: d.top.actionability, premiumDiscount: d.alertsReference.premiumDiscount, spread: d.top.spread, session: d.sessions.current, price: d.top.price };
  const ref = d.alertsReference;
  if (alertEnabled('alertPdhPdl') && next.price != null) {
    if (ref.pdh != null && prev.price != null && prev.price < ref.pdh && next.price >= ref.pdh) { addAlertLog(`Price touched PDH ${ref.pdh}`); notify('Web Pro', `Price touched PDH ${ref.pdh}`); }
    if (ref.pdl != null && prev.price != null && prev.price > ref.pdl && next.price <= ref.pdl) { addAlertLog(`Price touched PDL ${ref.pdl}`); notify('Web Pro', `Price touched PDL ${ref.pdl}`); }
  }
  if (alertEnabled('alertPd') && prev.premiumDiscount && prev.premiumDiscount !== next.premiumDiscount) { addAlertLog(`Premium/Discount changed to ${next.premiumDiscount}`); notify('Web Pro', `Premium/Discount: ${next.premiumDiscount}`); }
  if (alertEnabled('alertSession') && prev.session && prev.session !== next.session) { addAlertLog(`Session changed to ${next.session}`); notify('Web Pro', `Session: ${next.session}`); }
  if (alertEnabled('alertSpread') && next.spread != null && next.spread > ref.spreadWarn && (!prev.spread || prev.spread <= ref.spreadWarn)) { addAlertLog(`Spread widened to ${next.spread}`); notify('Web Pro', `Spread warning: ${next.spread}`); }
  if (alertEnabled('alertAction') && prev.actionability && prev.actionability !== next.actionability) { addAlertLog(`Actionability changed to ${next.actionability}`); notify('Web Pro', `Actionability: ${next.actionability}`); }
  state.lastAlertState = next;
}
function renderCorrelation() {
  const c = state.data.correlation; clearNode(els.correlationBox);
  [['Gold vs DXY', c.goldVsDxy], ['Gold vs Yields', c.goldVsYields]].forEach(([name, item]) => {
    const row = el('div', 'line-item'); row.textContent = `${name}: ${item.relation} · ${item.changePct ?? '--'}%`; els.correlationBox.append(row);
  });
  els.correlationBox.append(el('div', 'line-title', 'SMT-style proxies'));
  c.proxies.forEach(p => els.correlationBox.append(el('div', 'line-item', `${p.symbol}: ${p.relation} · ${p.changePct ?? '--'}% · ${p.smtProxy}`)));
}
function renderReplay() {
  const frames = state.data.replay.frames || [];
  els.replaySlider.max = Math.max(0, frames.length - 1);
  els.replaySlider.value = Math.min(state.replayIndex, frames.length - 1);
  const frame = frames[state.replayIndex] || state.data.replay.yesterday || {};
  clearNode(els.replayCard);
  cardKV(els.replayCard, 'Time', frame.time ? new Date(frame.time).toLocaleString() : 'Yesterday');
  cardKV(els.replayCard, 'Bias', frame.bias || '--');
  cardKV(els.replayCard, 'Close', frame.close ?? '--');
  cardKV(els.replayCard, 'Range', frame.high != null && frame.low != null ? `${frame.high} / ${frame.low}` : '--');
  cardKV(els.replayCard, 'Note', frame.note || '--');
  clearNode(els.historyList);
  (state.data.history || []).slice(0, 8).forEach(h => els.historyList.append(el('div', 'line-item', `${new Date(h.at).toLocaleTimeString()} · ${h.bias} · ${h.actionability} · ${h.price}`)));
}
function journalKey() { return `webpro-journal-${state.symbol}`; }
function memoryKey() { return 'webpro-memory-v3'; }
function loadJournal() { try { return JSON.parse(localStorage.getItem(journalKey()) || '{}'); } catch { return {}; } }
function loadMemory() { try { return JSON.parse(localStorage.getItem(memoryKey()) || '[]'); } catch { return []; } }
function saveMemory(entries) { localStorage.setItem(memoryKey(), JSON.stringify(entries)); }
function renderJournal() {
  const j = loadJournal(); const seed = state.data.journalSeed;
  els.journalBias.value = j.bias || seed.bias || '';
  els.journalOutcome.value = j.outcome || '';
  els.journalComment.value = j.comment || '';
  els.journalLesson.value = j.lesson || '';
  state.journalShot = j.screenshot || null;
  clearNode(els.journalPreview);
  Object.entries({ date: j.date || seed.date, bias: j.bias || seed.bias, actionability: seed.actionability, grade: seed.grade, confidence: seed.confidence, outcome: j.outcome || '--' }).forEach(([k,v]) => els.journalPreview.append(el('div', 'line-item', `${k}: ${v}`)));
  if (state.journalShot) {
    const img = document.createElement('img'); img.src = state.journalShot; img.className = 'shot-preview'; els.journalPreview.append(img);
  }
}
function saveJournal() {
  const payload = {
    date: new Date().toISOString(), symbol: state.symbol, bias: els.journalBias.value || state.data.top.combinedBias,
    outcome: els.journalOutcome.value, comment: els.journalComment.value, lesson: els.journalLesson.value, screenshot: state.journalShot,
    session: state.data.sessions.current, actionability: state.data.top.actionability, score: state.data.scorecard.total, mode: state.data.top.mode
  };
  localStorage.setItem(journalKey(), JSON.stringify(payload));
  const history = loadMemory();
  history.unshift(payload);
  saveMemory(history.slice(0, 120));
  renderJournal(); renderMemory();
}
function exportJournal() {
  const data = { current: loadJournal(), memory: loadMemory().filter(x => x.symbol === state.symbol) };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = `${state.symbol.toLowerCase()}-journal.json`; a.click(); URL.revokeObjectURL(url);
}
function clearJournal() { localStorage.removeItem(journalKey()); state.journalShot = null; renderJournal(); }
function renderMeta() {
  clearNode(els.metaBox);
  const meta = state.data.metadata;
  Object.entries(meta).forEach(([k,v]) => els.metaBox.append(el('div', 'line-item', `${k}: ${v}`)));
  els.metaBox.append(el('div', 'line-title', 'Sources'));
  state.data.sourceAudit.forEach(s => els.metaBox.append(el('div', 'line-item', `${s.name} · ${s.status} · ${s.purpose}`)));
}
function scaleScore(value, max=100) {
  const v = Number(value) || 0;
  return Math.max(0, Math.min(max, Math.round(v)));
}
function confidenceItem(title, value) {
  const box = el('div', 'confidence-card');
  box.append(el('div','mini-k',title), el('div','mini-v',`${value}%`));
  const bar = el('div','conf-bar');
  const fill = el('div','conf-fill'); fill.style.width = `${value}%`; bar.append(fill); box.append(bar);
  return box;
}
function deriveDailyBrief(data) {
  const bullets = [];
  const posture = data.top.actionability === 'ACTIONABLE' ? 'Ready to stalk' : data.top.actionability === 'BLOCKED' ? 'Defensive / no trade' : data.top.mode === 'PREP' ? 'Preparation mode' : 'Conditional watch';
  bullets.push(`${data.symbol.replace('_','/')} bias is ${data.top.combinedBias.toLowerCase()} with ${data.scorecard.grade} / ${data.scorecard.confidence}.`);
  bullets.push(`Current session: ${data.sessions.current}. Next context: ${data.sessions.next}.`);
  bullets.push(`Premium / discount is ${String(data.panels.premiumDiscount.state).toLowerCase()}; draw on liquidity: ${data.panels.drawOnLiquidity}.`);
  if (data.news.verdict === 'HIGH RISK') bullets.push(`High-impact macro timing is too close. Reduce expectations until news clears.`);
  else if (data.news.nextEvent) bullets.push(`Next event: ${data.news.nextEvent} (${fmtTimeDiff(data.news.countdownMinutes)}).`);
  else bullets.push(data.news.note);
  const meta = [
    { text: posture, tone: badgeClass(posture) || 'warn' },
    { text: `Best window: ${data.top.mode === 'LIVE' ? data.sessions.current : data.sessions.next}`, tone: 'live' },
    { text: `Main danger: ${data.news.verdict === 'HIGH RISK' ? 'Macro risk' : data.top.actionability === 'BLOCKED' ? 'Thin / blocked context' : 'Waiting for cleaner structure'}`, tone: data.news.verdict === 'HIGH RISK' || data.top.actionability === 'BLOCKED' ? 'sleep' : 'warn' }
  ];
  const lead = data.top.actionability === 'ACTIONABLE'
    ? `Conditions are aligned enough to stalk structure, but still confirm on execution.`
    : data.top.actionability === 'BLOCKED'
      ? `Today is a discipline-first day. The best trade may be doing nothing.`
      : `The market is giving context, not permission. Let the next condition appear first.`;
  return { lead, bullets, posture, meta };
}
function deriveWhyBias(data) {
  const confirmed = [];
  const proxy = [];
  const estimated = [];
  const invalidation = [];
  const eq = getCurrentEq(data);
  const px = getPrice(data);
  if (String(data.panels.liquiditySweep.pdlSweep).includes('Confirmed')) confirmed.push('Sell-side liquidity below PDL has been swept.');
  if (String(data.panels.liquiditySweep.pdhSweep).includes('Confirmed')) confirmed.push('Buy-side liquidity above PDH has been swept.');
  if (eq != null && px != null) confirmed.push(`Price is ${px > eq ? 'above' : px < eq ? 'below' : 'at'} equilibrium (${eq.toFixed(2)}).`);
  confirmed.push(`Premium / discount state is ${data.panels.premiumDiscount.state}.`);
  proxy.push(`Displacement quality is treated as ${data.panels.displacement.toLowerCase()} from intraday candles.`);
  proxy.push(`Session bias reads ${data.panels.sessionBias.toLowerCase()}.`);
  proxy.push(`News engine verdict is ${data.news.verdict.toLowerCase()}.`);
  estimated.push(`Draw on liquidity narrative: ${data.panels.drawOnLiquidity}.`);
  estimated.push(`Combined bias compresses structural, session, and macro context into ${data.top.combinedBias}.`);
  if (String(data.top.combinedBias).includes('BULL')) {
    invalidation.push('Bullish lean weakens if price loses equilibrium acceptance and fails to hold discount reactions.');
    invalidation.push('A fresh PDH sweep with rejection would reduce the long-side narrative.');
  } else if (String(data.top.combinedBias).includes('BEAR')) {
    invalidation.push('Bearish lean weakens if price reclaims equilibrium and stops respecting premium reactions.');
    invalidation.push('A fresh PDL sweep with rejection would reduce the short-side narrative.');
  } else {
    invalidation.push('Mixed bias clears only after one side of liquidity is swept and accepted or rejected decisively.');
  }
  const dataConf = Math.min(100, Math.round((Number(data.scorecard.dataConfidence) || 0) * 6.25));
  const structureConf = Math.min(100, Math.round(((Number(data.scorecard.sweepQuality) || 0) + (Number(data.scorecard.biasAlignment) || 0)) / 36 * 100));
  const sessionConf = Math.min(100, Math.round(((Number(data.scorecard.timing) || 0) + (Number(data.scorecard.sessionFit) || 0)) / 34 * 100));
  const macroConf = data.news.verdict === 'CLEAR' ? 82 : data.news.verdict === 'CAUTION' ? 56 : 24;
  const executionConf = data.top.actionability === 'ACTIONABLE' ? 84 : data.top.actionability === 'PREP' ? 42 : data.top.actionability === 'BLOCKED' ? 16 : 52;
  const summary = `Bias is ${data.top.combinedBias.toLowerCase()} because the site combines confirmed liquidity math, where price sits versus equilibrium, current session context, and macro risk into one disciplined read instead of forcing a setup.`;
  return {
    summary,
    confirmed,
    proxy,
    estimated,
    invalidation,
    confidenceSplit: {
      Data: dataConf,
      Structure: structureConf,
      Session: sessionConf,
      Macro: macroConf,
      Execution: executionConf
    }
  };
}
function deriveDoNothing(data) {
  const reasons = [];
  const waitFor = [];
  const allow = [];
  const sweepConfirmed = String(data.panels.liquiditySweep.pdlSweep).includes('Confirmed') || String(data.panels.liquiditySweep.pdhSweep).includes('Confirmed');
  if (data.news.verdict === 'HIGH RISK') reasons.push('A red-folder event is too close, so edge is degraded.');
  if (data.top.actionability === 'BLOCKED') reasons.push('Current context is blocked by weekend / thin-liquidity rules.');
  if (data.top.mode === 'PREP') reasons.push('The market is outside the strongest execution window.');
  if (!sweepConfirmed) reasons.push('No confirmed prior-day liquidity sweep has completed yet.');
  if (String(data.top.combinedBias).includes('MIXED')) reasons.push('Combined bias is mixed, so conviction should stay reduced.');
  if ((Number(data.top.spread) || 0) > 3) reasons.push(`Spread is elevated at ${data.top.spread}.`);
  waitFor.push('A clean liquidity raid plus acceptance or rejection in the intended direction.');
  waitFor.push('An active session window with price still respecting the bias.');
  if (data.news.verdict !== 'CLEAR') waitFor.push('News countdown to move outside the danger zone.');
  allow.push('Structure and session must align at the same time.');
  allow.push('Do not override a blocked or mixed state just because price is moving fast.');
  allow.push('Only treat price as actionable when the site shifts out of conditional / blocked posture.');
  let stateText = 'Wait — protect capital first.';
  let pill = 'warn';
  if (data.top.actionability === 'ACTIONABLE') { stateText = 'Trade only if your execution chart confirms this read.'; pill = 'live'; }
  else if (data.top.actionability === 'BLOCKED') { stateText = 'Do nothing now — this is a capital-preservation window.'; pill = 'sleep'; }
  else if (data.top.actionability === 'PREP') { stateText = 'Prep only — plan levels now, but do not rush execution.'; pill = 'warn'; }
  return { stateText, pill, reasons, waitFor, allow };
}
function deriveFocusEngine(data) {
  const focus = { title:'Score the setup before you trust it.', reason:'Conflicting conditions mean the scorecard should lead the read.', targetId:'section-scorecard', tone:'warn', note:'Focus changes automatically as context changes.', chips:['Scorecard','Why this bias?'] };
  const sweepConfirmed = String(data.panels.liquiditySweep.pdlSweep).includes('Confirmed') || String(data.panels.liquiditySweep.pdhSweep).includes('Confirmed');
  if (data.news.verdict === 'HIGH RISK' || data.top.actionability === 'BLOCKED') {
    focus.title = 'Risk shield is primary.';
    focus.reason = 'Macro or thin-liquidity conditions matter more than a setup idea right now.';
    focus.targetId = 'section-news';
    focus.tone = 'sleep';
    focus.note = 'Read the news verdict before touching the chart.';
    focus.chips = ['News risk','Do nothing'];
  } else if (data.top.mode === 'PREP') {
    focus.title = 'Prepare the next window.';
    focus.reason = 'Session timing is not fully open yet, so the session box should guide expectations.';
    focus.targetId = 'section-session';
    focus.tone = 'warn';
    focus.note = 'Use this time to mark the next valid session and key levels.';
    focus.chips = ['Session box','Daily brief'];
  } else if (!sweepConfirmed) {
    focus.title = 'Liquidity comes first.';
    focus.reason = 'Without a clean sweep, structure can still be noise. Read the ICT / IPDA panel before trusting direction.';
    focus.targetId = 'section-ict';
    focus.tone = 'warn';
    focus.note = 'A raid + reclaim / rejection should come before aggressive conviction.';
    focus.chips = ['Liquidity sweep','Why this bias?'];
  } else if (data.top.actionability === 'ACTIONABLE') {
    focus.title = 'Chart is now the primary workspace.';
    focus.reason = 'The site sees enough alignment to stalk price behavior directly on the chart.';
    focus.targetId = 'section-chart';
    focus.tone = 'live';
    focus.note = 'Stay execution-aware: the chart should confirm the narrative, not replace it.';
    focus.chips = ['Chart','Scorecard','Session'];
  }
  return focus;
}
function renderDailyBrief() {
  const d = deriveDailyBrief(state.data);
  els.briefLead.textContent = d.lead;
  els.briefPill.textContent = d.posture;
  els.briefPill.className = `pill ${badgeClass(d.posture)}`;
  clearNode(els.briefMeta);
  d.meta.forEach(item => {
    const p = el('div', `pill ${item.tone}`.trim(), item.text);
    els.briefMeta.append(p);
  });
  clearNode(els.briefBullets);
  d.bullets.forEach(text => els.briefBullets.append(el('div','line-item',text)));
}
function renderWhyBias() {
  const d = deriveWhyBias(state.data);
  els.whySummary.textContent = d.summary;
  clearNode(els.confidenceSplit);
  Object.entries(d.confidenceSplit).forEach(([k,v]) => els.confidenceSplit.append(confidenceItem(k, v)));
  [['whyConfirmed', d.confirmed], ['whyProxy', d.proxy], ['whyEstimated', d.estimated], ['whyInvalidation', d.invalidation]].forEach(([id, arr]) => {
    const node = els[id]; clearNode(node);
    arr.forEach(x => node.append(el('div','line-item',x)));
  });
}
function renderDoNothing() {
  const d = deriveDoNothing(state.data);
  els.doNothingState.textContent = d.stateText;
  els.doNothingPill.textContent = state.data.top.actionability;
  els.doNothingPill.className = `pill ${d.pill}`;
  [['doNothingReasons', d.reasons], ['doNothingWaitFor', d.waitFor], ['doNothingAllow', d.allow]].forEach(([id, arr]) => {
    const node = els[id]; clearNode(node);
    arr.forEach(x => node.append(el('div','line-item',x)));
  });
}
function applyFocusEngine() {
  const focus = deriveFocusEngine(state.data);
  state.focusTargetId = focus.targetId;
  els.focusTitle.textContent = focus.title;
  els.focusReason.textContent = focus.reason;
  els.focusPill.textContent = humanKey(focus.targetId.replace('section-',''));
  els.focusPill.className = `pill ${focus.tone}`;
  els.focusNote.textContent = focus.note;
  clearNode(els.focusTargets);
  focus.chips.forEach(ch => els.focusTargets.append(el('div','focus-chip',ch)));
  document.querySelectorAll('.focus-target-section').forEach(node => node.classList.remove('focused-now'));
  const target = document.getElementById(focus.targetId);
  if (target) target.classList.add('focused-now');
}
function analyzeMemoryEntries(entries) {
  const mine = entries.filter(x => x.symbol === state.symbol);
  if (!mine.length) {
    return {
      hero: 'Save a few journal entries to unlock personal coaching.',
      metrics: [],
      insights: ['Web Pro starts learning after you save your journal, outcome, and lesson.']
    };
  }
  const outcomeCounts = { Win:0, Loss:0, Scratch:0, Note:0 };
  const biasCounts = {};
  const sessionStats = {};
  const words = {};
  mine.forEach(entry => {
    const tag = outcomeTag(entry.outcome); outcomeCounts[tag] = (outcomeCounts[tag] || 0) + 1;
    biasCounts[entry.bias || 'Unknown'] = (biasCounts[entry.bias || 'Unknown'] || 0) + 1;
    if (entry.session) {
      sessionStats[entry.session] ||= { total:0, wins:0 };
      sessionStats[entry.session].total += 1;
      if (tag === 'Win') sessionStats[entry.session].wins += 1;
    }
    `${entry.lesson || ''} ${entry.comment || ''}`.toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 3 && !['this','that','with','from','have','when','your','into','only','wait','news','bias'].includes(w)).forEach(w => {
      words[w] = (words[w] || 0) + 1;
    });
  });
  const bestBias = Object.entries(biasCounts).sort((a,b) => b[1]-a[1])[0]?.[0] || '--';
  const bestSession = Object.entries(sessionStats).sort((a,b) => (b[1].wins/(b[1].total||1)) - (a[1].wins/(a[1].total||1)))[0]?.[0] || '--';
  const recurringMistake = Object.entries(words).sort((a,b) => b[1]-a[1])[0]?.[0] || 'No dominant pattern yet';
  const winRate = mine.length ? Math.round((outcomeCounts.Win || 0) / mine.length * 100) : 0;
  let coach = 'Keep logging the same way so memory can sharpen the coaching.';
  const prepLosses = mine.filter(e => outcomeTag(e.outcome) === 'Loss' && (String(e.actionability).includes('BLOCKED') || String(e.actionability).includes('PREP'))).length;
  if (prepLosses >= 2) coach = 'Your memory suggests weaker results when the market is not truly actionable. Trust the wait state more.';
  else if (bestSession !== '--' && (sessionStats[bestSession]?.wins || 0) >= 2) coach = `Your best saved performance is clustering around ${bestSession}.`; 
  else if (recurringMistake !== 'No dominant pattern yet') coach = `A repeated lesson is showing up around “${recurringMistake}”. Build rules around it.`;
  return {
    hero: coach,
    metrics: [
      { k: 'Entries', v: `${mine.length}` },
      { k: 'Win rate', v: `${winRate}%` },
      { k: 'Best bias', v: bestBias }
    ],
    insights: [
      `Preferred session so far: ${bestSession}`,
      `Recurring lesson keyword: ${recurringMistake}`,
      `Saved outcomes — Wins: ${outcomeCounts.Win}, Losses: ${outcomeCounts.Loss}, Scratch: ${outcomeCounts.Scratch}`
    ]
  };
}
function renderMemory() {
  const memory = analyzeMemoryEntries(loadMemory());
  els.memoryHero.textContent = memory.hero;
  clearNode(els.memoryMetrics);
  memory.metrics.forEach(m => {
    const card = el('div','memory-metric');
    card.append(el('div','mini-k',m.k), el('div','mini-v',m.v));
    els.memoryMetrics.append(card);
  });
  clearNode(els.memoryInsights);
  memory.insights.forEach(x => els.memoryInsights.append(el('div','line-item',x)));
}
function renderAll() {
  renderHeader();
  renderDailyBrief();
  applyFocusEngine();
  renderWhyBias();
  renderDoNothing();
  drawChart();
  renderIctPanels();
  renderSessions();
  renderNews();
  renderScorecard();
  renderCorrelation();
  renderReplay();
  renderJournal();
  renderMemory();
  renderMeta();
  els.bottomLine.textContent = state.data.bottomLine;
}
async function refreshNow() {
  try { await fetchDashboard(); }
  catch (err) { console.error(err); els.bottomLine.textContent = err.message; }
}
els.refreshBtn.onclick = () => refreshNow();
els.autoBtn.onclick = () => { state.autoOn = !state.autoOn; scheduleNext(); syncAutoLabel(state.data?.refresh?.suggestedMs || 12000); };
els.notifBtn.onclick = async () => {
  if (!('Notification' in window)) return addAlertLog('Notifications not supported in this browser.');
  const perm = await Notification.requestPermission(); addAlertLog(`Notification permission: ${perm}`);
};
els.focusJumpBtn.onclick = () => {
  if (!state.focusTargetId) return;
  document.getElementById(state.focusTargetId)?.scrollIntoView({ behavior:'smooth', block:'start' });
};
els.whyToggleBtn.onclick = () => {
  els.whyBody.classList.toggle('hidden');
  els.whyToggleBtn.textContent = els.whyBody.classList.contains('hidden') ? 'Show details' : 'Hide details';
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
(async function init() { await getConfig(); await refreshNow(); })();
