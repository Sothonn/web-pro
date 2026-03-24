const state = {
  config: null,
  symbol: 'XAU_USD',
  tf: 'M5',
  autoOn: true,
  timer: null,
  data: null,
  replayIndex: 0,
  settings: loadSettings()
};

const els = {
  refreshBtn: document.getElementById('refreshBtn'),
  autoBtn: document.getElementById('autoBtn'),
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
  gateVal: document.getElementById('gateVal'),
  scoreVal: document.getElementById('scoreVal'),
  signalLivePill: document.getElementById('signalLivePill'),
  signalStrengthPill: document.getElementById('signalStrengthPill'),
  signalStatusVal: document.getElementById('signalStatusVal'),
  signalDirectionVal: document.getElementById('signalDirectionVal'),
  signalLeadVal: document.getElementById('signalLeadVal'),
  signalInstructionVal: document.getElementById('signalInstructionVal'),
  signalWindowVal: document.getElementById('signalWindowVal'),
  signalTriggerVal: document.getElementById('signalTriggerVal'),
  signalTriggerList: document.getElementById('signalTriggerList'),
  signalInvalidationVal: document.getElementById('signalInvalidationVal'),
  signalInvalidationList: document.getElementById('signalInvalidationList'),
  signalReasonCodes: document.getElementById('signalReasonCodes'),
  signalConfidenceBox: document.getElementById('signalConfidenceBox'),
  signalWhyToggleBtn: document.getElementById('signalWhyToggleBtn'),
  signalWhyBody: document.getElementById('signalWhyBody'),
  signalConfirmedList: document.getElementById('signalConfirmedList'),
  signalProxyList: document.getElementById('signalProxyList'),
  signalMissingList: document.getElementById('signalMissingList'),
  signalNotStrongerList: document.getElementById('signalNotStrongerList'),
  chartCanvas: document.getElementById('chartCanvas'),
  chartMeta: document.getElementById('chartMeta'),
  marketMapBox: document.getElementById('marketMapBox'),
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
  gatePill: document.getElementById('gatePill'),
  gateState: document.getElementById('gateState'),
  gateReason: document.getElementById('gateReason'),
  gateCodes: document.getElementById('gateCodes'),
  whyNoSetupPill: document.getElementById('whyNoSetupPill'),
  whyNoSetupTitle: document.getElementById('whyNoSetupTitle'),
  whyNoSetupReason: document.getElementById('whyNoSetupReason'),
  whyNoSetupItems: document.getElementById('whyNoSetupItems'),
  contradictionPill: document.getElementById('contradictionPill'),
  contradictionSummary: document.getElementById('contradictionSummary'),
  contradictionSupports: document.getElementById('contradictionSupports'),
  contradictionFriction: document.getElementById('contradictionFriction'),
  statePhasePill: document.getElementById('statePhasePill'),
  stateCurrent: document.getElementById('stateCurrent'),
  stateNext: document.getElementById('stateNext'),
  stateTimeline: document.getElementById('stateTimeline'),
  scenarioPill: document.getElementById('scenarioPill'),
  scenarioBox: document.getElementById('scenarioBox'),
  confidenceSplit: document.getElementById('confidenceSplit'),
  confidenceInsight: document.getElementById('confidenceInsight'),
  whyToggleBtn: document.getElementById('whyToggleBtn'),
  whyBiasPill: document.getElementById('whyBiasPill'),
  whySummary: document.getElementById('whySummary'),
  whyBody: document.getElementById('whyBody'),
  whyBullish: document.getElementById('whyBullish'),
  whyBearish: document.getElementById('whyBearish'),
  whyNeutral: document.getElementById('whyNeutral'),
  whyInvalidation: document.getElementById('whyInvalidation'),
  doNothingPill: document.getElementById('doNothingPill'),
  doNothingState: document.getElementById('doNothingState'),
  doNothingReasons: document.getElementById('doNothingReasons'),
  doNothingWaitFor: document.getElementById('doNothingWaitFor'),
  doNothingAllow: document.getElementById('doNothingAllow'),
  marketDnaBox: document.getElementById('marketDnaBox'),
  marketDnaNarrative: document.getElementById('marketDnaNarrative'),
  trustBox: document.getElementById('trustBox'),
  sessionBox: document.getElementById('sessionBox'),
  sessionWindowList: document.getElementById('sessionWindowList'),
  newsBox: document.getElementById('newsBox'),
  ictPanels: document.getElementById('ictPanels'),
  scorecardBox: document.getElementById('scorecardBox'),
  narrativeBox: document.getElementById('narrativeBox'),
  correlationBox: document.getElementById('correlationBox'),
  memoryHero: document.getElementById('memoryHero'),
  memoryMetrics: document.getElementById('memoryMetrics'),
  memoryInsights: document.getElementById('memoryInsights'),
  journalBias: document.getElementById('journalBias'),
  journalOutcome: document.getElementById('journalOutcome'),
  journalComment: document.getElementById('journalComment'),
  journalLesson: document.getElementById('journalLesson'),
  saveJournalBtn: document.getElementById('saveJournalBtn'),
  exportJournalBtn: document.getElementById('exportJournalBtn'),
  clearJournalBtn: document.getElementById('clearJournalBtn'),
  journalPreview: document.getElementById('journalPreview'),
  replaySlider: document.getElementById('replaySlider'),
  replayPrev: document.getElementById('replayPrev'),
  replayNext: document.getElementById('replayNext'),
  replayCard: document.getElementById('replayCard'),
  historyList: document.getElementById('historyList'),
  metaBox: document.getElementById('metaBox'),
  bottomLine: document.getElementById('bottomLine')
};

