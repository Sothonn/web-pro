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
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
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

function safeNum(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function round(v, d = 2) {
  return typeof v === 'number' && Number.isFinite(v) ? Number(v.toFixed(d)) : null;
}

function fmt(v, d = 2) {
  const n = round(v, d);
  return n == null ? null : n.toFixed(d);
}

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

function last(arr) {
  return arr && arr.length ? arr[arr.length - 1] : null;
}

function avg(arr) {
  const f = arr.filter(v => typeof v === 'number' && Number.isFinite(v));
  return f.length ? f.reduce((a, b) => a + b, 0) / f.length : null;
}

function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }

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
  if (!FMP_API_KEY) {
    return { enabled: false, calendar: [], news: [] };
  }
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
  const day = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short' }).format(date).replace(/[^A-Za-z]/g, '').slice(0,3)
    .replace('Mon', '1').replace('Tue','2').replace('Wed','3').replace('Thu','4').replace('Fri','5').replace('Sat','6').replace('Sun','7'));
  return day === 6 || day === 7;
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
    { key: 'ASIA', label: 'Asia', start: 19 * 60, end: 24 * 60, active: 'ACTIVE', mode: 'LIVE' },
    { key: 'LONDON_OPEN', label: 'London Open', start: 2 * 60, end: 5 * 60, active: 'ACTIVE', mode: 'LIVE' },
    { key: 'NY_AM', label: 'NY AM', start: 8 * 60 + 30, end: 11 * 60, active: 'ACTIVE', mode: 'LIVE' },
    { key: 'LONDON_CLOSE', label: 'London Close', start: 10 * 60, end: 12 * 60, active: 'ACTIVE', mode: 'LIVE' },
    { key: 'NY_PM', label: 'NY PM', start: 13 * 60 + 30, end: 15 * 60, active: 'ACTIVE', mode: 'PREP' }
  ];
  const m = minutesET(now);
  const weekend = inWeekend(now);
  if (weekend) {
    const next = nextWindowCountdown(now, windows);
    return {
      current: 'Weekend / market closed',
      next: next.name,
      countdownMinutes: next.minutes,
      mode: 'WEEKEND',
      state: 'SLEEPING'
    };
  }
  if (m >= 15 * 60 && m < 16 * 60) {
    const next = nextWindowCountdown(now, windows);
    return {
      current: 'Rollover / thin liquidity',
      next: next.name,
      countdownMinutes: next.minutes,
      mode: 'THIN',
      state: 'THIN'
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
      current: 'No active kill zone',
      next: next.name,
      countdownMinutes: next.minutes,
      mode: 'PREP',
      state: 'PREP'
    };
  }
  const untilEnd = current.end >= m ? current.end - m : (24 * 60 - m + current.end);
  return {
    current: current.label,
    next: untilEnd <= 0 ? nextWindowCountdown(now, windows).name : `${current.label} closes in ${untilEnd}m`,
    countdownMinutes: untilEnd,
    mode: current.mode,
    state: current.active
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

function computeDrawOnLiquidity({ currentPrice, pdh, pdl, pwh, pwl, premiumDiscount, pdlSweep, pdhSweep }) {
  if (pdlSweep && !pdhSweep) return `Upside draw: ${fmt(pdh) || 'PDH'} then ${fmt(pwh) || 'PWH'}`;
  if (pdhSweep && !pdlSweep) return `Downside draw: ${fmt(pdl) || 'PDL'} then ${fmt(pwl) || 'PWL'}`;
  if (premiumDiscount === 'Discount') return `Reversion target: ${fmt(pdh) || 'PDH'}`;
  if (premiumDiscount === 'Premium') return `Reversion target: ${fmt(pdl) || 'PDL'}`;
  return 'Neutral / waiting for sweep';
}

function diffPct(a, b) {
  if (!a || !b) return null;
  return ((a - b) / b) * 100;
}

function gradeFromScore(score) {
  if (score >= 86) return 'A';
  if (score >= 72) return 'B';
  if (score >= 58) return 'C';
  if (score >= 42) return 'D';
  return 'F';
}

function confidenceFromIntegrity(score, integrity) {
  if (integrity === 'UNRELIABLE') return 'UNRELIABLE';
  if (score >= 82) return 'MEDIUM-HIGH';
  if (score >= 65) return 'MEDIUM';
  return 'LOW';
}

function sessionFitLabel(sessionMode) {
  if (sessionMode === 'LIVE') return 'Good';
  if (sessionMode === 'PREP') return 'Watchlist';
  if (sessionMode === 'THIN') return 'Poor';
  return 'Blocked';
}

function buildReplayFrames(candles, pdh, pdl, eq) {
  return candles.slice(-32).map((c) => {
    let bias = 'NEUTRAL';
    if (pdl != null && c.low < pdl && c.close > (eq ?? pdl)) bias = 'BULLISH';
    else if (pdh != null && c.high > pdh && c.close < (eq ?? pdh)) bias = 'BEARISH';
    else if (eq != null) bias = c.close > eq ? 'BULLISH LEAN' : 'BEARISH LEAN';
    return {
      time: c.time,
      close: round(c.close),
      high: round(c.high),
      low: round(c.low),
      bias,
      note: `${bias} at ${round(c.close)}`
    };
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
  const result = {
    verdict: 'CLEAR',
    red: [],
    medium: [],
    nextEvent: null,
    countdownMinutes: null
  };
  const today = formatDateKey('America/New_York', now);
  const events = (calendar || []).filter(ev => {
    const country = String(ev.country || ev.countryCode || '').toUpperCase();
    return country.includes('US') || country === 'USD';
  }).map(ev => {
    const dt = ev.date || ev.datetime || ev.time || null;
    const impact = String(ev.impact || ev.importance || ev.effect || '').toLowerCase();
    const title = ev.event || ev.name || ev.title || 'Event';
    let eventDate = null;
    if (dt) {
      const parsed = new Date(dt);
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
  } else if (result.red.length) {
    result.verdict = 'CAUTION';
  }
  return result;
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

  let structuralBias = 'NEUTRAL';
  if (pdlSweep && !pdhSweep && currentPrice != null && eq != null && currentPrice > eq) structuralBias = 'BULLISH';
  else if (pdhSweep && !pdlSweep && currentPrice != null && eq != null && currentPrice < eq) structuralBias = 'BEARISH';
  else if (currentPrice != null && eq != null) structuralBias = currentPrice > eq ? 'BULLISH LEAN' : 'BEARISH LEAN';

  const newsRisk = detectNewsRisk(newsPack.calendar, now);
  const drawOnLiquidity = computeDrawOnLiquidity({ currentPrice, pdh, pdl, pwh, pwl, premiumDiscount, pdlSweep, pdhSweep });
  const sessionBias = session.mode === 'LIVE' ? structuralBias : `${structuralBias} / PREP`;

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
    goldVsDxy: macroSeries.dxy ? {
      latest: round(macroSeries.dxy.latest, 3),
      changePct: round(macroSeries.dxy.changePct, 2),
      relation: correlationDirection(xauSeries, macroSeries.dxy.closes.slice(-24))
    } : { latest: null, changePct: null, relation: 'Unavailable' },
    goldVsYields: macroSeries.tnx ? {
      latest: round(macroSeries.tnx.latest, 3),
      changePct: round(macroSeries.tnx.changePct, 2),
      relation: correlationDirection(xauSeries, macroSeries.tnx.closes.slice(-24))
    } : { latest: null, changePct: null, relation: 'Unavailable' },
    proxies: compareSummary
  };

  const statusLabel = freshness === 'Live' ? 'Live' : freshness === 'Delayed' ? 'Delayed' : 'Sleeping';
  const suggestedMs = suggestedRefreshMs(session.mode, freshness, newsRisk.countdownMinutes);
  const quoteAgeSec = quoteTime ? Math.round((now.getTime() - new Date(quoteTime).getTime()) / 1000) : null;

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
      mode: session.mode
    },
    chart: {
      timeframe: tf,
      candles: chart.map(c => ({ t: c.time, o: round(c.open), h: round(c.high), l: round(c.low), c: round(c.close) })),
      markers: {
        highest: round(topTail.highest),
        lowest: round(topTail.lowest),
        current: round(currentPrice),
        pdh: round(pdh),
        pdl: round(pdl)
      }
    },
    panels: {
      liquiditySweep: {
        pdlSweep: pdlSweep ? 'Confirmed' : 'Not confirmed',
        pdhSweep: pdhSweep ? 'Confirmed' : 'Not confirmed',
        pwlSweep: pwlSweep ? 'Confirmed' : 'Not confirmed',
        pwhSweep: pwhSweep ? 'Confirmed' : 'Not confirmed'
      },
      pdStatus: {
        pdh: round(pdh),
        pdl: round(pdl),
        pwh: round(pwh),
        pwl: round(pwl),
        dailyOpen: round(dailyOpen),
        eq: round(eq)
      },
      premiumDiscount: {
        state: premiumDiscount,
        positionVsOpen: currentPrice != null && dailyOpen != null ? (currentPrice > dailyOpen ? 'Above daily open' : currentPrice < dailyOpen ? 'Below daily open' : 'At daily open') : 'Unavailable'
      },
      drawOnLiquidity: drawOnLiquidity,
      sessionBias: sessionBias,
      actionability: actionability,
      displacement: displacement
    },
    sessions: {
      current: session.current,
      next: session.next,
      countdownMinutes: session.countdownMinutes,
      state: session.state,
      mode: session.mode,
      windows: ['Asia', 'London Open', 'NY AM', 'London Close', 'NY PM']
    },
    news: {
      enabled: newsPack.enabled,
      verdict: newsRisk.verdict,
      nextEvent: newsRisk.nextEvent,
      countdownMinutes: newsRisk.countdownMinutes,
      redFolder: newsRisk.red.slice(0, 5),
      mediumImpact: newsRisk.medium.slice(0, 6),
      headlines: (newsPack.news || []).slice(0, 5).map(n => ({
        title: n.title || n.headline || 'Headline',
        site: n.site || n.source || 'Source',
        url: n.url || '',
        publishedDate: n.publishedDate || n.date || ''
      })),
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
      note: 'Score reflects alignment, not guaranteed outcome.'
    },
    correlation,
    replay: {
      yesterday: yesterdayFrame,
      frames: replayFrames,
      note: 'Replay uses recent M15 snapshots and derived bias states.'
    },
    journalSeed,
    alertsReference: {
      pdh: round(pdh),
      pdl: round(pdl),
      eq: round(eq),
      spreadWarn: SPREAD_WARN,
      actionability,
      premiumDiscount
    },
    metadata: {
      appName: APP_NAME,
      environment: OANDA_ENV,
      userTimezone: USER_TIMEZONE,
      userLocalDateTime: formatHuman(USER_TIMEZONE, now),
      nyDateTime: formatHuman('America/New_York', now),
      tradingDay: `${formatDateKey('America/New_York', now)} (New York basis)`,
      methodology: 'ICT / IPDA evidence-based auto analysis',
      inputMode: 'Server-side credentials only',
      status: statusLabel
    },
    sourceAudit: [
      { name: 'OANDA pricing', status: 'used', type: 'HIGH', purpose: 'Live bid/ask/current price' },
      { name: 'OANDA candles', status: 'used', type: 'HIGH', purpose: 'PDH/PDL/PWH/PWL, chart, replay' },
      { name: 'FMP calendar/news', status: newsPack.enabled ? 'used-if-available' : 'not configured', type: newsPack.enabled ? 'MEDIUM' : 'N/A', purpose: 'News risk engine' },
      { name: 'Yahoo macro proxy', status: (macroSeries.dxy || macroSeries.tnx) ? 'used-if-available' : 'fallback unavailable', type: 'MEDIUM', purpose: 'DXY / yields correlation panel' }
    ],
    bottomLine: actionability === 'ACTIONABLE'
      ? 'Liquidity and timing align enough for an actionable watch. Verify on your execution chart before doing anything.'
      : actionability === 'BLOCKED'
        ? 'Execution is blocked by thin/weekend conditions. Treat this as context only.'
        : 'The site is correctly treating this as conditional. Wait for stronger sweep/acceptance alignment or the next active session.'
  };

  const snapshots = snapshotStore.get(symbol) || [];
  snapshots.unshift({
    at: dashboard.now,
    price: dashboard.top.price,
    bias: dashboard.top.combinedBias,
    actionability: dashboard.top.actionability,
    grade: dashboard.top.grade,
    timeframe: tf,
    status: dashboard.refresh.statusLabel
  });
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
    if (!OANDA_ACCOUNT_ID || !OANDA_API_TOKEN) {
      return json(res, 200, {
        configured: false,
        message: 'Set OANDA_ACCOUNT_ID and OANDA_API_TOKEN on Render.'
      });
    }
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
