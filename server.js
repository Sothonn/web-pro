const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const PORT = parseInt(process.env.PORT || '3000', 10);
const APP_NAME = process.env.APP_NAME || 'Web Pro';
const OANDA_ENV = (process.env.OANDA_ENV || 'practice').toLowerCase();
const OANDA_ACCOUNT_ID = process.env.OANDA_ACCOUNT_ID || '';
const OANDA_API_TOKEN = process.env.OANDA_API_TOKEN || '';
const USER_TIMEZONE = process.env.USER_TIMEZONE || 'Asia/Phnom_Penh';
const DEFAULT_SYMBOL = process.env.INSTRUMENT || 'XAU_USD';
const SYMBOLS = (process.env.SYMBOLS || 'XAU_USD,XAG_USD,EUR_USD,GBP_USD,BTC_USD').split(',').map(s => s.trim()).filter(Boolean);
const FMP_API_KEY = process.env.FMP_API_KEY || '';
const SPREAD_WARN = Number(process.env.SPREAD_WARN || '3.0');

const STATIC_DIR = __dirname;
const OANDA_BASE = OANDA_ENV === 'live' ? 'https://api-fxtrade.oanda.com' : 'https://api-fxpractice.oanda.com';
const dashboardCache = new Map();
const snapshotStore = new Map();

function json(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(payload));
}

function sendFile(res, filePath, type) {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    res.end(data);
  });
}

function safeNum(v) { const n = Number(v); return Number.isFinite(n) ? n : null; }
function round(v, d = 2) { return typeof v === 'number' && Number.isFinite(v) ? Number(v.toFixed(d)) : null; }
function fmt(v, d = 2) { const n = round(v, d); return n == null ? null : n.toFixed(d); }
function last(arr) { return arr && arr.length ? arr[arr.length - 1] : null; }
function avg(arr) { const f = arr.filter(v => typeof v === 'number' && Number.isFinite(v)); return f.length ? f.reduce((a, b) => a + b, 0) / f.length : null; }
function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }
function sum(arr) { return arr.reduce((a, b) => a + b, 0); }

function parseCandle(c) {
  const mid = c.mid || c.ask || c.bid || {};
  return {
    time: c.time,
    complete: !!c.complete,
    open: safeNum(mid.o),
    high: safeNum(mid.h),
    low: safeNum(mid.l),
    close: safeNum(mid.c),
    volume: c.volume ?? null
  };
}

function formatHuman(tz, date) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    weekday: 'short',
    year: 'numeric', month: 'short', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false, timeZoneName: 'short'
  }).format(date);
}

function formatDateKey(tz, date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(date);
}

function fetchWithTimeout(url, opts = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...opts, signal: controller.signal }).finally(() => clearTimeout(timer));
}

async function fetchJson(url, opts = {}, timeoutMs = 12000) {
  const resp = await fetchWithTimeout(url, opts, timeoutMs);
  const text = await resp.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  if (!resp.ok) {
    const err = new Error(data?.errorMessage || data?.message || `HTTP ${resp.status}`);
    err.status = resp.status;
    err.payload = data;
    throw err;
  }
  return data;
}

async function oandaFetch(endpoint) {
  return fetchJson(`${OANDA_BASE}${endpoint}`, {
    headers: {
      Authorization: `Bearer ${OANDA_API_TOKEN}`,
      'Accept-Datetime-Format': 'RFC3339'
    }
  });
}

async function getPricing(symbols) {
  const instrumentList = Array.isArray(symbols) ? symbols.join(',') : symbols;
  return oandaFetch(`/v3/accounts/${encodeURIComponent(OANDA_ACCOUNT_ID)}/pricing?instruments=${encodeURIComponent(instrumentList)}`);
}

async function getCandles(symbol, granularity, count) {
  return oandaFetch(`/v3/instruments/${encodeURIComponent(symbol)}/candles?price=M&granularity=${encodeURIComponent(granularity)}&count=${count}`);
}

async function fetchFmpNewsAndCalendar() {
  if (!FMP_API_KEY) return { enabled: false, calendar: [], news: [] };
  const now = new Date();
  const from = formatDateKey('America/New_York', new Date(now.getTime() - 24 * 3600 * 1000));
  const to = formatDateKey('America/New_York', new Date(now.getTime() + 24 * 3600 * 1000));
  const out = { enabled: true, calendar: [], news: [], error: null };
  try {
    const [cal, news] = await Promise.allSettled([
      fetchJson(`https://financialmodelingprep.com/api/v3/economic_calendar?from=${from}&to=${to}&apikey=${encodeURIComponent(FMP_API_KEY)}`, {}, 12000),
      fetchJson(`https://financialmodelingprep.com/api/v3/fx_news?apikey=${encodeURIComponent(FMP_API_KEY)}&page=0`, {}, 12000)
    ]);
    if (cal.status === 'fulfilled' && Array.isArray(cal.value)) out.calendar = cal.value;
    if (news.status === 'fulfilled' && Array.isArray(news.value)) out.news = news.value;
    if (cal.status === 'rejected' && news.status === 'rejected') out.error = 'FMP requests failed';
  } catch (e) {
    out.error = e.message;
  }
  return out;
}