function loadSettings() {
  try { return JSON.parse(localStorage.getItem('webpro-master-settings') || '{}'); } catch { return {}; }
}
function saveSettings() { localStorage.setItem('webpro-master-settings', JSON.stringify(state.settings)); }
function setSetting(k, v) { state.settings[k] = v; saveSettings(); }
function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
function clearNode(node) { while (node.firstChild) node.removeChild(node.firstChild); }
function fmt(v, d=2) { const n = Number(v); return Number.isFinite(n) ? n.toFixed(d) : '--'; }
function human(text) { return String(text || '').replace(/_/g,' '); }
function labelCase(text) { return String(text || '').replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase()).trim(); }
function fmtTimeDiff(minutes) { if (minutes == null) return '--'; const abs = Math.abs(minutes); const h = Math.floor(abs / 60); const m = abs % 60; return `${minutes < 0 ? '-' : ''}${h ? `${h}h ` : ''}${m}m`; }
function toneClass(text) {
  const t = String(text || '').toLowerCase();
  if (/(eligible|actionable|live|clear|aligned|high|bullish|open)/.test(t)) return 'live';
  if (/(watchlist|prep|caution|mixed|medium|developing|delayed)/.test(t)) return 'warn';
  if (/(blocked|sleep|high risk|unreliable|bearish|closed|narrative only)/.test(t)) return 'sleep';
  return '';
}
function line(container, text, cls='line-item') { container.append(el('div', cls, text)); }
function renderPill(node, text) { node.textContent = text || '--'; node.className = `pill ${toneClass(text)}`; }
function safeSection(name, fn) {
  try { fn(); } catch (err) {
    console.error(`[Web Pro] section failed: ${name}`, err);
  }
}
function kv(container, title, value) { const card = el('div','mini-panel'); card.append(el('div','mini-k',title), el('div','mini-v', value == null ? '--' : String(value))); container.append(card); }

async function getConfig() {
  const r = await fetch('/api/config', { cache: 'no-store' });
  state.config = await r.json();
  state.symbol = state.settings.symbol || state.config.defaultSymbol || 'XAU_USD';
  renderSymbolTabs();
  renderTfTabs();
}

