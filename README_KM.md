# Signal Frequency Upgrade Package

គោលបំណង: ប្ដូរ Web Pro ពី logic បែប `NO SIGNAL` ញឹកៗ ទៅជា **Context / Setup / Execute** 3 ជាន់ ដើម្បីអោយ website ចេញ signal មានប្រយោជន៍រាល់ថ្ងៃជាងមុន។

## អ្វីដែលនៅក្នុង package
- `server_signal_frequency_patch.js`
- `app_signal_frequency_patch.js`
- `signal_frequency_card_fragment.html`
- `signal_frequency_styles.css`
- `SIGNAL_LOGIC_MAP.md`

## របៀបប្រើ

### 1) ខាង Server
បើក `server.js` របស់ repo បច្ចុប្បន្ន។
បន្ថែម function ពី file `server_signal_frequency_patch.js` ចូលទៅក្នុង server logic។

អ្នកត្រូវ call function:
```js
const signalFrequency = buildSignalFrequencyUpgrade({
  structuralBias,
  setupGate,
  contradiction,
  scenarioTree,
  pdlSweep,
  pdhSweep,
  currentPrice,
  eq,
  dailyOpen,
  sessionMode: session.mode,
  sessionName: session.current,
  nextSessionName: session.next,
  newsVerdict: newsRisk.verdict,
  integrity,
  displacement,
  totalScore,
  freshness
});
```

រួចបញ្ចូលទៅក្នុង response object:
```js
signalFrequency,
```

### 2) ខាង Frontend
បើក `app.js` ហើយដាក់ function ពី `app_signal_frequency_patch.js`។
រួច call នៅក្នុង main render flow:
```js
renderSignalFrequency();
```

### 3) ខាង HTML
យក markup ពី `signal_frequency_card_fragment.html` ទៅដាក់ជំនួសឬនៅលើ Signal Box ចាស់។

### 4) ខាង CSS
append style ពី `signal_frequency_styles.css` ទៅក្នុង `styles.css`.

## លទ្ធផលដែលអ្នកគួរឃើញ
ជំនួស `NO SIGNAL` មួយមាត់:
- Context Signal: `LONG CONTEXT`
- Setup Signal: `WAIT FOR SWEEP`
- Execute Signal: `NO EXECUTE`

ឬ
- Context Signal: `SHORT CONTEXT`
- Setup Signal: `SETUP BUILDING`
- Execute Signal: `CONDITIONAL EXECUTE`

## កំណត់ចំណាំសំខាន់
Package នេះគឺជា **focused integration patch** សម្រាប់ upgrade signal logic។
វាមិនសរសេរ repo ទាំងមូលជំនួសអោយទេ តែវាជា block ដែលអ្នកអាច merge ចូល current Web Pro codebase បានតែម្តង។