async function fetchYahooSeries(symbol) {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=5d&interval=30m&includePrePost=false`;
    const data = await fetchJson(url, {}, 10000);
    const r = data?.chart?.result?.[0];
    const ts = r?.timestamp || [];
    const q = r?.indicators?.quote?.[0] || {};
    const closes = (q.close || []).map(safeNum).filter(v => v != null);
    return {
      symbol,
      timestamps: ts,
      closes,
      latest: last(closes),
      previous: closes.length > 1 ? closes[closes.length - 2] : null,
      changePct: closes.length > 1 && closes[closes.length - 2] ? ((closes[closes.length - 1] - closes[closes.length - 2]) / closes[closes.length - 2]) * 100 : null
    };
  } catch {
    return null;
  }
}

function inWeekend(date) {
  const wd = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short' }).format(date);
  return wd === 'Sat' || wd === 'Sun';
}

function minutesET(date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hour12: false
  }).formatToParts(date);
  const hour = Number(parts.find(p => p.type === 'hour')?.value || '0');
  const minute = Number(parts.find(p => p.type === 'minute')?.value || '0');
  return hour * 60 + minute;
}

function nextWindowCountdown(now, windows) {
  const m = minutesET(now);
  let best = null;
  for (const w of windows) {
    const candidate = w.start >= m ? (w.start - m) : (24 * 60 - m + w.start);
    if (best == null || candidate < best.minutes) best = { name: w.label, minutes: candidate };
  }
  return best;
}

function sessionEngine(now) {
  const windows = [
    { key: 'ASIA', label: 'Asia', start: 19 * 60, end: 24 * 60, active: 'ACTIVE', mode: 'LIVE', personality: 'Range building / quiet prep' },
    { key: 'LONDON_OPEN', label: 'London Open', start: 2 * 60, end: 5 * 60, active: 'ACTIVE', mode: 'LIVE', personality: 'Sweep potential / transition' },
    { key: 'NY_AM', label: 'NY AM', start: 8 * 60 + 30, end: 11 * 60, active: 'ACTIVE', mode: 'LIVE', personality: 'Execution window / decisive repricing' },
    { key: 'LONDON_CLOSE', label: 'London Close', start: 10 * 60, end: 12 * 60, active: 'ACTIVE', mode: 'LIVE', personality: 'Distribution / closing volatility' },
    { key: 'NY_PM', label: 'NY PM', start: 13 * 60 + 30, end: 15 * 60, active: 'ACTIVE', mode: 'PREP', personality: 'Selective continuation only' }
  ];
  const m = minutesET(now);
  const weekend = inWeekend(now);
  if (weekend) {
    const next = nextWindowCountdown(now, windows);
    return {
      key: 'WEEKEND',
      current: 'Weekend / market closed',
      next: next.name,
      countdownMinutes: next.minutes,
      mode: 'WEEKEND',
      state: 'SLEEPING',
      personality: 'No active execution context',
      windows
    };
  }
  if (m >= 15 * 60 && m < 16 * 60) {
    const next = nextWindowCountdown(now, windows);
    return {
      key: 'ROLLOVER',
      current: 'Rollover / thin liquidity',
      next: next.name,
      countdownMinutes: next.minutes,
      mode: 'THIN',
      state: 'THIN',
      personality: 'Avoid aggressive execution',
      windows
    };
  }
  let current = null;
  for (const w of windows) {
    const active = (w.start <= w.end) ? (m >= w.start && m < w.end) : (m >= w.start || m < w.end);
    if (active) { current = w; break; }
  }
  if (!current) {
    const next = nextWindowCountdown(now, windows);
    return {
      key: 'PREP',
      current: 'No active kill zone',
      next: next.name,
      countdownMinutes: next.minutes,
      mode: 'PREP',
      state: 'PREP',
      personality: 'Prep only — wait for next valid window',
      windows
    };
  }
  const untilEnd = current.end >= m ? current.end - m : (24 * 60 - m + current.end);
  return {
    key: current.key,
    current: current.label,
    next: untilEnd <= 0 ? nextWindowCountdown(now, windows).name : `${current.label} closes in ${untilEnd}m`,
    countdownMinutes: untilEnd,
    mode: current.mode,
    state: current.active,
    personality: current.personality,
    windows
  };
}

function quoteFreshnessLabel(quoteTime, sessionMode) {
  if (!quoteTime) return 'Sleeping';
  const ageSec = Math.max(0, (Date.now() - new Date(quoteTime).getTime()) / 1000);
  if (sessionMode === 'WEEKEND') return 'Sleeping';
  if (ageSec <= 25) return 'Live';
  if (ageSec <= 180) return 'Delayed';
  return 'Sleeping';
}

function suggestedRefreshMs(sessionMode, freshness, newsCountdownMin) {
  if (sessionMode === 'WEEKEND') return 45000;
  if (sessionMode === 'THIN') return 30000;
  if (newsCountdownMin != null && newsCountdownMin <= 15) return 4000;
  if (freshness === 'Live' && sessionMode === 'LIVE') return 5000;
  if (sessionMode === 'PREP') return 12000;
  if (freshness === 'Delayed') return 15000;
  return 22000;
}

function computeDrawOnLiquidity({ pdh, pdl, pwh, pwl, premiumDiscount, pdlSweep, pdhSweep }) {
  if (pdlSweep && !pdhSweep) return `Upside draw: ${fmt(pdh) || 'PDH'} then ${fmt(pwh) || 'PWH'}`;
  if (pdhSweep && !pdlSweep) return `Downside draw: ${fmt(pdl) || 'PDL'} then ${fmt(pwl) || 'PWL'}`;
  if (premiumDiscount === 'Discount') return `Reversion target: ${fmt(pdh) || 'PDH'}`;
  if (premiumDiscount === 'Premium') return `Reversion target: ${fmt(pdl) || 'PDL'}`;
  return 'Neutral / waiting for sweep';
}

function diffPct(a, b) { return a && b ? ((a - b) / b) * 100 : null; }
function gradeFromScore(score) { if (score >= 86) return 'A'; if (score >= 72) return 'B'; if (score >= 58) return 'C'; if (score >= 42) return 'D'; return 'F'; }
function labelFromPct(v) { if (v >= 82) return 'HIGH'; if (v >= 68) return 'MEDIUM-HIGH'; if (v >= 52) return 'MEDIUM'; if (v >= 36) return 'LOW'; return 'UNRELIABLE'; }
function confidenceFromIntegrity(score, integrity) { if (integrity === 'UNRELIABLE') return 'UNRELIABLE'; if (score >= 82) return 'MEDIUM-HIGH'; if (score >= 65) return 'MEDIUM'; return 'LOW'; }

function buildReplayFrames(candles, pdh, pdl, eq) {
  return candles.slice(-32).map((c) => {
    let bias = 'NEUTRAL';
    if (pdl != null && c.low < pdl && c.close > (eq ?? pdl)) bias = 'BULLISH';
    else if (pdh != null && c.high > pdh && c.close < (eq ?? pdh)) bias = 'BEARISH';
    else if (eq != null) bias = c.close > eq ? 'BULLISH LEAN' : 'BEARISH LEAN';
    return { time: c.time, close: round(c.close), high: round(c.high), low: round(c.low), bias, note: `${bias} at ${round(c.close)}` };
  });
}

function seriesChange(closes) {
  const a = closes.filter(v => v != null);
  if (a.length < 2) return null;
  return a[a.length - 1] - a[0];
}

function correlationDirection(a, b) {
  const ca = seriesChange(a);
  const cb = seriesChange(b);
  if (ca == null || cb == null) return 'Unavailable';
  return (ca >= 0 && cb >= 0) || (ca < 0 && cb < 0) ? 'Positive' : 'Inverse';
}

function topAndTail(candles) {
  const highs = candles.map(c => c.high).filter(v => v != null);
  const lows = candles.map(c => c.low).filter(v => v != null);
  return { highest: highs.length ? Math.max(...highs) : null, lowest: lows.length ? Math.min(...lows) : null };
}

function detectNewsRisk(calendar, now) {
  const result = { verdict: 'CLEAR', red: [], medium: [], nextEvent: null, countdownMinutes: null };
  const events = (calendar || []).filter(ev => {
    const country = String(ev.country || ev.countryCode || '').toUpperCase();
    return country.includes('US') || country === 'USD';
  }).map(ev => {
    const impact = String(ev.impact || ev.importance || ev.effect || '').toLowerCase();
    const title = ev.event || ev.name || ev.title || 'Event';
    const dtRaw = ev.date || ev.datetime || ev.time || null;
    let eventDate = null;
    if (dtRaw) {
      const parsed = new Date(dtRaw);
      if (!Number.isNaN(parsed.getTime())) eventDate = parsed;
    }
    return { title, impact, eventDate };
  });

  for (const ev of events) {
    const label = `${ev.title}${ev.eventDate ? ` — ${formatHuman('America/New_York', ev.eventDate)}` : ''}`;
    if (ev.impact.includes('high') || ev.impact.includes('3')) result.red.push(label);
    else if (ev.impact.includes('medium') || ev.impact.includes('2')) result.medium.push(label);
    if (ev.eventDate) {
      const diffMin = Math.round((ev.eventDate.getTime() - now.getTime()) / 60000);
      if (diffMin >= -60 && (result.countdownMinutes == null || Math.abs(diffMin) < Math.abs(result.countdownMinutes))) {
        result.countdownMinutes = diffMin;
        result.nextEvent = label;
      }
    }
  }

  if (result.countdownMinutes != null) {
    if (Math.abs(result.countdownMinutes) <= 30) result.verdict = 'HIGH RISK';
    else if (Math.abs(result.countdownMinutes) <= 60) result.verdict = 'CAUTION';
  } else if (result.red.length) result.verdict = 'CAUTION';
  return result;
}

function buildConfidenceSplit({ freshness, integrity, sessionMode, newsVerdict, totalScore, pdlSweep, pdhSweep, displacementScore }) {
  const dataScore = integrity === 'HIGH' ? (freshness === 'Live' ? 88 : 72) : integrity === 'LOW' ? 46 : 24;
  const structureScore = (pdlSweep || pdhSweep ? 72 : 44) + displacementScore;
  const sessionScore = sessionMode === 'LIVE' ? 82 : sessionMode === 'PREP' ? 52 : sessionMode === 'THIN' ? 30 : 12;
  const newsScore = newsVerdict === 'CLEAR' ? 84 : newsVerdict === 'CAUTION' ? 54 : 16;
  const executionScore = clamp(Math.round((totalScore + dataScore + sessionScore) / 3), 18, 94);
  return {
    data: { score: clamp(dataScore, 0, 100), label: labelFromPct(clamp(dataScore, 0, 100)) },
    structure: { score: clamp(structureScore, 0, 100), label: labelFromPct(clamp(structureScore, 0, 100)) },
    session: { score: clamp(sessionScore, 0, 100), label: labelFromPct(clamp(sessionScore, 0, 100)) },
    news: { score: clamp(newsScore, 0, 100), label: labelFromPct(clamp(newsScore, 0, 100)) },
    execution: { score: clamp(executionScore, 0, 100), label: labelFromPct(clamp(executionScore, 0, 100)) }
  };
}

function buildContradictionEngine(ctx) {
  const reasons = [];
  const supports = [];
  const blockers = [];
  if (ctx.newsVerdict === 'HIGH RISK') blockers.push('Major USD event is too close; execution quality is capped.');
  if (ctx.integrity !== 'HIGH') blockers.push(`Data integrity is ${ctx.integrity}; precision claims must be reduced.`);
  if (ctx.sessionMode === 'THIN' || ctx.sessionMode === 'WEEKEND') blockers.push('Session context is degraded or closed.');

  if (ctx.pdlSweep) supports.push('Prior-day sell-side liquidity has been taken.');
  if (ctx.pdhSweep) supports.push('Prior-day buy-side liquidity has been taken.');
  if (ctx.premiumDiscount === 'Discount') supports.push('Price is trading in discount relative to the selected dealing range.');
  if (ctx.premiumDiscount === 'Premium') supports.push('Price is trading in premium relative to the selected dealing range.');

  if (ctx.structuralBias.includes('BULL') && ctx.premiumDiscount === 'Premium') reasons.push('Bullish lean exists, but price is not in discount.');
  if (ctx.structuralBias.includes('BEAR') && ctx.premiumDiscount === 'Discount') reasons.push('Bearish lean exists, but price is not in premium.');
  if (!(ctx.pdlSweep || ctx.pdhSweep)) reasons.push('No prior-day sweep is confirmed yet.');
  if (ctx.displacement === 'Weak') reasons.push('Displacement proxy is weak; follow-through is not persuasive.');
  if (ctx.sessionMode === 'PREP') reasons.push('Session is not yet inside the strongest execution window.');
  if (ctx.newsVerdict === 'CAUTION') reasons.push('Macro/news timing limits confidence.');

  let status = 'ALIGNED';
  if (blockers.length) status = 'BLOCKED';
  else if (reasons.length >= 2) status = 'CONFLICTED';
  else if (reasons.length === 1) status = 'MIXED';

  const summary = status === 'ALIGNED'
    ? 'Most major components point in the same direction.'
    : status === 'MIXED'
      ? 'The idea has one major friction that should be respected.'
      : status === 'CONFLICTED'
        ? 'Multiple components disagree, so conviction must stay reduced.'
        : 'The engine is intentionally preventing aggressive interpretation.';

  return { status, summary, supports, frictions: reasons, blockers };
}

function buildStateMachine(ctx) {
  const states = [];
  if (ctx.pdlSweep) states.push({ label: 'PDL swept', tone: 'bull' });
  if (ctx.pdhSweep) states.push({ label: 'PDH swept', tone: 'bear' });
  if (ctx.pwlSweep) states.push({ label: 'Weekly sell-side taken', tone: 'bull' });
  if (ctx.pwhSweep) states.push({ label: 'Weekly buy-side taken', tone: 'bear' });
  if (ctx.currentPrice != null && ctx.eq != null) states.push({ label: ctx.currentPrice > ctx.eq ? 'Trading above EQ' : ctx.currentPrice < ctx.eq ? 'Trading below EQ' : 'At EQ', tone: 'neutral' });
  if (ctx.currentPrice != null && ctx.dailyOpen != null) states.push({ label: ctx.currentPrice > ctx.dailyOpen ? 'Above daily open' : ctx.currentPrice < ctx.dailyOpen ? 'Below daily open' : 'At daily open', tone: 'neutral' });

  let currentState = 'Inside prior-day range / waiting';
  let nextState = 'Wait for a clean sweep or reclaim.';
  let phase = 'PRE-EXPANSION';
  if (ctx.pdlSweep && ctx.currentPrice != null && ctx.eq != null && ctx.currentPrice > ctx.eq) {
    currentState = 'Recovering from prior-day sell-side raid';
    nextState = 'Hold discount and continue toward PDH.';
    phase = 'REPRICING';
  } else if (ctx.pdhSweep && ctx.currentPrice != null && ctx.eq != null && ctx.currentPrice < ctx.eq) {
    currentState = 'Rejecting after prior-day buy-side raid';
    nextState = 'Sustain premium rejection toward PDL.';
    phase = 'REPRICING';
  } else if (ctx.pdlSweep) {
    currentState = 'Sell-side taken, reclaim still pending';
    nextState = 'Need acceptance back above EQ/open.';
    phase = 'VALIDATION';
  } else if (ctx.pdhSweep) {
    currentState = 'Buy-side taken, rejection still pending';
    nextState = 'Need acceptance back below EQ/open.';
    phase = 'VALIDATION';
  }

  return { currentState, nextState, phase, states };
}

function buildScenarioTree(ctx) {
  const primaryBias = ctx.structuralBias.includes('BULL') ? 'LONG' : ctx.structuralBias.includes('BEAR') ? 'SHORT' : 'NEUTRAL';
  const primary = primaryBias === 'LONG'
    ? 'Continuation higher only if discount holds and price keeps accepting above EQ / daily open.'
    : primaryBias === 'SHORT'
      ? 'Continuation lower only if premium rejection holds and price keeps accepting below EQ / daily open.'
      : 'No primary directional scenario has earned full control yet.';
  const alternative = primaryBias === 'LONG'
    ? 'Alternative bearish path appears if the recovery fails and price slips back inside the old range.'
    : primaryBias === 'SHORT'
      ? 'Alternative bullish path appears if the rejection fails and price reclaims the prior range.'
      : 'Alternative path is whichever side first sweeps and then reclaims a key threshold.';
  const invalidation = primaryBias === 'LONG'
    ? 'Invalid if discount fails and price loses reclaimed thresholds.'
    : primaryBias === 'SHORT'
      ? 'Invalid if premium rejection fails and price reclaims rejected thresholds.'
      : 'Invalidation is replaced by structural confirmation; no single-sided idea exists yet.';
  const waits = [];
  if (!(ctx.pdlSweep || ctx.pdhSweep)) waits.push('a prior-day liquidity sweep');
  if (ctx.sessionMode !== 'LIVE') waits.push('an active execution session');
  if (ctx.newsVerdict !== 'CLEAR') waits.push('cleaner news timing');
  if (ctx.displacement === 'Weak') waits.push('stronger displacement / follow-through');
  return { primary, alternative, invalidation, waits, branchCount: primaryBias === 'NEUTRAL' ? 3 : 2 };
}

function buildSetupGate(ctx) {
  const codes = [];
  if (!(ctx.pdlSweep || ctx.pdhSweep)) codes.push({ code: 'R1', text: 'No prior-day sweep is confirmed.' });
  if (ctx.newsVerdict === 'HIGH RISK') codes.push({ code: 'R2', text: 'Major news is too close.' });
  if (ctx.integrity !== 'HIGH') codes.push({ code: 'R3', text: `Data integrity is ${ctx.integrity}.` });
  if (ctx.sessionMode !== 'LIVE') codes.push({ code: 'R4', text: 'Session is not in a strong live execution window.' });
  if (ctx.contradiction.status === 'CONFLICTED' || ctx.contradiction.status === 'BLOCKED') codes.push({ code: 'R5', text: 'Contradictions are unresolved.' });
  if (ctx.displacement === 'Weak') codes.push({ code: 'R6', text: 'Displacement proxy is weak.' });

  let status = 'ELIGIBLE';
  if (ctx.sessionMode === 'THIN' || ctx.sessionMode === 'WEEKEND' || ctx.newsVerdict === 'HIGH RISK') status = 'BLOCKED';
  else if (ctx.integrity === 'UNRELIABLE') status = 'NARRATIVE ONLY';
  else if (codes.length >= 3) status = 'WATCHLIST ONLY';
  else if (codes.length >= 1) status = 'WATCHLIST ONLY';

  const reason = status === 'ELIGIBLE'
    ? 'Core gates pass. Execution still requires chart-side verification.'
    : status === 'WATCHLIST ONLY'
      ? 'Interesting, but at least one key requirement remains incomplete.'
      : status === 'NARRATIVE ONLY'
        ? 'Useful for context, not for precise execution planning.'
        : 'The system is explicitly blocking aggressive setup language.';

  return { status, reason, codes, eligible: status === 'ELIGIBLE' };
}



function buildSignalBox(ctx) {
  const hasSweep = ctx.pdlSweep || ctx.pdhSweep;
  const aligned = ctx.contradiction.status === 'ALIGNED';
  const conflicted = ctx.contradiction.status === 'CONFLICTED' || ctx.contradiction.status === 'BLOCKED';
  const inExecutionWindow = ctx.sessionMode === 'LIVE';
  const cleanNews = ctx.newsVerdict === 'CLEAR';
  const blockedByNews = ctx.newsVerdict === 'HIGH RISK';
  const strongIntegrity = ctx.integrity === 'HIGH';
  const acceptableIntegrity = ctx.integrity === 'HIGH' || ctx.integrity === 'ACCEPTABLE';
  const aboveEq = ctx.currentPrice != null && ctx.eq != null ? ctx.currentPrice > ctx.eq : false;
  const belowEq = ctx.currentPrice != null && ctx.eq != null ? ctx.currentPrice < ctx.eq : false;
  const aboveOpen = ctx.currentPrice != null && ctx.dailyOpen != null ? ctx.currentPrice > ctx.dailyOpen : false;
  const belowOpen = ctx.currentPrice != null && ctx.dailyOpen != null ? ctx.currentPrice < ctx.dailyOpen : false;
  const strongDisp = ctx.displacement === 'Strong';
  const moderateDisp = ctx.displacement === 'Moderate';
  const directionalLong = ctx.pdlSweep && (aboveEq || aboveOpen);
  const directionalShort = ctx.pdhSweep && (belowEq || belowOpen);

  let direction = 'NEUTRAL';
  if (directionalLong && !directionalShort) direction = 'LONG';
  else if (directionalShort && !directionalLong) direction = 'SHORT';
  else if (ctx.structuralBias.includes('BULL') && !ctx.structuralBias.includes('BEAR')) direction = 'LONG';
  else if (ctx.structuralBias.includes('BEAR') && !ctx.structuralBias.includes('BULL')) direction = 'SHORT';
  else if (conflicted) direction = 'MIXED';

  const triggerList = [];
  const invalidationList = [];
  const confirmed = [];
  const proxy = [];
  const missing = [];
  const notStronger = [];
  const reasonCodes = [];

  const hasCoreFields = [ctx.currentPrice, ctx.pdh, ctx.pdl, ctx.eq, ctx.dailyOpen].every(v => Number.isFinite(v));
  if (!hasCoreFields) {
    reasonCodes.push({ code: 'S0', text: 'Core price / prior-day range fields are incomplete or stale.' });
  }
  if (!hasSweep) reasonCodes.push({ code: 'S1', text: 'No confirmed prior-day liquidity sweep yet.' });
  if (!inExecutionWindow) reasonCodes.push({ code: 'S2', text: 'Current session is not a live execution window.' });
  if (!cleanNews) reasonCodes.push({ code: 'S3', text: `News verdict is ${ctx.newsVerdict}.` });
  if (conflicted) reasonCodes.push({ code: 'S4', text: 'Evidence buckets are not aligned cleanly.' });
  if (!(strongDisp || moderateDisp)) reasonCodes.push({ code: 'S5', text: 'Displacement / follow-through is still weak.' });
  if (!acceptableIntegrity) reasonCodes.push({ code: 'S6', text: `Data integrity is ${ctx.integrity}.` });
  if (direction === 'NEUTRAL' || direction === 'MIXED') reasonCodes.push({ code: 'S7', text: 'Directional bias is not resolved enough for an execution-grade signal.' });

  if (ctx.pdlSweep) confirmed.push('Prior-day sell-side liquidity sweep is confirmed.');
  if (ctx.pdhSweep) confirmed.push('Prior-day buy-side liquidity sweep is confirmed.');
  if (aboveEq) confirmed.push('Price is trading above equilibrium.');
  if (belowEq) confirmed.push('Price is trading below equilibrium.');
  if (aboveOpen) confirmed.push('Price is holding above daily open.');
  if (belowOpen) confirmed.push('Price is holding below daily open.');
  if (inExecutionWindow) confirmed.push(`Active execution window: ${ctx.sessionName}.`);
  if (cleanNews) confirmed.push('News timing is not actively blocking signal quality.');
  if (aligned) confirmed.push('The contradiction engine is aligned.');
  if (strongIntegrity) confirmed.push('Data integrity is high.');

  if (moderateDisp) proxy.push('Displacement is moderate, not dominant.');
  if (strongDisp) proxy.push('Displacement proxy is strong, but still not candle-level entry confirmation.');
  if (ctx.sessionMode === 'PREP') proxy.push('Narrative context is developing before the next active session.');
  if (ctx.structuralBias === 'NEUTRAL') proxy.push('The higher-level structural bias remains reduced / balanced.');

  if (!hasSweep) missing.push('Need a confirmed PDH or PDL sweep first.');
  if (direction === 'LONG' && !(aboveEq || aboveOpen)) missing.push('Need bullish acceptance above EQ / open cluster.');
  if (direction === 'SHORT' && !(belowEq || belowOpen)) missing.push('Need bearish acceptance below EQ / open cluster.');
  if (!inExecutionWindow) missing.push(`Need a live execution window, not ${ctx.sessionMode}.`);
  if (!cleanNews) missing.push(`Need cleaner macro timing than ${ctx.newsVerdict}.`);
  if (!(strongDisp || moderateDisp)) missing.push('Need stronger displacement / follow-through.');
  if (!acceptableIntegrity) missing.push(`Need better integrity than ${ctx.integrity}.`);
  if (direction === 'NEUTRAL' || direction === 'MIXED') missing.push('Need direction to resolve more clearly.');

  if (blockedByNews) notStronger.push('High-risk news is actively capping signal quality.');
  if (conflicted) notStronger.push('Contradictions remain unresolved.');
  if (!strongIntegrity) notStronger.push(`Integrity is ${ctx.integrity}, not high.`);
  if (!(strongDisp || moderateDisp)) notStronger.push('Displacement proxy remains weak.');
  if (!hasSweep) notStronger.push('Without a sweep, the card must stay conservative.');
  if (!inExecutionWindow) notStronger.push('Execution timing is not live enough yet.');

  let status = 'NO SIGNAL';
  if (blockedByNews || ctx.sessionMode === 'THIN' || ctx.sessionMode === 'WEEKEND' || !acceptableIntegrity) {
    status = 'NO SIGNAL';
  } else if (direction !== 'NEUTRAL' && direction !== 'MIXED' && hasSweep && inExecutionWindow && cleanNews && aligned && (strongDisp || moderateDisp) && acceptableIntegrity) {
    status = 'VALID SIGNAL';
  } else if (direction !== 'NEUTRAL' && hasSweep && (inExecutionWindow || ctx.sessionMode === 'PREP') && acceptableIntegrity) {
    status = 'CONDITIONAL SIGNAL';
  } else if (hasSweep || direction !== 'NEUTRAL' || ctx.structuralBias !== 'NEUTRAL') {
    status = 'WATCHLIST';
  }

  let strength = 'Stand down';
  if (status === 'WATCHLIST') strength = ctx.totalScore >= 72 ? 'Developing' : 'Weak';
  if (status === 'CONDITIONAL SIGNAL') strength = ctx.totalScore >= 85 ? 'Strong' : 'Developing';
  if (status === 'VALID SIGNAL') strength = ctx.totalScore >= 88 ? 'Confirmed' : 'Strong';

  let lead = 'No valid ICT setup currently.';
  if (status === 'WATCHLIST') lead = direction === 'NEUTRAL' || direction === 'MIXED'
    ? 'Context is interesting, but direction remains unresolved.'
    : `${direction} context exists, but this is still watchlist-quality only.`;
  if (status === 'CONDITIONAL SIGNAL') lead = `${direction} setup logic is developing; at least one trigger still needs confirmation.`;
  if (status === 'VALID SIGNAL') lead = `${direction} setup conditions are aligned enough to monitor for execution on your chart.`;

  let traderInstruction = 'Stand down';
  if (status === 'WATCHLIST') traderInstruction = 'Watch';
  if (status === 'CONDITIONAL SIGNAL') traderInstruction = 'Prepare';
  if (status === 'VALID SIGNAL') traderInstruction = 'Eligible';
  if (blockedByNews || ctx.sessionMode === 'THIN') traderInstruction = 'Do nothing';

  const executionWindow = status === 'VALID SIGNAL'
    ? `Active now · ${ctx.sessionName}`
    : inExecutionWindow
      ? `Active now · ${ctx.sessionName}`
      : ctx.nextSessionName
        ? `Next: ${ctx.nextSessionName}`
        : 'Too early / too late';

  if (direction === 'LONG') {
    triggerList.push('Need discount hold / continued acceptance above EQ-open cluster.');
    if (ctx.pdlSweep) triggerList.push('Use the PDL sweep as the structural anchor.');
    if (!aboveEq && !aboveOpen) triggerList.push('Wait for bullish reclaim above EQ or daily open.');
    invalidationList.push('Lose reclaimed bullish thresholds and downgrade immediately.');
    invalidationList.push('A failed hold back below EQ/open weakens the long case.');
  } else if (direction === 'SHORT') {
    triggerList.push('Need premium rejection / continued acceptance below EQ-open cluster.');
    if (ctx.pdhSweep) triggerList.push('Use the PDH sweep as the structural anchor.');
    if (!belowEq && !belowOpen) triggerList.push('Wait for bearish acceptance below EQ or daily open.');
    invalidationList.push('Reclaiming rejected bearish thresholds invalidates the short case.');
    invalidationList.push('A sustained move back above EQ/open weakens the short case.');
  } else {
    triggerList.push('Need a cleaner sweep-and-reclaim or sweep-and-reject sequence.');
    triggerList.push('Direction must resolve before execution language is allowed.');
    invalidationList.push('If price stays trapped inside the range, keep the card neutral.');
  }

  (ctx.scenarioTree.waits || []).forEach(w => triggerList.push(`Wait for ${w}.`));
  invalidationList.unshift(ctx.scenarioTree.invalidation || 'No invalidation text loaded.');
  invalidationList.push(cleanNews ? 'News is not the active invalidation risk.' : `News can still degrade this setup from ${ctx.newsVerdict}.`);

  const dedupeList = arr => [...new Set(arr.filter(Boolean).map(x => String(x).trim()).filter(Boolean))];
  const cleanedTriggerList = dedupeList(triggerList);
  const cleanedInvalidationList = dedupeList(invalidationList);

  const triggerHeadline = status === 'VALID SIGNAL'
    ? 'Trigger stack is sufficiently aligned.'
    : status === 'CONDITIONAL SIGNAL'
      ? 'One or more final triggers are still missing.'
      : status === 'WATCHLIST'
        ? 'Interesting context only — do not force execution.'
        : 'No execution-grade signal is available right now.';

  const invalidationHeadline = ctx.scenarioTree.invalidation || 'See scenario tree for invalidation.';

  return {
    status,
    direction,
    lead,
    strength,
    liveTag: ctx.freshness === 'Live' ? 'LIVE' : ctx.freshness === 'Delayed' ? 'DELAYED' : 'SLEEPING',
    traderInstruction,
    executionWindow,
    triggerHeadline,
    triggerList: cleanedTriggerList,
    invalidationHeadline,
    invalidationList: cleanedInvalidationList,
    reasonCodes: reasonCodes.length ? reasonCodes : [{ code: 'PASS', text: 'No active reason code is blocking this card.' }],
    confidenceSnapshot: {
      data: `${ctx.confidenceSplit.data.label} (${ctx.confidenceSplit.data.score})`,
      structure: `${ctx.confidenceSplit.structure.label} (${ctx.confidenceSplit.structure.score})`,
      session: `${ctx.confidenceSplit.session.label} (${ctx.confidenceSplit.session.score})`,
      macroData: `${ctx.confidenceSplit.news.label} (${ctx.confidenceSplit.news.score})`,
      execution: `${ctx.confidenceSplit.execution.label} (${ctx.confidenceSplit.execution.score})`
    },
    strengthScore: status === 'VALID SIGNAL' ? Math.max(82, ctx.totalScore) : status === 'CONDITIONAL SIGNAL' ? Math.max(58, Math.min(81, ctx.totalScore)) : status === 'WATCHLIST' ? Math.max(34, Math.min(57, ctx.totalScore)) : Math.max(10, Math.min(33, ctx.totalScore)),
    explain: { confirmed, proxy, missing, notStronger }
  };
}

function buildMarketDNA(ctx) {
  const range = ctx.dailyHigh != null && ctx.dailyLow != null ? ctx.dailyHigh - ctx.dailyLow : null;
  const avgRange = ctx.avgRange || null;
  const volatility = range != null && avgRange ? (range > avgRange * 2.4 ? 'Expanded' : range > avgRange * 1.5 ? 'Active' : 'Contained') : 'Unclear';
  const regime = ctx.pdlSweep || ctx.pdhSweep ? 'Sweep / repricing day' : ctx.sessionMode === 'PREP' ? 'Waiting / prep day' : 'Inside-range day';
  const cleanliness = ctx.contradiction.status === 'ALIGNED' ? 'High' : ctx.contradiction.status === 'MIXED' ? 'Medium' : 'Low';
  const opportunity = ctx.setupGate.status === 'ELIGIBLE' ? 'Open' : ctx.setupGate.status === 'WATCHLIST ONLY' ? 'Developing' : 'Closed';
  return { regime, volatility, cleanliness, opportunity, narrative: `${regime}; volatility ${volatility.toLowerCase()}, setup cleanliness ${cleanliness.toLowerCase()}.` };
}

function buildSourceTrustLayer(ctx) {
  return {
    marketFeedFreshness: ctx.statusLabel,
    calendarFreshness: ctx.newsEnabled ? 'Configured' : 'Not configured',
    newsFreshness: ctx.newsEnabled ? 'Configured' : 'Not configured',
    consensusQuality: ctx.contradiction.status === 'ALIGNED' ? 'Strong' : ctx.contradiction.status === 'MIXED' ? 'Partial' : 'Weak',
    excludedSourcesCount: 0,
    summary: ctx.newsEnabled ? 'Primary market feed + calendar/news sources are active.' : 'Primary market feed is active, but macro/news depth remains capped until FMP is configured.'
  };
}

function buildWhyBias(ctx) {
  const bullish = [];
  const bearish = [];
  const neutral = [];
  if (ctx.pdlSweep) bullish.push('Prior-day sell-side sweep is confirmed.');
  if (ctx.currentPrice != null && ctx.eq != null && ctx.currentPrice > ctx.eq) bullish.push('Price is trading above equilibrium.');
  if (ctx.currentPrice != null && ctx.dailyOpen != null && ctx.currentPrice > ctx.dailyOpen) bullish.push('Price is holding above daily open.');
  if (ctx.pdhSweep) bearish.push('Prior-day buy-side sweep is confirmed.');
  if (ctx.currentPrice != null && ctx.eq != null && ctx.currentPrice < ctx.eq) bearish.push('Price is trading below equilibrium.');
  if (ctx.currentPrice != null && ctx.dailyOpen != null && ctx.currentPrice < ctx.dailyOpen) bearish.push('Price is holding below daily open.');
  if (!(ctx.pdlSweep || ctx.pdhSweep)) neutral.push('No prior-day sweep is confirmed yet.');
  if (ctx.newsVerdict !== 'CLEAR') neutral.push(`News verdict is ${ctx.newsVerdict}.`);
  if (ctx.sessionMode !== 'LIVE') neutral.push(`Session mode is ${ctx.sessionMode}.`);
  return {
    summary: ctx.structuralBias === 'NEUTRAL' ? 'Bias is intentionally reduced because structural evidence is incomplete or mixed.' : `Bias leans ${ctx.structuralBias.toLowerCase()} but remains gated by session/news/integrity.` ,
    bullish, bearish, neutral,
    invalidation: ctx.scenarioTree?.invalidation || 'See scenario tree.'
  };
}

function buildNarrativeFlow(ctx) {
  let happened = 'Market remains inside broad reference ranges with no decisive sweep yet.';
  if (ctx.pdlSweep && !ctx.pdhSweep) happened = 'Price raided prior-day sell-side liquidity and is attempting to reprice higher.';
  else if (ctx.pdhSweep && !ctx.pdlSweep) happened = 'Price raided prior-day buy-side liquidity and is attempting to reprice lower.';
  else if (ctx.pdlSweep && ctx.pdhSweep) happened = 'Both sides of prior-day liquidity have been touched, reducing structural cleanliness.';

  const stateNow = ctx.stateMachine.currentState;
  let traderAction = 'Stay patient and protect discipline until a cleaner state appears.';
  if (ctx.setupGate.status === 'ELIGIBLE') traderAction = 'Watch the active window closely and verify the setup on your execution chart before doing anything.';
  else if (ctx.setupGate.status === 'WATCHLIST ONLY') traderAction = 'Keep this on the watchlist; wait for the missing gate(s) to clear.';
  else if (ctx.setupGate.status === 'BLOCKED') traderAction = 'Do nothing aggressively; let the block condition pass first.';
  return { happened, stateNow, traderAction };
}

function buildDailyBrief(ctx) {
  const headline = ctx.setupGate.status === 'ELIGIBLE'
    ? `${ctx.structuralBias === 'NEUTRAL' ? 'Balanced market' : ctx.structuralBias} with live-session eligibility.`
    : ctx.setupGate.status === 'WATCHLIST ONLY'
      ? `${ctx.structuralBias === 'NEUTRAL' ? 'Mixed market' : ctx.structuralBias} — watchlist quality only.`
      : `${ctx.structuralBias === 'NEUTRAL' ? 'Mixed market' : ctx.structuralBias} — stand down for now.`;
  const bullets = [
    `Current state: ${ctx.stateMachine.currentState}`,
    `Session: ${ctx.session.current} / ${ctx.session.mode}`,
    `News: ${ctx.newsVerdict}`,
    `Next watch item: ${ctx.scenarioTree.waits[0] || 'Maintain current conditions'}`
  ];
  return { headline, bullets };
}

function buildSmartFocus(ctx) {
  const targets = [];
  let targetId = 'setupGate';
  let title = 'Start with setup eligibility.';
  let reason = 'This is the fastest way to know whether the system even allows a setup today.';
  if (ctx.newsVerdict === 'HIGH RISK') {
    targetId = 'newsIntelligence';
    title = 'Macro risk is the priority right now.';
    reason = 'High-risk news timing outranks structural curiosity.';
    targets.push('News timing', 'Actionability block', 'Post-release digestion');
  } else if (ctx.contradiction.status === 'CONFLICTED' || ctx.contradiction.status === 'BLOCKED') {
    targetId = 'contradictionEngine';
    title = 'Resolve contradictions before reading bias aggressively.';
    reason = 'Multiple components disagree, so the engine wants you to inspect the conflict first.';
    targets.push('Bias conflict', 'Premium/discount mismatch', 'Session/news friction');
  } else if (!(ctx.pdlSweep || ctx.pdhSweep)) {
    targetId = 'whyNoSetup';
    title = 'No sweep yet — patience is the edge.';
    reason = 'Without a confirmed prior-day sweep, the model intentionally degrades setup language.';
    targets.push('Wait for sweep', 'Protect discipline', 'Review current state');
  } else if (ctx.setupGate.status === 'ELIGIBLE') {
    targetId = 'scenarioTree';
    title = 'A scenario path exists — map both sides before reacting.';
    reason = 'Eligibility is open, so the next task is understanding the primary and alternative paths.';
    targets.push('Primary path', 'Alternative path', 'Invalidation');
  }
  if (!targets.length) targets.push('Setup gate', 'Current state', 'Daily brief');
  const note = ctx.setupGate.status === 'ELIGIBLE' ? 'Still verify on the execution chart; the website is not your broker feed.' : 'A strong focus card should reduce over-trading and scrolling.';
  return { targetId, title, reason, targets, note, priority: targetId };
}

function buildWhyNoSetup(setupGate) {
  if (setupGate.status === 'ELIGIBLE') {
    return {
      title: 'Why no setup? — not applicable',
      reason: 'The gate is open, but execution still requires chart-side confirmation.',
      items: ['A scenario path exists.', 'Session/news/integrity gates are not blocking.', 'Use discipline before acting.']
    };
  }
  return {
    title: 'Why no valid setup right now?',
    reason: setupGate.reason,
    items: setupGate.codes.map(x => `${x.code}: ${x.text}`)
  };
}

function buildDashboard(payload) {
  const { symbol, tf, price, dailyCandles, weeklyCandles, chartCandles, analysisCandles, replayCandles, compareSeries, macroSeries, newsPack } = payload;
  const now = new Date();
  const session = sessionEngine(now);
  const priceNode = price?.prices?.[0] || null;
  const bid = safeNum(priceNode?.closeoutBid || priceNode?.bids?.[0]?.price);
  const ask = safeNum(priceNode?.closeoutAsk || priceNode?.asks?.[0]?.price);
  const currentPrice = bid != null && ask != null ? (bid + ask) / 2 : safeNum(priceNode?.closeoutBid || priceNode?.closeoutAsk);
  const spread = bid != null && ask != null ? ask - bid : null;
  const quoteTime = priceNode?.time || null;
  const freshness = quoteFreshnessLabel(quoteTime, session.mode);

  const daily = (dailyCandles?.candles || []).map(parseCandle);
  const weekly = (weeklyCandles?.candles || []).map(parseCandle);
  const chart = (chartCandles?.candles || []).map(parseCandle).filter(c => c.open != null && c.close != null);
  const intra = (analysisCandles?.candles || []).map(parseCandle).filter(c => c.open != null && c.close != null);
  const replaySeries = (replayCandles?.candles || []).map(parseCandle).filter(c => c.open != null && c.close != null);

  const completeDaily = daily.filter(c => c.complete);
  const completeWeekly = weekly.filter(c => c.complete);
  const latestDay = last(daily);
  const currentNyDate = formatDateKey('America/New_York', now);
  let currentDay = null;
  let prevDay = null;
  if (latestDay && !latestDay.complete) {
    currentDay = latestDay;
    prevDay = completeDaily[completeDaily.length - 1] || null;
  } else if (latestDay && formatDateKey('America/New_York', new Date(latestDay.time)) === currentNyDate) {
    currentDay = latestDay;
    prevDay = completeDaily[completeDaily.length - 2] || completeDaily[completeDaily.length - 1] || null;
  } else {
    prevDay = completeDaily[completeDaily.length - 1] || null;
  }
  const prevWeek = completeWeekly[completeWeekly.length - 1] || null;

  const dailyOpen = currentDay?.open ?? null;
  const dailyHigh = currentDay?.high ?? null;
  const dailyLow = currentDay?.low ?? null;
  const pdh = prevDay?.high ?? null;
  const pdl = prevDay?.low ?? null;
  const pwh = prevWeek?.high ?? null;
  const pwl = prevWeek?.low ?? null;
  const eq = pdh != null && pdl != null ? (pdh + pdl) / 2 : (pwh != null && pwl != null ? (pwh + pwl) / 2 : null);
  const rangeBasis = pdh != null && pdl != null ? 'Previous day range' : pwh != null && pwl != null ? 'Previous week range' : 'Estimated / unstable range basis';

  const pdlSweep = dailyLow != null && pdl != null ? dailyLow < pdl : false;
  const pdhSweep = dailyHigh != null && pdh != null ? dailyHigh > pdh : false;
  const pwlSweep = dailyLow != null && pwl != null ? dailyLow < pwl : false;
  const pwhSweep = dailyHigh != null && pwh != null ? dailyHigh > pwh : false;

  let premiumDiscount = 'Equilibrium';
  if (currentPrice != null && eq != null) {
    const range = Math.abs((pdh ?? pwh ?? currentPrice) - (pdl ?? pwl ?? currentPrice));
    if (Math.abs(currentPrice - eq) <= range * 0.03) premiumDiscount = 'Equilibrium';
    else premiumDiscount = currentPrice > eq ? 'Premium' : 'Discount';
  }

  const avgRange = avg(intra.slice(-24).map(c => c.high - c.low)) || null;
  const latestIntra = last(intra);
  const move = latestIntra ? Math.abs(latestIntra.close - latestIntra.open) : null;
  const displacement = avgRange && move ? (move > avgRange * 0.8 ? 'Strong' : move > avgRange * 0.45 ? 'Moderate' : 'Weak') : 'Unknown';
  const displacementScore = displacement === 'Strong' ? 20 : displacement === 'Moderate' ? 10 : displacement === 'Weak' ? -6 : 0;

  let structuralBias = 'NEUTRAL';
  if (pdlSweep && !pdhSweep && currentPrice != null && eq != null && currentPrice > eq) structuralBias = 'BULLISH';
  else if (pdhSweep && !pdlSweep && currentPrice != null && eq != null && currentPrice < eq) structuralBias = 'BEARISH';
  else if (currentPrice != null && eq != null) structuralBias = currentPrice > eq ? 'BULLISH LEAN' : 'BEARISH LEAN';

  const newsRisk = detectNewsRisk(newsPack.calendar, now);
  const completeness = [currentPrice, pdh, pdl, dailyHigh, dailyLow, pwh, pwl].filter(v => v != null).length;
  let integrity = 'HIGH';
  if (currentPrice == null || pdh == null || pdl == null) integrity = 'LOW';
  if (completeness <= 3) integrity = 'UNRELIABLE';

  const timingScore = session.mode === 'LIVE' ? 18 : session.mode === 'PREP' ? 10 : 4;
  const sweepScore = (pdlSweep || pdhSweep ? 18 : 8) + (pwlSweep || pwhSweep ? 4 : 0);
  const biasScore = (structuralBias.includes('BULL') && premiumDiscount === 'Discount') || (structuralBias.includes('BEAR') && premiumDiscount === 'Premium') ? 18 : 10;
  const sessionScore = session.mode === 'LIVE' ? 16 : session.mode === 'PREP' ? 10 : 4;
  const newsScore = newsRisk.verdict === 'HIGH RISK' ? 5 : newsRisk.verdict === 'CAUTION' ? 10 : 16;
  const dataScore = integrity === 'HIGH' ? 16 : integrity === 'LOW' ? 9 : 4;
  const totalScore = clamp(timingScore + sweepScore + biasScore + sessionScore + newsScore + dataScore, 0, 100);
  const grade = gradeFromScore(totalScore);
  const confidence = confidenceFromIntegrity(totalScore, integrity);

  let actionability = 'CONDITIONAL';
  if (session.mode === 'THIN' || session.mode === 'WEEKEND') actionability = 'BLOCKED';
  else if ((pdlSweep || pdhSweep) && newsRisk.verdict !== 'HIGH RISK' && integrity === 'HIGH' && session.mode === 'LIVE') actionability = 'ACTIONABLE';
  else if (session.mode === 'PREP') actionability = 'PREP';

  const drawOnLiquidity = computeDrawOnLiquidity({ pdh, pdl, pwh, pwl, premiumDiscount, pdlSweep, pdhSweep });
  const sessionBias = session.mode === 'LIVE' ? structuralBias : `${structuralBias} / PREP`;
  const statusLabel = freshness === 'Live' ? 'Live' : freshness === 'Delayed' ? 'Delayed' : 'Sleeping';
  const suggestedMs = suggestedRefreshMs(session.mode, freshness, newsRisk.countdownMinutes);
  const quoteAgeSec = quoteTime ? Math.round((now.getTime() - new Date(quoteTime).getTime()) / 1000) : null;

  const contradiction = buildContradictionEngine({ structuralBias, premiumDiscount, pdlSweep, pdhSweep, newsVerdict: newsRisk.verdict, sessionMode: session.mode, integrity, displacement, currentPrice, dailyOpen, actionability });
  const stateMachine = buildStateMachine({ pdlSweep, pdhSweep, pwlSweep, pwhSweep, currentPrice, eq, dailyOpen });
  const confidenceSplit = buildConfidenceSplit({ freshness, integrity, sessionMode: session.mode, newsVerdict: newsRisk.verdict, totalScore, pdlSweep, pdhSweep, displacementScore });
  const scenarioTree = buildScenarioTree({ structuralBias, pdlSweep, pdhSweep, sessionMode: session.mode, newsVerdict: newsRisk.verdict, displacement });
  const setupGate = buildSetupGate({ pdlSweep, pdhSweep, newsVerdict: newsRisk.verdict, integrity, sessionMode: session.mode, contradiction, displacement });
  const marketDNA = buildMarketDNA({ pdlSweep, pdhSweep, sessionMode: session.mode, contradiction, setupGate, dailyHigh, dailyLow, avgRange });
  const trustLayer = buildSourceTrustLayer({ statusLabel, newsEnabled: newsPack.enabled, contradiction });
  const whyBias = buildWhyBias({ pdlSweep, pdhSweep, currentPrice, eq, dailyOpen, newsVerdict: newsRisk.verdict, sessionMode: session.mode, structuralBias, scenarioTree });
  const whyNoSetup = buildWhyNoSetup(setupGate);
  const narrativeFlow = buildNarrativeFlow({ pdlSweep, pdhSweep, stateMachine, setupGate });
  const dailyBrief = buildDailyBrief({ structuralBias, setupGate, stateMachine, session, newsVerdict: newsRisk.verdict, scenarioTree });
  const smartFocus = buildSmartFocus({ newsVerdict: newsRisk.verdict, contradiction, pdlSweep, pdhSweep, setupGate, structuralBias, sessionMode: session.mode, scenarioTree });
  const signalBox = buildSignalBox({ structuralBias, setupGate, contradiction, scenarioTree, confidenceSplit, pdlSweep, pdhSweep, pdh: prevDayHigh, pdl: prevDayLow, currentPrice, eq, dailyOpen, sessionMode: session.mode, sessionName: session.current, nextSessionName: session.next, newsVerdict: newsRisk.verdict, integrity, displacement, totalScore, freshness });

  const topTail = topAndTail(chart);
  const replayFrames = buildReplayFrames(replaySeries, pdh, pdl, eq);
  const yesterdayFrame = replayFrames.length ? replayFrames[0] : null;

  const xauSeries = chart.slice(-24).map(c => c.close);
  const compareSummary = Object.entries(compareSeries).map(([k, v]) => ({
    symbol: k,
    latest: round(v.latest),
    changePct: round(v.changePct, 2),
    relation: correlationDirection(xauSeries, v.closes.slice(-24)),
    smtProxy: v.changePct == null ? 'Unavailable' : ((symbol === 'XAU_USD' && k === 'XAG_USD' && Math.sign(v.changePct) !== Math.sign(diffPct(currentPrice, chart[0]?.close || currentPrice))) ? 'Divergence proxy' : 'Aligned / no proxy')
  }));

  const correlation = {
    goldVsDxy: macroSeries.dxy ? { latest: round(macroSeries.dxy.latest, 3), changePct: round(macroSeries.dxy.changePct, 2), relation: correlationDirection(xauSeries, macroSeries.dxy.closes.slice(-24)) } : { latest: null, changePct: null, relation: 'Unavailable' },
    goldVsYields: macroSeries.tnx ? { latest: round(macroSeries.tnx.latest, 3), changePct: round(macroSeries.tnx.changePct, 2), relation: correlationDirection(xauSeries, macroSeries.tnx.closes.slice(-24)) } : { latest: null, changePct: null, relation: 'Unavailable' },
    proxies: compareSummary
  };

  const journalSeed = {
    symbol,
    date: formatDateKey(USER_TIMEZONE, now),
    bias: structuralBias,
    actionability,
    grade,
    confidence,
    note: `${symbol} ${structuralBias} / ${actionability}`
  };

  const dashboard = {
    appName: APP_NAME,
    configured: Boolean(OANDA_ACCOUNT_ID && OANDA_API_TOKEN),
    now: now.toISOString(),
    symbol,
    symbols: SYMBOLS,
    timeframe: tf,
    refresh: { suggestedMs, statusLabel, quoteAgeSec },
    top: {
      price: round(currentPrice), bid: round(bid), ask: round(ask), spread: round(spread, 2), quoteTime,
      combinedBias: structuralBias === 'NEUTRAL' ? 'MIXED / REDUCED CONFIDENCE' : structuralBias,
      actionability,
      grade,
      confidence,
      mode: session.mode,
      gateStatus: setupGate.status
    },
    chart: {
      timeframe: tf,
      candles: chart.map(c => ({ t: c.time, o: round(c.open), h: round(c.high), l: round(c.low), c: round(c.close) })),
      markers: { highest: round(topTail.highest), lowest: round(topTail.lowest), current: round(currentPrice), pdh: round(pdh), pdl: round(pdl), eq: round(eq), dailyOpen: round(dailyOpen) }
    },
    panels: {
      liquiditySweep: { pdlSweep: pdlSweep ? 'Confirmed' : 'Not confirmed', pdhSweep: pdhSweep ? 'Confirmed' : 'Not confirmed', pwlSweep: pwlSweep ? 'Confirmed' : 'Not confirmed', pwhSweep: pwhSweep ? 'Confirmed' : 'Not confirmed' },
      pdStatus: { pdh: round(pdh), pdl: round(pdl), pwh: round(pwh), pwl: round(pwl), dailyOpen: round(dailyOpen), eq: round(eq) },
      premiumDiscount: { state: premiumDiscount, positionVsOpen: currentPrice != null && dailyOpen != null ? (currentPrice > dailyOpen ? 'Above daily open' : currentPrice < dailyOpen ? 'Below daily open' : 'At daily open') : 'Unavailable' },
      drawOnLiquidity,
      sessionBias,
      actionability,
      displacement,
      rangeBasis
    },
    sessions: {
      current: session.current,
      next: session.next,
      countdownMinutes: session.countdownMinutes,
      state: session.state,
      mode: session.mode,
      personality: session.personality,
      windows: session.windows.map(w => ({ key: w.key, label: w.label, mode: w.mode, personality: w.personality }))
    },
    news: {
      enabled: newsPack.enabled,
      verdict: newsRisk.verdict,
      nextEvent: newsRisk.nextEvent,
      countdownMinutes: newsRisk.countdownMinutes,
      redFolder: newsRisk.red.slice(0, 5),
      mediumImpact: newsRisk.medium.slice(0, 6),
      headlines: (newsPack.news || []).slice(0, 5).map(n => ({ title: n.title || n.headline || 'Headline', site: n.site || n.source || 'Source', url: n.url || '', publishedDate: n.publishedDate || n.date || '' })),
      note: newsPack.enabled ? 'Server-side calendar/news source active.' : 'Add FMP_API_KEY on Render to enable full calendar/news scoring.'
    },
    scorecard: {
      timing: timingScore,
      sweepQuality: sweepScore,
      biasAlignment: biasScore,
      sessionFit: sessionScore,
      newsRisk: newsScore,
      dataConfidence: dataScore,
      total: totalScore,
      grade,
      confidence,
      note: 'Score reflects analytical alignment, not guaranteed outcome.'
    },
    correlation,
    replay: { yesterday: yesterdayFrame, frames: replayFrames, note: 'Replay uses recent M15 snapshots and derived bias states.' },
    journalSeed,
    alertsReference: { pdh: round(pdh), pdl: round(pdl), eq: round(eq), spreadWarn: SPREAD_WARN, actionability, premiumDiscount },
    intelligence: {
      contradiction,
      stateMachine,
      confidenceSplit,
      scenarioTree,
      setupGate,
      whyBias,
      whyNoSetup,
      marketDNA,
      trustLayer,
      narrativeFlow,
      dailyBrief,
      smartFocus,
      sessionPersonality: { name: session.current, note: session.personality },
      marketMap: { pdh: round(pdh), pdl: round(pdl), pwh: round(pwh), pwl: round(pwl), eq: round(eq), current: round(currentPrice), dailyOpen: round(dailyOpen) }
    },
    metadata: {
      appName: APP_NAME,
      environment: OANDA_ENV,
      userTimezone: USER_TIMEZONE,
      userLocalDateTime: formatHuman(USER_TIMEZONE, now),
      nyDateTime: formatHuman('America/New_York', now),
      tradingDay: `${formatDateKey('America/New_York', now)} (New York basis)`,
      methodology: 'ICT / IPDA evidence-based autonomous analysis',
      inputMode: 'Server-side credentials only',
      status: statusLabel
    },
    sourceAudit: [
      { name: 'OANDA pricing', status: 'used', type: 'HIGH', purpose: 'Live bid/ask/current price' },
      { name: 'OANDA candles', status: 'used', type: 'HIGH', purpose: 'PDH/PDL/PWH/PWL, chart, replay, structural math' },
      { name: 'FMP calendar/news', status: newsPack.enabled ? 'used-if-available' : 'not configured', type: newsPack.enabled ? 'MEDIUM' : 'N/A', purpose: 'News risk engine' },
      { name: 'Yahoo macro proxy', status: (macroSeries.dxy || macroSeries.tnx) ? 'used-if-available' : 'fallback unavailable', type: 'MEDIUM', purpose: 'DXY / yields correlation panel' }
    ],
    bottomLine: setupGate.status === 'ELIGIBLE'
      ? 'A scenario path is open, but execution still requires your chart-side confirmation. Keep it disciplined.'
      : setupGate.status === 'BLOCKED'
        ? 'The system is intentionally blocking aggressive setup language right now. Treat this as context only.'
        : 'Web Pro is correctly treating this as watchlist / narrative quality. Patience is part of the edge.'
  };

  const snapshots = snapshotStore.get(symbol) || [];
  snapshots.unshift({ at: dashboard.now, price: dashboard.top.price, bias: dashboard.top.combinedBias, actionability: dashboard.top.actionability, grade: dashboard.top.grade, timeframe: tf, status: dashboard.refresh.statusLabel, gateStatus: setupGate.status });
  snapshotStore.set(symbol, snapshots.slice(0, 120));
  dashboard.history = snapshotStore.get(symbol);

  return dashboard;
}

async function loadDashboard(symbol, tf) {
  const key = `${symbol}|${tf}`;
  const cached = dashboardCache.get(key);
  if (cached && Date.now() - cached.at < 4000) return cached.data;

  const compareSymbols = Array.from(new Set(['XAG_USD', 'EUR_USD', 'GBP_USD', 'BTC_USD'].filter(s => s !== symbol)));
  const [price, dailyCandles, weeklyCandles, chartCandles, analysisCandles, replayCandles, compareResults, newsPack, dxy, tnx] = await Promise.all([
    getPricing(symbol),
    getCandles(symbol, 'D', 10),
    getCandles(symbol, 'W', 10),
    getCandles(symbol, tf, tf === 'M1' ? 120 : 140),
    getCandles(symbol, 'M5', 140),
    getCandles(symbol, 'M15', 120),
    Promise.all(compareSymbols.map(async s => {
      try {
        const candles = await getCandles(s, 'M15', 40);
        const closes = (candles.candles || []).map(parseCandle).map(c => c.close).filter(v => v != null);
        return [s, { closes, latest: last(closes), previous: closes.length > 1 ? closes[closes.length - 2] : null, changePct: closes.length > 1 && closes[closes.length - 2] ? ((closes[closes.length - 1] - closes[closes.length - 2]) / closes[closes.length - 2]) * 100 : null }];
      } catch {
        return [s, { closes: [], latest: null, previous: null, changePct: null }];
      }
    })),
    fetchFmpNewsAndCalendar(),
    fetchYahooSeries('DX-Y.NYB'),
    fetchYahooSeries('^TNX')
  ]);

  const compareSeries = Object.fromEntries(compareResults);
  const data = buildDashboard({ symbol, tf, price, dailyCandles, weeklyCandles, chartCandles, analysisCandles, replayCandles, compareSeries, macroSeries: { dxy, tnx }, newsPack });
  dashboardCache.set(key, { at: Date.now(), data });
  return data;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  if (pathname === '/' || pathname === '/index.html') return sendFile(res, path.join(STATIC_DIR, 'index.html'), 'text/html; charset=utf-8');
  if (pathname === '/app.js') return sendFile(res, path.join(STATIC_DIR, 'app.js'), 'application/javascript; charset=utf-8');
  if (pathname === '/styles.css') return sendFile(res, path.join(STATIC_DIR, 'styles.css'), 'text/css; charset=utf-8');
  if (pathname === '/healthz') return json(res, 200, { ok: true, app: APP_NAME, env: OANDA_ENV });
  if (pathname === '/api/config') {
    return json(res, 200, {
      appName: APP_NAME,
      env: OANDA_ENV,
      timezone: USER_TIMEZONE,
      defaultSymbol: DEFAULT_SYMBOL,
      symbols: SYMBOLS,
      configured: Boolean(OANDA_ACCOUNT_ID && OANDA_API_TOKEN),
      fmpConfigured: Boolean(FMP_API_KEY)
    });
  }
  if (pathname === '/api/dashboard') {
    const symbol = (url.searchParams.get('symbol') || DEFAULT_SYMBOL).toUpperCase();
    const tf = (url.searchParams.get('tf') || 'M5').toUpperCase();
    const allowedTf = ['M1', 'M5', 'M15', 'H1'];
    if (!allowedTf.includes(tf)) return json(res, 400, { error: true, message: 'Unsupported timeframe' });
    if (!OANDA_ACCOUNT_ID || !OANDA_API_TOKEN) return json(res, 200, { configured: false, message: 'Set OANDA_ACCOUNT_ID and OANDA_API_TOKEN on Render.' });
    try {
      const dashboard = await loadDashboard(symbol, tf);
      return json(res, 200, dashboard);
    } catch (err) {
      return json(res, err.status || 500, { error: true, message: err.message, status: err.status || 500 });
    }
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found');
});

server.listen(PORT, () => {
  console.log(`${APP_NAME} running on :${PORT}`);
});