function renderSymbolTabs() {
  clearNode(els.symbolTabs);
  (state.config?.symbols || []).forEach(symbol => {
    const b = el('button', `seg-btn ${state.symbol === symbol ? 'active' : ''}`, symbol.replace('_','/'));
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
  state.replayIndex = Math.max(0, (data.replay?.frames?.length || 1) - 1);
  renderAll();
  scheduleNext();
}

function scheduleNext() {
  clearTimeout(state.timer);
  const ms = state.autoOn ? (state.data?.refresh?.suggestedMs || 12000) : 0;
  els.autoBtn.textContent = `Auto: ${state.autoOn ? 'On' : 'Off'}`;
  els.refreshVal.textContent = state.autoOn ? `${Math.round(ms / 1000)}s` : 'Off';
  if (state.autoOn) state.timer = setTimeout(refreshNow, ms);
}

function renderHeader() {
  const d = state.data;
  els.symbolLabel.textContent = d.symbol.replace('_','/');
  els.priceVal.textContent = fmt(d.top.price);
  els.quoteTime.textContent = d.metadata.userLocalDateTime;
  els.bidVal.textContent = fmt(d.top.bid);
  els.askVal.textContent = fmt(d.top.ask);
  els.spreadVal.textContent = fmt(d.top.spread);
  els.biasVal.textContent = d.top.combinedBias;
  els.actionVal.textContent = d.top.actionability;
  els.gateVal.textContent = d.top.gateStatus;
  els.scoreVal.textContent = `${d.scorecard.grade} / ${d.scorecard.confidence} · ${d.scorecard.total}/100`;
  renderPill(els.freshnessPill, d.refresh.statusLabel);
  renderPill(els.modePill, d.top.mode);
  renderPill(els.sessionPill, d.sessions.current);
  renderPill(els.newsPill, d.news.verdict);
}

function drawChart() {
  const d = state.data.chart;
  const canvas = els.chartCanvas;
  const rect = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  const width = Math.max(320, Math.round(rect.width || window.innerWidth - 30));
  const height = 320;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,width,height);
  const candles = d.candles.slice(-60);
  const vals = candles.flatMap(c => [c.h, c.l]).filter(v => v != null);
  if (!vals.length) return;
  const refs = [d.markers.pdh, d.markers.pdl, d.markers.current, d.markers.eq, d.markers.dailyOpen].filter(v => v != null);
  const max = Math.max(...vals, ...refs);
  const min = Math.min(...vals, ...refs);
  const pad = { t: 20, r: 14, b: 26, l: 10 };
  const areaH = height - pad.t - pad.b;
  const areaW = width - pad.l - pad.r;
  const yOf = v => pad.t + ((max - v) / Math.max(0.0001, max - min)) * areaH;
  const xOf = i => pad.l + (i / Math.max(1, candles.length - 1)) * areaW;
  const cw = areaW / Math.max(12, candles.length);

  const grad = ctx.createLinearGradient(0,0,0,height);
  grad.addColorStop(0,'rgba(21,40,82,0.28)');
  grad.addColorStop(1,'rgba(9,16,34,0.08)');
  ctx.fillStyle = grad;
  ctx.fillRect(0,0,width,height);

  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  for (let i=0;i<4;i++) {
    const y = pad.t + i * (areaH / 3);
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(width-pad.r, y); ctx.stroke();
  }

  const lines = [
    { v: d.markers.pdh, color: '#f5b942', label: 'PDH' },
    { v: d.markers.pdl, color: '#ff6b6b', label: 'PDL' },
    { v: d.markers.eq, color: '#9074ff', label: 'EQ' },
    { v: d.markers.dailyOpen, color: '#9ec0ff', label: 'OPEN' },
    { v: d.markers.current, color: '#54a8ff', label: 'PX' }
  ];
  lines.forEach(ref => {
    if (ref.v == null) return;
    const y = yOf(ref.v);
    ctx.setLineDash([5,5]);
    ctx.strokeStyle = ref.color;
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(width-pad.r, y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = ref.color;
    ctx.font = '11px Inter';
    ctx.fillText(`${ref.label} ${fmt(ref.v)}`, width - 96, y - 4);
  });

  candles.forEach((c, i) => {
    const x = xOf(i);
    const yo = yOf(c.o), yc = yOf(c.c), yh = yOf(c.h), yl = yOf(c.l);
    const up = c.c >= c.o;
    ctx.strokeStyle = up ? '#33d18f' : '#ff6b6b';
    ctx.beginPath(); ctx.moveTo(x, yh); ctx.lineTo(x, yl); ctx.stroke();
    ctx.fillStyle = up ? '#33d18f' : '#ff6b6b';
    const top = Math.min(yo, yc);
    const bh = Math.max(2, Math.abs(yo - yc));
    ctx.fillRect(x - cw*0.28, top, cw*0.56, bh);
  });

  [['H', d.markers.highest, '#33d18f'], ['L', d.markers.lowest, '#33d18f']].forEach(([label, val, color]) => {
    if (val == null) return;
    const y = yOf(val);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(width-10, y, 3, 0, Math.PI*2); ctx.fill();
    ctx.fillText(`${label} ${fmt(val)}`, width - 88, y - 4);
  });

  els.chartMeta.textContent = `${d.timeframe} · ${candles.length} candles · current ${fmt(d.markers.current)}`;
}


function renderSignalBox() {
  const s = state.data?.intelligence?.signalBox;
  if (!s) {
    els.signalStatusVal.textContent = 'NO SIGNAL';
    els.signalDirectionVal.textContent = 'NEUTRAL';
    els.signalLeadVal.textContent = 'Signal engine data unavailable; treating as no-signal until backend confirms state.';
    els.signalInstructionVal.textContent = 'Wait';
    els.signalWindowVal.textContent = state.data?.sessions?.next || '--';
    els.signalTriggerVal.textContent = 'Backend signal payload missing';
    els.signalInvalidationVal.textContent = 'Refresh after backend update';
    clearNode(els.signalTriggerList); line(els.signalTriggerList, 'Signal payload missing from dashboard response.');
    clearNode(els.signalInvalidationList); line(els.signalInvalidationList, 'Do not treat this card as actionable until it is populated.');
    clearNode(els.signalReasonCodes); line(els.signalReasonCodes, 'S0: signal payload unavailable');
    clearNode(els.signalConfidenceBox); line(els.signalConfidenceBox, 'Data: unavailable');
    clearNode(els.signalConfirmedList); line(els.signalConfirmedList, 'No confirmed signal factors were returned.');
    clearNode(els.signalProxyList); line(els.signalProxyList, 'No proxy signal factors were returned.');
    clearNode(els.signalMissingList); line(els.signalMissingList, 'Backend signal engine needs to populate this card.');
    clearNode(els.signalNotStrongerList); line(els.signalNotStrongerList, 'This card is being intentionally downgraded to no-signal.');
    const card = document.getElementById('signalBoxCard');
    if (card) { card.classList.remove('signal-watch','signal-conditional','signal-valid'); card.classList.add('signal-no'); }
    renderPill(els.signalLivePill, 'No signal');
    renderPill(els.signalStrengthPill, 'Unavailable');
    return;
  }
  renderPill(els.signalLivePill, s.status);
  renderPill(els.signalStrengthPill, s.strength);
  els.signalStatusVal.textContent = s.status;
  els.signalDirectionVal.textContent = s.direction;
  els.signalLeadVal.textContent = s.lead;
  els.signalInstructionVal.textContent = s.traderInstruction;
  els.signalWindowVal.textContent = s.executionWindow;
  els.signalTriggerVal.textContent = s.triggerHeadline;
  els.signalInvalidationVal.textContent = s.invalidationHeadline;

  clearNode(els.signalTriggerList);
  (s.triggerList.length ? s.triggerList : ['No extra trigger detail.']).forEach(item => line(els.signalTriggerList, item));
  clearNode(els.signalInvalidationList);
  (s.invalidationList.length ? s.invalidationList : ['No invalidation detail loaded.']).forEach(item => line(els.signalInvalidationList, item));
  clearNode(els.signalReasonCodes);
  (s.reasonCodes.length ? s.reasonCodes : ['PASS: No active reason code is blocking this card.']).forEach(item => line(els.signalReasonCodes, typeof item === 'string' ? item : `${item.code}: ${item.text}`));
  clearNode(els.signalConfidenceBox);
  Object.entries(s.confidenceSnapshot).forEach(([k, v]) => line(els.signalConfidenceBox, `${labelCase(k)}: ${v}`));

  clearNode(els.signalConfirmedList);
  (s.explain.confirmed.length ? s.explain.confirmed : ['No confirmed factors loaded.']).forEach(item => line(els.signalConfirmedList, item));
  clearNode(els.signalProxyList);
  (s.explain.proxy.length ? s.explain.proxy : ['No proxy factors loaded.']).forEach(item => line(els.signalProxyList, item));
  clearNode(els.signalMissingList);
  (s.explain.missing.length ? s.explain.missing : ['Nothing additional is currently missing.']).forEach(item => line(els.signalMissingList, item));
  clearNode(els.signalNotStrongerList);
  (s.explain.notStronger.length ? s.explain.notStronger : ['No major weakness is being flagged.']).forEach(item => line(els.signalNotStrongerList, item));

  const card = document.getElementById('signalBoxCard');
  if (card) {
    card.classList.remove('signal-no','signal-watch','signal-conditional','signal-valid');
    const cls = s.status.includes('VALID') ? 'signal-valid' : s.status.includes('CONDITIONAL') ? 'signal-conditional' : s.status.includes('WATCHLIST') ? 'signal-watch' : 'signal-no';
    card.classList.add(cls);
  }
}

function renderBrief() {
  const brief = state.data.intelligence.dailyBrief;
  renderPill(els.briefPill, state.data.top.gateStatus);
  els.briefLead.textContent = brief.headline;
  clearNode(els.briefMeta);
  [state.data.sessions.current, state.data.news.verdict, state.data.top.actionability].forEach(t => {
    const span = el('span', `pill ${toneClass(t)}`, t);
    els.briefMeta.append(span);
  });
  clearNode(els.briefBullets);
  brief.bullets.forEach(item => line(els.briefBullets, item));
}

function renderFocus() {
  const f = state.data.intelligence.smartFocus;
  renderPill(els.focusPill, f.priority);
  els.focusTitle.textContent = f.title;
  els.focusReason.textContent = f.reason;
  els.focusNote.textContent = f.note;
  clearNode(els.focusTargets);
  f.targets.forEach(t => els.focusTargets.append(el('span','focus-chip',t)));
  const all = document.querySelectorAll('.focus-target-section');
  all.forEach(n => n.classList.remove('focused-now'));
  const target = document.getElementById(`${f.targetId}Section`) || document.getElementById(f.targetId);
  if (target) target.classList.add('focused-now');
  els.focusJumpBtn.onclick = () => target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderMarketMap() {
  clearNode(els.marketMapBox);
  const mm = state.data.intelligence.marketMap;
  kv(els.marketMapBox, 'PDH', fmt(mm.pdh));
  kv(els.marketMapBox, 'PDL', fmt(mm.pdl));
  kv(els.marketMapBox, 'PWH', fmt(mm.pwh));
  kv(els.marketMapBox, 'PWL', fmt(mm.pwl));
  kv(els.marketMapBox, 'EQ', fmt(mm.eq));
  kv(els.marketMapBox, 'Current', fmt(mm.current));
  kv(els.marketMapBox, 'Daily open', fmt(mm.dailyOpen));
  kv(els.marketMapBox, 'Range basis', state.data.panels.rangeBasis);
}

function renderSetupGate() {
  const g = state.data.intelligence.setupGate;
  renderPill(els.gatePill, g.status);
  els.gateState.textContent = g.status;
  els.gateReason.textContent = g.reason;
  clearNode(els.gateCodes);
  (g.codes.length ? g.codes : [{ code: 'PASS', text: 'Core gates pass. Still verify on your chart.' }]).forEach(item => line(els.gateCodes, `${item.code}: ${item.text}`));
}

function renderWhyNoSetup() {
  const w = state.data.intelligence.whyNoSetup;
  renderPill(els.whyNoSetupPill, state.data.intelligence.setupGate.status);
  els.whyNoSetupTitle.textContent = w.title;
  els.whyNoSetupReason.textContent = w.reason;
  clearNode(els.whyNoSetupItems);
  w.items.forEach(item => line(els.whyNoSetupItems, item));
}

function renderContradiction() {
  const c = state.data.intelligence.contradiction;
  renderPill(els.contradictionPill, c.status);
  els.contradictionSummary.textContent = c.summary;
  clearNode(els.contradictionSupports);
  clearNode(els.contradictionFriction);
  (c.supports.length ? c.supports : ['No strong support cluster is present.']).forEach(item => line(els.contradictionSupports, item));
  [...c.frictions, ...c.blockers].length
    ? [...c.frictions, ...c.blockers].forEach(item => line(els.contradictionFriction, item))
    : line(els.contradictionFriction, 'No major contradiction is currently elevated.');
}

function renderStateMachine() {
  const s = state.data.intelligence.stateMachine;
  renderPill(els.statePhasePill, s.phase);
  els.stateCurrent.textContent = s.currentState;
  els.stateNext.textContent = s.nextState;
  clearNode(els.stateTimeline);
  s.states.forEach(item => line(els.stateTimeline, item.label));
}

function renderScenarioTree() {
  const s = state.data.intelligence.scenarioTree;
  renderPill(els.scenarioPill, `${s.branchCount} branches`);
  clearNode(els.scenarioBox);
  line(els.scenarioBox, `Primary: ${s.primary}`);
  line(els.scenarioBox, `Alternative: ${s.alternative}`);
  line(els.scenarioBox, `Invalidation: ${s.invalidation}`);
  line(els.scenarioBox, `Waits: ${s.waits.length ? s.waits.join(', ') : 'No extra wait condition flagged.'}`);
}

function renderConfidenceSplit() {
  clearNode(els.confidenceSplit);
  const split = state.data.intelligence.confidenceSplit;
  Object.entries(split).forEach(([k, v]) => {
    const card = el('div','confidence-card');
    card.append(el('div','mini-k',k), el('div','mini-v',`${v.score}/100`), el('div','muted',v.label));
    const bar = el('div','conf-bar');
    const fill = el('div','conf-fill'); fill.style.width = `${v.score}%`; bar.append(fill);
    card.append(bar);
    els.confidenceSplit.append(card);
  });
  els.confidenceInsight.textContent = `The lowest component should control your aggression. Weakest leg: ${Object.entries(split).sort((a,b)=>a[1].score-b[1].score)[0][0]}.`;
}

function renderWhyBias() {
  const w = state.data.intelligence.whyBias;
  renderPill(els.whyBiasPill, state.data.top.combinedBias);
  els.whySummary.textContent = w.summary;
  clearNode(els.whyBullish); clearNode(els.whyBearish); clearNode(els.whyNeutral); clearNode(els.whyInvalidation);
  (w.bullish.length ? w.bullish : ['Bullish case is not well supported right now.']).forEach(i => line(els.whyBullish, i));
  (w.bearish.length ? w.bearish : ['Bearish case is not well supported right now.']).forEach(i => line(els.whyBearish, i));
  (w.neutral.length ? w.neutral : ['Neutral case is not the dominant story right now.']).forEach(i => line(els.whyNeutral, i));
  line(els.whyInvalidation, w.invalidation);
}

function renderDoNothing() {
  const gate = state.data.intelligence.setupGate;
  renderPill(els.doNothingPill, gate.status === 'ELIGIBLE' ? 'Selective action' : 'Do less');
  els.doNothingState.textContent = gate.status === 'ELIGIBLE' ? 'Action is possible, but still selective.' : 'Doing nothing is currently part of the edge.';
  clearNode(els.doNothingReasons); clearNode(els.doNothingWaitFor); clearNode(els.doNothingAllow);
  const why = state.data.intelligence.whyNoSetup.items || [];
  (why.length ? why : ['No restraint rule is elevated.']).slice(0,4).forEach(i => line(els.doNothingReasons, i));
  (state.data.intelligence.scenarioTree.waits.length ? state.data.intelligence.scenarioTree.waits : ['Keep monitoring current state.']).forEach(i => line(els.doNothingWaitFor, i));
  const allowed = gate.status === 'ELIGIBLE'
    ? ['Read the scenario tree', 'Verify on your execution chart', 'Protect broker-side risk']
    : ['Observe', 'Journal', 'Wait for next session', 'Refresh context'];
  allowed.forEach(i => line(els.doNothingAllow, i));
}

function renderMarketDNA() {
  clearNode(els.marketDnaBox);
  const m = state.data.intelligence.marketDNA;
  kv(els.marketDnaBox, 'Regime', m.regime);
  kv(els.marketDnaBox, 'Volatility', m.volatility);
  kv(els.marketDnaBox, 'Cleanliness', m.cleanliness);
  kv(els.marketDnaBox, 'Opportunity', m.opportunity);
  els.marketDnaNarrative.textContent = m.narrative;
}

function renderTrust() {
  clearNode(els.trustBox);
  const t = state.data.intelligence.trustLayer;
  Object.entries(t).forEach(([k, v]) => {
    if (k === 'summary') return;
    line(els.trustBox, `${human(k)}: ${v}`);
  });
  line(els.trustBox, t.summary);
}

function renderSessionBox() {
  clearNode(els.sessionBox);
  const s = state.data.sessions;
  kv(els.sessionBox, 'Current', s.current);
  kv(els.sessionBox, 'Next', s.next);
  kv(els.sessionBox, 'Countdown', fmtTimeDiff(s.countdownMinutes));
  kv(els.sessionBox, 'Mode', s.mode);
  kv(els.sessionBox, 'State', s.state);
  kv(els.sessionBox, 'Personality', s.personality);
  clearNode(els.sessionWindowList);
  s.windows.forEach(w => line(els.sessionWindowList, `${w.label}: ${w.personality}`));
}

function renderNews() {
  clearNode(els.newsBox);
  const n = state.data.news;
  line(els.newsBox, `Verdict: ${n.verdict}`);
  line(els.newsBox, `Next event: ${n.nextEvent || 'None nearby'}`);
  line(els.newsBox, `Countdown: ${fmtTimeDiff(n.countdownMinutes)}`);
  line(els.newsBox, n.note);
  if (n.redFolder.length) {
    line(els.newsBox, 'Red folder events', 'line-title');
    n.redFolder.forEach(x => line(els.newsBox, x));
  }
  if (n.mediumImpact.length) {
    line(els.newsBox, 'Medium impact events', 'line-title');
    n.mediumImpact.forEach(x => line(els.newsBox, x));
  }
  if (n.headlines.length) {
    line(els.newsBox, 'Headlines', 'line-title');
    n.headlines.forEach(h => {
      const a = document.createElement('a');
      a.href = h.url || '#'; a.target = '_blank'; a.rel = 'noreferrer'; a.className = 'line-item link';
      a.textContent = `${h.title} — ${h.site}`;
      els.newsBox.append(a);
    });
  }
}

function renderIctPanels() {
  clearNode(els.ictPanels);
  const p = state.data.panels;
  kv(els.ictPanels, 'Liquidity sweep', `${p.liquiditySweep.pdlSweep} / ${p.liquiditySweep.pdhSweep}`);
  kv(els.ictPanels, 'PDH / PDL', `${p.pdStatus.pdh ?? '--'} / ${p.pdStatus.pdl ?? '--'}`);
  kv(els.ictPanels, 'PWH / PWL', `${p.pdStatus.pwh ?? '--'} / ${p.pdStatus.pwl ?? '--'}`);
  kv(els.ictPanels, 'Daily open', p.pdStatus.dailyOpen ?? '--');
  kv(els.ictPanels, 'EQ', p.pdStatus.eq ?? '--');
  kv(els.ictPanels, 'Premium / Discount', p.premiumDiscount.state);
  kv(els.ictPanels, 'Position vs open', p.premiumDiscount.positionVsOpen);
  kv(els.ictPanels, 'Draw on liquidity', p.drawOnLiquidity);
  kv(els.ictPanels, 'Session bias', p.sessionBias);
  kv(els.ictPanels, 'Displacement', p.displacement);
  kv(els.ictPanels, 'Range basis', p.rangeBasis);
  kv(els.ictPanels, 'Actionability', p.actionability);
}

function renderScorecard() {
  clearNode(els.scorecardBox);
  const s = state.data.scorecard;
  const rows = {
    Timing: s.timing,
    'Sweep quality': s.sweepQuality,
    'Bias alignment': s.biasAlignment,
    'Session fit': s.sessionFit,
    'News risk': s.newsRisk,
    'Data confidence': s.dataConfidence,
    Total: s.total
  };
  Object.entries(rows).forEach(([k,v]) => {
    const row = el('div','score-row');
    row.append(el('div','score-k',k), el('div','score-v',String(v)));
    els.scorecardBox.append(row);
  });
  line(els.scorecardBox, `${s.grade} / ${s.confidence} — ${s.note}`);
}

function renderNarrative() {
  clearNode(els.narrativeBox);
  const n = state.data.intelligence.narrativeFlow;
  line(els.narrativeBox, `What happened: ${n.happened}`);
  line(els.narrativeBox, `State now: ${n.stateNow}`);
  line(els.narrativeBox, `Trader action: ${n.traderAction}`);
  els.bottomLine.textContent = state.data.bottomLine;
}

function renderCorrelation() {
  clearNode(els.correlationBox);
  const c = state.data.correlation;
  line(els.correlationBox, `Gold vs DXY: ${c.goldVsDxy.relation} · ${c.goldVsDxy.changePct ?? '--'}%`);
  line(els.correlationBox, `Gold vs Yields: ${c.goldVsYields.relation} · ${c.goldVsYields.changePct ?? '--'}%`);
  line(els.correlationBox, 'SMT-style proxies', 'line-title');
  c.proxies.forEach(p => line(els.correlationBox, `${p.symbol}: ${p.relation} · ${p.changePct ?? '--'}% · ${p.smtProxy}`));
}

function journalStorageKey() { return `webpro-journal-${state.symbol}`; }
function memoryStorageKey() { return 'webpro-trading-memory'; }
function loadJournal() { try { return JSON.parse(localStorage.getItem(journalStorageKey()) || '{}'); } catch { return {}; } }
function loadMemory() { try { return JSON.parse(localStorage.getItem(memoryStorageKey()) || '[]'); } catch { return []; } }
function saveMemory(entries) { localStorage.setItem(memoryStorageKey(), JSON.stringify(entries)); }

function renderJournal() {
  const j = loadJournal();
  const seed = state.data.journalSeed;
  els.journalBias.value = j.bias || seed.bias || '';
  els.journalOutcome.value = j.outcome || '';
  els.journalComment.value = j.comment || '';
  els.journalLesson.value = j.lesson || '';
  clearNode(els.journalPreview);
  Object.entries({ date: j.date || seed.date, bias: j.bias || seed.bias, gate: state.data.top.gateStatus, actionability: state.data.top.actionability, grade: seed.grade, confidence: seed.confidence, outcome: j.outcome || '--' }).forEach(([k,v]) => line(els.journalPreview, `${k}: ${v}`));
}

function renderMemory() {
  const entries = loadMemory().filter(x => x.symbol === state.symbol);
  clearNode(els.memoryMetrics); clearNode(els.memoryInsights);
  if (!entries.length) {
    els.memoryHero.textContent = 'No personal memory yet — save a few journal notes and Web Pro will start coaching you.';
    ['Win rate: --','Most common outcome: --','Recent lesson count: 0'].forEach(t => kv(els.memoryMetrics, t.split(':')[0], t.split(':')[1].trim()));
    line(els.memoryInsights, 'Start by saving journal snapshots after each session.');
    return;
  }
  const wins = entries.filter(x => /win|profit|good|tp/i.test(x.outcome || '')).length;
  const losses = entries.filter(x => /loss|sl|bad|stop/i.test(x.outcome || '')).length;
  const scratches = entries.filter(x => /scratch|break|flat/i.test(x.outcome || '')).length;
  const waitLessons = entries.filter(x => /wait|patience|late|news|lunch/i.test(`${x.comment || ''} ${x.lesson || ''}`)).length;
  const winRate = wins + losses ? Math.round((wins / (wins + losses)) * 100) : 0;
  els.memoryHero.textContent = `Web Pro memory sees ${entries.length} note(s) for ${state.symbol}. Current coaching emphasis: ${waitLessons >= 2 ? 'patience and timing' : winRate >= 60 ? 'repeat what works' : 'tighten discipline around weak sessions'}.`;
  kv(els.memoryMetrics, 'Win rate', `${winRate}%`);
  kv(els.memoryMetrics, 'Wins / losses', `${wins} / ${losses}`);
  kv(els.memoryMetrics, 'Scratches', String(scratches));
  const tips = [];
  if (waitLessons >= 2) tips.push('Your notes repeatedly mention waiting/patience — Web Pro will keep prioritizing “do nothing” intelligence.');
  if (losses > wins) tips.push('Losses exceed wins in saved notes. Reduce aggression unless the setup gate is fully open.');
  if (wins >= 2) tips.push('Saved wins suggest your process can work when you stay selective.');
  const latest = entries[0];
  if (latest?.lesson) tips.push(`Latest lesson: ${latest.lesson}`);
  tips.forEach(t => line(els.memoryInsights, t));
}

function saveJournal() {
  const entry = {
    at: new Date().toISOString(),
    symbol: state.symbol,
    bias: els.journalBias.value.trim() || state.data.journalSeed.bias,
    outcome: els.journalOutcome.value.trim(),
    comment: els.journalComment.value.trim(),
    lesson: els.journalLesson.value.trim()
  };
  localStorage.setItem(journalStorageKey(), JSON.stringify({ ...entry, date: state.data.journalSeed.date }));
  const memory = loadMemory();
  memory.unshift(entry);
  saveMemory(memory.slice(0, 200));
  renderJournal();
  renderMemory();
}

function exportMemory() {
  const blob = new Blob([JSON.stringify(loadMemory(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `web-pro-memory-${state.symbol}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function clearJournal() {
  localStorage.removeItem(journalStorageKey());
  renderJournal();
}

function renderReplay() {
  const frames = state.data.replay.frames || [];
  state.replayIndex = Math.min(state.replayIndex, Math.max(0, frames.length - 1));
  els.replaySlider.max = Math.max(0, frames.length - 1);
  els.replaySlider.value = state.replayIndex;
  const frame = frames[state.replayIndex] || state.data.replay.yesterday || {};
  clearNode(els.replayCard);
  kv(els.replayCard, 'Time', frame.time ? new Date(frame.time).toLocaleString() : 'Yesterday');
  kv(els.replayCard, 'Bias', frame.bias || '--');
  kv(els.replayCard, 'Close', frame.close ?? '--');
  kv(els.replayCard, 'Range', frame.high != null && frame.low != null ? `${frame.high} / ${frame.low}` : '--');
  kv(els.replayCard, 'Note', frame.note || '--');
  clearNode(els.historyList);
  (state.data.history || []).slice(0, 10).forEach(h => line(els.historyList, `${new Date(h.at).toLocaleTimeString()} · ${h.bias} · ${h.actionability} · gate ${h.gateStatus} · ${h.price}`));
}

function renderMetadata() {
  clearNode(els.metaBox);
  const m = state.data.metadata;
  Object.entries(m).forEach(([k,v]) => line(els.metaBox, `${human(k)}: ${v}`));
  state.data.sourceAudit.forEach(x => line(els.metaBox, `${x.name}: ${x.status} · ${x.type} · ${x.purpose}`));
}

function renderAll() {
  safeSection('header', renderHeader);
  safeSection('signalBox', renderSignalBox);
  safeSection('chart', drawChart);
  safeSection('marketMap', renderMarketMap);
  safeSection('brief', renderBrief);
  safeSection('focus', renderFocus);
  safeSection('setupGate', renderSetupGate);
  safeSection('whyNoSetup', renderWhyNoSetup);
  safeSection('contradiction', renderContradiction);
  safeSection('stateMachine', renderStateMachine);
  safeSection('scenarioTree', renderScenarioTree);
  safeSection('confidenceSplit', renderConfidenceSplit);
  safeSection('whyBias', renderWhyBias);
  safeSection('doNothing', renderDoNothing);
  safeSection('marketDNA', renderMarketDNA);
  safeSection('trust', renderTrust);
  safeSection('sessionBox', renderSessionBox);
  safeSection('news', renderNews);
  safeSection('ictPanels', renderIctPanels);
  safeSection('scorecard', renderScorecard);
  safeSection('narrative', renderNarrative);
  safeSection('correlation', renderCorrelation);
  safeSection('journal', renderJournal);
  safeSection('memory', renderMemory);
  safeSection('replay', renderReplay);
  safeSection('metadata', renderMetadata);
}


async function refreshNow() {
  try {
    els.refreshBtn.disabled = true;
    await fetchDashboard();
  } catch (e) {
    alert(e.message || 'Failed to refresh');
  } finally {
    els.refreshBtn.disabled = false;
  }
}

function bindEvents() {
  els.refreshBtn.onclick = refreshNow;
  els.autoBtn.onclick = () => { state.autoOn = !state.autoOn; scheduleNext(); };
  els.whyToggleBtn.onclick = () => els.whyBody.classList.toggle('hidden');
  els.signalWhyToggleBtn.onclick = () => els.signalWhyBody.classList.toggle('hidden');
  els.saveJournalBtn.onclick = saveJournal;
  els.exportJournalBtn.onclick = exportMemory;
  els.clearJournalBtn.onclick = clearJournal;
  els.replaySlider.oninput = () => { state.replayIndex = Number(els.replaySlider.value || 0); renderReplay(); };
  els.replayPrev.onclick = () => { state.replayIndex = Math.max(0, state.replayIndex - 1); renderReplay(); };
  els.replayNext.onclick = () => { state.replayIndex = Math.min(Number(els.replaySlider.max || 0), state.replayIndex + 1); renderReplay(); };
}

(async function boot() {
  bindEvents();
  await getConfig();
  await refreshNow();
})();
