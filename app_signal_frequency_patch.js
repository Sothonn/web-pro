const signalEls = {
  signalFrequencyTopLine: document.getElementById('signalFrequencyTopLine'),
  contextStatus: document.getElementById('contextStatus'),
  contextNote: document.getElementById('contextNote'),
  setupStatus: document.getElementById('setupStatus'),
  setupReadiness: document.getElementById('setupReadiness'),
  setupNote: document.getElementById('setupNote'),
  executeStatus: document.getElementById('executeStatus'),
  executeScore: document.getElementById('executeScore'),
  executeInstruction: document.getElementById('executeInstruction'),
  executeNote: document.getElementById('executeNote')
};

function renderSignalFrequency() {
  const s = state.data.signalFrequency;
  if (!s) return;

  if (signalEls.signalFrequencyTopLine) signalEls.signalFrequencyTopLine.textContent = s.topLine;

  if (signalEls.contextStatus) signalEls.contextStatus.textContent = s.context.status;
  if (signalEls.contextNote) signalEls.contextNote.textContent = s.summary.context;

  if (signalEls.setupStatus) signalEls.setupStatus.textContent = s.setup.status;
  if (signalEls.setupReadiness) signalEls.setupReadiness.textContent = `${s.setup.readiness}/100`;
  if (signalEls.setupNote) signalEls.setupNote.textContent = s.summary.setup;

  if (signalEls.executeStatus) signalEls.executeStatus.textContent = s.execute.status;
  if (signalEls.executeScore) signalEls.executeScore.textContent = `${s.execute.score}/100`;
  if (signalEls.executeInstruction) signalEls.executeInstruction.textContent = s.traderInstruction;
  if (signalEls.executeNote) signalEls.executeNote.textContent = s.summary.execute;
}

// Call this inside your main render flow after state.data is loaded:
// renderSignalFrequency();
