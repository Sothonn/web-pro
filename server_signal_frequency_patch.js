function clamp(v, min, max) {
  return Math.max(min, Math.min(max, Number(v || 0)));
}

function contextFromBias({ structuralBias, currentPrice, eq, dailyOpen, contradiction, newsVerdict }) {
  const aboveEq = Number.isFinite(currentPrice) && Number.isFinite(eq) ? currentPrice > eq : false;
  const belowEq = Number.isFinite(currentPrice) && Number.isFinite(eq) ? currentPrice < eq : false;
  const aboveOpen = Number.isFinite(currentPrice) && Number.isFinite(dailyOpen) ? currentPrice > dailyOpen : false;
  const belowOpen = Number.isFinite(currentPrice) && Number.isFinite(dailyOpen) ? currentPrice < dailyOpen : false;

  let status = 'NEUTRAL CONTEXT';
  let direction = 'NEUTRAL';
  let note = 'Context is not directional enough yet.';

  if (structuralBias && structuralBias.includes('BULL')) {
    status = 'LONG CONTEXT';
    direction = 'LONG';
    note = aboveEq || aboveOpen
      ? 'Bullish lean exists and price is holding above one or more reference thresholds.'
      : 'Bullish lean exists, but price still needs stronger acceptance.';
  } else if (structuralBias && structuralBias.includes('BEAR')) {
    status = 'SHORT CONTEXT';
    direction = 'SHORT';
    note = belowEq || belowOpen
      ? 'Bearish lean exists and price is holding below one or more reference thresholds.'
      : 'Bearish lean exists, but price still needs stronger rejection.';
  } else if ((aboveEq && belowOpen) || (belowEq && aboveOpen)) {
    status = 'RANGE CONTEXT';
    direction = 'MIXED';
    note = 'Price is split across key references, so context remains rotational.';
  }

  if (contradiction && contradiction.status === 'CONFLICTED') {
    note += ' Contradictions remain unresolved.';
  }
  if (newsVerdict === 'HIGH RISK') {
    note += ' Macro/news risk is elevated.';
  }

  return { status, direction, note };
}

function setupFromStructure({ context, pdlSweep, pdhSweep, currentPrice, eq, dailyOpen, displacement, contradiction, sessionMode }) {
  const aboveEq = Number.isFinite(currentPrice) && Number.isFinite(eq) ? currentPrice > eq : false;
  const belowEq = Number.isFinite(currentPrice) && Number.isFinite(eq) ? currentPrice < eq : false;
  const aboveOpen = Number.isFinite(currentPrice) && Number.isFinite(dailyOpen) ? currentPrice > dailyOpen : false;
  const belowOpen = Number.isFinite(currentPrice) && Number.isFinite(dailyOpen) ? currentPrice < dailyOpen : false;
  const hasSweep = !!(pdlSweep || pdhSweep);
  const strongDisp = displacement === 'Strong' || displacement === 'Moderate';

  let status = 'NO CLEAN SETUP';
  let readiness = 10;
  let note = 'No clean setup structure is present.';

  if (context.direction === 'LONG' && !hasSweep) {
    status = 'WAIT FOR SWEEP';
    readiness = 35;
    note = 'Long context exists, but a prior-day sell-side sweep is still missing.';
  }
  if (context.direction === 'SHORT' && !hasSweep) {
    status = 'WAIT FOR SWEEP';
    readiness = 35;
    note = 'Short context exists, but a prior-day buy-side sweep is still missing.';
  }

  if (context.direction === 'LONG' && pdlSweep && !(aboveEq || aboveOpen)) {
    status = 'WAIT FOR RECLAIM';
    readiness = 48;
    note = 'Sell-side sweep exists, but price still needs bullish reclaim above EQ or daily open.';
  }
  if (context.direction === 'SHORT' && pdhSweep && !(belowEq || belowOpen)) {
    status = 'WAIT FOR REJECTION';
    readiness = 48;
    note = 'Buy-side sweep exists, but price still needs bearish rejection below EQ or daily open.';
  }

  if (context.direction === 'LONG' && (aboveEq || aboveOpen) && !hasSweep) {
    status = 'SETUP BUILDING';
    readiness = 42;
    note = 'Long context is building, but sweep confirmation is still missing.';
  }
  if (context.direction === 'SHORT' && (belowEq || belowOpen) && !hasSweep) {
    status = 'SETUP BUILDING';
    readiness = 42;
    note = 'Short context is building, but sweep confirmation is still missing.';
  }

  if (context.direction === 'LONG' && pdlSweep && (aboveEq || aboveOpen) && strongDisp) {
    status = 'SETUP READY';
    readiness = 72;
    note = 'Long setup structure is in place and ready to be evaluated for execution.';
  }
  if (context.direction === 'SHORT' && pdhSweep && (belowEq || belowOpen) && strongDisp) {
    status = 'SETUP READY';
    readiness = 72;
    note = 'Short setup structure is in place and ready to be evaluated for execution.';
  }

  if (contradiction && contradiction.status === 'CONFLICTED') readiness = Math.min(readiness, 55);
  if (sessionMode === 'PREP') readiness = Math.min(readiness, 65);

  return { status, readiness: clamp(readiness, 0, 100), note };
}

function executeFromGate({ setup, sessionMode, newsVerdict, contradiction, integrity }) {
  let status = 'NO EXECUTE';
  let instruction = 'Stand down';
  let score = 0;
  let note = 'No valid execution trigger currently.';

  if (newsVerdict === 'HIGH RISK' || sessionMode === 'THIN' || sessionMode === 'WEEKEND') {
    return { status: 'BLOCKED', instruction: 'Stand down', score: 0, note: 'Execution is blocked by timing or macro conditions.' };
  }

  if (setup.status === 'SETUP READY' && sessionMode === 'LIVE' && contradiction.status !== 'CONFLICTED' && integrity !== 'UNRELIABLE') {
    status = 'VALID EXECUTE';
    instruction = 'Eligible now';
    score = 85;
    note = 'Execution conditions are aligned enough to monitor on your trade chart.';
  } else if (setup.status === 'SETUP READY' || setup.status === 'WAIT FOR RECLAIM' || setup.status === 'WAIT FOR REJECTION') {
    status = 'CONDITIONAL EXECUTE';
    instruction = 'Prepare';
    score = 58;
    note = 'Setup exists, but one or more final triggers are still required.';
  }

  return { status, instruction, score, note };
}

function buildSignalFrequencyUpgrade(ctx) {
  const context = contextFromBias(ctx);
  const setup = setupFromStructure({
    context,
    pdlSweep: ctx.pdlSweep,
    pdhSweep: ctx.pdhSweep,
    currentPrice: ctx.currentPrice,
    eq: ctx.eq,
    dailyOpen: ctx.dailyOpen,
    displacement: ctx.displacement,
    contradiction: ctx.contradiction,
    sessionMode: ctx.sessionMode
  });
  const execute = executeFromGate({
    setup,
    sessionMode: ctx.sessionMode,
    newsVerdict: ctx.newsVerdict,
    contradiction: ctx.contradiction,
    integrity: ctx.integrity
  });

  const topLine = `${context.status} · ${setup.status} · ${execute.status}`;

  return {
    context,
    setup,
    execute,
    topLine,
    traderInstruction: execute.instruction,
    summary: {
      context: context.note,
      setup: setup.note,
      execute: execute.note
    }
  };
}
