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

const STATIC_DIR = path.join(__dirname, 'public');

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

function sendFile(res, filePath) {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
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
    res.writeHead(200, { 'Content-Type': contentType });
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

    let filePath = pathname === '/' ? path.join(STATIC_DIR, 'index.html') : path.join(STATIC_DIR, pathname);
    if (!filePath.startsWith(STATIC_DIR)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }
    sendFile(res, filePath);
  } catch (e) {
    json(res, 500, { error: true, message: e.message || 'Server error' });
  }
});

server.listen(PORT, () => {
  console.log(`${APP_NAME} running on http://localhost:${PORT}`);
});
