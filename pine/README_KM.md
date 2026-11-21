# ICT Silver Bullet Indicator v2 — មគ្គុទ្ទេសក៍ជាភាសាខ្មែរ

ឯកសារនេះពន្យល់ថា Indicator ត្រូវបានកែអ្វីខ្លះ ហេតុអ្វីបានជាកែ និងរបៀបប្រើវាជាមួយ NQ1!, EURUSD និង XAUUSD។
តួលេខទាំងអស់មកពីការ Backtest លើ Data 1 នាទី រយៈពេលជិត 3 ឆ្នាំ (ខែមករា 2024 ដល់ខែវិច្ឆិកា 2026)។
ព័ត៌មានលម្អិតជាភាសាអង់គ្លេសមាននៅ `BACKTEST_RESULTS.md` (លទ្ធផល) និង `SILVER_BULLET_RULES.md` (ច្បាប់)។

## ១. បញ្ហារបស់ version ចាស់ (v1)

ខ្ញុំបានសរសេរ Engine របស់ Indicator ឡើងវិញជា Python មួយបន្ទាត់ម្តងៗ ហើយ Backtest លើ Data ជិត 3 ឆ្នាំ។

| | ចំនួន Trade | Win rate | Profit factor |
|---|---|---|---|
| NQ (v1) | 1,746 | 25.1% | 1.07 |
| XAUUSD (v1) | 1,530 | 18.2% | 0.96 (ខាត) |
| EURUSD (v1) | 1,614 | 15.6% | 0.94 (ខាត) |

ហេតុផលដែលលទ្ធផលខ្សោយ៖

1. **SL ជិតពេក** — SL ដាក់នៅក្រោម candle ទី 1 នៃ FVG លើ chart 1 នាទី ងាយប៉ះដោយ noise ណាស់។ Trade ភាគច្រើនដាច់ SL ក្នុងរយៈពេល 9–12 នាទី (75–84% នៃ Trade ទាំងអស់)។
2. **DOL ភាគច្រើនជា FVG 15 នាទី** (40–53% នៃ Trade) មិនមែន PDH/PDL ឬ Session High/Low ដូចក្នុង PDF ទេ។
3. **Bias ប្តូរតាម noise** — រាល់ពេល swing 1 នាទីត្រូវ raid ហើយមាន CISD 1 នាទី Bias ក៏ប្តូរ។ ក្នុងមួយយប់ (22–23 កុម្ភៈ 2026) Bias ប្តូរប្រហែល 40 ដង។
4. **Trade គ្រប់ Window** (ប្រហែល 2.3 Trade/ថ្ងៃ) ទោះ Window ខ្លះគ្មាន edge សម្រាប់ pair នោះក៏ដោយ។
5. **ខុសពីឧទាហរណ៍ក្នុង PDF** — ថ្ងៃ 4 ធ្នូ (PDF: Short) Indicator ចូល Long។ ថ្ងៃ 23 កុម្ភៈ (PDF: Short) Indicator ចូល Long ហើយដាច់ SL។

## ២. ផ្ទៀងផ្ទាត់ជាមួយ PDF

| ក្នុង PDF | v1 | v2 |
|---|---|---|
| Window 03–04 / 10–11 / 14–15 ម៉ោង New York | ✔ | ✔ |
| DOL = PDH/PDL, Session H/L, Weekly H/L, HTF inefficiency, Old daily H/L, NWOG, Overnight low | ✔ | ✔ |
| DOL មិនមែនជា FVG 15 នាទីនៅតាមផ្លូវទេ (ឧទាហរណ៍ #3 ទៅ Overnight Low) | ✘ FVG 15m ក្លាយជា DOL | ✔ បិទ |
| Raid នៃ liquidity សំខាន់ → Shift (CISD/MSS) → DOL ទិសផ្ទុយ | ⚠ swing 1m ក៏រាប់ | ✔ តែ liquidity សំខាន់ |
| Displacement FVG ក្នុង Window តម្រង់ទៅ DOL, ចូលពេលតម្លៃត្រឡប់ចូល FVG | ✔ | ✔ |
| Minimum framework 10 points / 15 pips (វាស់ពី FVG ទៅ DOL មិនមែនពី Entry ទៅ TP) | ✔ | ✔ |
| SL និងការគ្រប់គ្រង Trade | PDF មិនបានកំណត់ | ជ្រើសដោយ Backtest (មើល ៣) |

## ៣. អ្វីដែលបានកែក្នុង v2

| ចំណុច | v1 | v2 |
|---|---|---|
| Preset | គ្មាន | **Auto** ជ្រើស Setting ដែលបាន Test តាម Symbol ដោយស្វ័យប្រវត្តិ |
| Raid ដែលកំណត់ Bias | គ្រប់ level រួមទាំង swing 1m | តែ **liquidity សំខាន់** (PDH/PDL, Old daily, Weekly, Session រួមទាំង ON, NWOG) |
| Narrative DOL | Level ជិតបំផុត (រួមទាំង FVG 15m) | Level ជិតបំផុត ឬ **Key level មុន** (Daily/Weekly/NWOG/ON) តាម Preset |
| SL | ក្រៅ candle ទី 1 នៃ FVG | **ក្រៅ Protected extreme** = High/Low នៃ Raid ដែលបង្កើត Bias (ចំណុចដែលបញ្ជាក់ថា narrative ខុស) |
| TP | Narrative DOL (ឆ្ងាយ) | **1R ប៉ុន្តែមិនលើស DOL** |
| Spread / slippage | មិនគិត | គិតក្នុងការ Simulate និង Stats |

## ៤. Pair ណាល្អបំផុតសម្រាប់ Silver Bullet

លទ្ធផលខាងក្រោមរាប់បញ្ចូលទាំងថ្លៃ Spread/Slippage រួចហើយ។ Setting ត្រូវបានជ្រើសដោយប្រើ Data ឆ្នាំ 2024–2025 ប៉ុណ្ណោះ។ ឆ្នាំ 2026 ទុកសម្រាប់ផ្ទៀងផ្ទាត់ ហើយមិនបានមើលពេលជ្រើសទេ។

| លំដាប់ | Preset | Window | Win rate | PF | 2024 / 2025 / 2026 (PF) |
|---|---|---|---|---|---|
| **១** | **NQ · PM** | 14:00–15:00 | **54.5%** | **1.29** | 1.40 / 1.09 / 1.42 |
| ២ | **EURUSD · London + PM** (spread 0.2 pip) | 03–04 និង 14–15 | **54.2%** | 1.27 | 1.34 / 1.25 / 1.22 |
| ៣ | XAUUSD · London (spread $0.20) | 03:00–04:00 | 54.5% | 1.14 | 1.27 / 1.11 / 1.05 |
| ជម្រើស | NQ · AM (far target) | 10:00–11:00 | 35.4% | 1.30 | 1.54 / 1.15 / 1.19 |

- **NQ1!** — ល្អបំផុត និងរឹងមាំបំផុត ព្រោះជាទីផ្សារដែល PDF ប្រើ។ SL ធំ ធ្វើឲ្យ slippage 0.5–1 point ស្ទើរតែគ្មានឥទ្ធិពល។ Window **PM** ល្អបំផុត។ Window London គ្មាន edge លើ NQ។
- **EURUSD** — ល្អនៅ London និង PM ប៉ុន្តែ **ត្រូវការ Spread ទាប** (≤ 0.2–0.3 pip, គណនី ECN)។ Spread 0.5 pip លទ្ធផលស្ទើរស្មើសូន្យ (PF 1.06)។ Spread 1 pip ខាត។ Window AM គ្មាន edge។
- **XAUUSD** — ខ្សោយបំផុត (PF 1.14 ហើយធ្លាក់រៀងរាល់ឆ្នាំ)។ មិនណែនាំសម្រាប់ Model នេះទេ។
- **NQ Window AM** — Win rate ខ្ពស់មិនដំណើរការទេ។ ដំណើរការតែជាមួយ TP ឆ្ងាយ (Win rate ~35% ប៉ុន្តែឈ្នះម្តងធំ)។ ឧទាហរណ៍ AM ក្នុង PDF (#1, #3) ពឹងលើការអាន DOL ដោយខ្លួនឯង ដែល PDF ហៅថា "skill set"។ សម្រាប់ AM ណែនាំឲ្យប្រើ **Bias engine → Manual DOL** ហើយវាយតម្លៃ DOL ដែលអ្នកមើលឃើញ (ឧ. Old Daily High)។

## ៥. របៀបប្រើ

1. TradingView → Pine Editor → បិទភ្ជាប់ `ict_silver_bullet_indicator.pine` → Save → Add to chart។
2. **ដក Indicator ចាស់ចេញពី Chart មុន** (Input បានប្តូរ) ហើយ **បង្កើត Alert ឡើងវិញ**។
3. ប្រើ **Chart 1 នាទី**។ Preset ត្រូវបាន Test លើ 1 នាទីតែប៉ុណ្ណោះ។ បើ Chart មិនមែន 1 នាទី Dashboard នឹងបង្ហាញ ⚠។
4. **Preset = Auto** (default): NQ1! → NQ · PM · EURUSD → EURUSD · London + PM · XAUUSD → XAUUSD · London។ ពិនិត្យជួរ **Preset** លើ Dashboard។
5. **Spread / slippage**: -1 = តម្លៃ default របស់ Preset។ បើ Broker របស់អ្នកមាន Spread ខុសពីនេះ សូមវាយតម្លៃពិត (ឧ. EURUSD 0.8 pip = 0.00008)។ Stats នៅលើ Dashboard នឹងប្រែតាម។
6. ចង់ប្រើ Window AM របស់ NQ ផងដែរ: បន្ថែម Indicator ម្តងទៀតលើ Chart ដដែល ហើយជ្រើស Preset **NQ / indices · AM (far target)**។
7. **Custom**: ប្រើ Setting ក្នុង Group 1–6 តាមដែលអ្នកវាយ។ ចំណាំ: Setting default របស់ Custom (គ្រប់ Window) **ខាតលើ NQ និងមាស** (PF 0.88 / 0.93)។ ចំណេញតែលើ EURUSD (PF 1.25)។

## ៦. ការកំណត់របស់ Preset នីមួយៗ

| Setting | NQ · PM | NQ · AM | EURUSD | XAUUSD |
|---|---|---|---|---|
| Window | PM | AM | London + PM | London |
| Raid swing កំណត់ Bias | ទេ | បាទ (swing ចាស់ ≥ 60 នាទី) | ទេ | ទេ |
| Hold bias until DOL | បាទ | ទេ | បាទ | បាទ |
| Narrative DOL | Key level មុន | ជិតបំផុត | ជិតបំផុត | Key level មុន |
| Shift | CISD ឬ MSS | CISD ឬ MSS + displacement | CISD តែប៉ុណ្ណោះ | CISD ឬ MSS |
| SL | Protected extreme | Protected extreme | Protected extreme | Protected extreme |
| TP | 1R មិនលើស DOL | Narrative DOL | 1R មិនលើស DOL | 1R មិនលើស DOL |
| Framework | 10 points | 10 points | 15 pips | 10 points (= $10) |
| Spread default | 0.5 | 0.5 | 0.2 pip | $0.20 |

## ៧. ចំណាំសំខាន់

- **Win rate ~54% ជាមួយ PF 1.14–1.30** គឺជា edge ពិតប៉ុន្តែតូច។ នឹងមានសប្តាហ៍ខាត។ សូមកំណត់ទំហំ Position តាមចម្ងាយ SL (SL ពី Protected extreme អាចធំ ឧ. NQ PM ជាមធ្យមប្រហែល 78 points)។
- Win rate ខ្ពស់តែម្យ៉ាងមិនគ្រប់គ្រាន់ទេ។ ឧទាហរណ៍ TP 0.5R ឲ្យ Win rate 60–73% ប៉ុន្តែ PF ធ្លាក់។ ហេតុនេះ Default ជា 1R។ អាចប្តូរទៅ 0.75R បាន (Custom → R multiple) បើចង់បាន Win rate ខ្ពស់ជាងបន្តិច។
- Stats លើ Dashboard រាប់តែ Bar ដែល TradingView ផ្ទុក (ពីរបីសប្តាហ៍នៃ Data 1 នាទី) ដូច្នេះ Trade តិចជាងក្នុង Backtest ច្រើន។ ជាមួយ 20 Trade, Win rate 55% អាចបង្ហាញពី ~35% ដល់ ~75%។
- Backtest ប្រើ Data របស់ HistData (Bid)។ NQ ប្រើ Nasdaq-100 cash index ដែលដើរដូច NQ1! រាល់ Bar ខុសតែកម្រិតតម្លៃ (basis)។ លទ្ធផលពិតរបស់អ្នកអាចខុសបន្តិច អាស្រ័យលើ Broker និង Spread។
- ខ្ញុំមិនអាច Compile Script ក្នុង TradingView ពីទីនេះបានទេ។ សូម Paste ហើយ Compile។ បើមាន Error សូមផ្ញើសារ Error មកខ្ញុំ។
- លទ្ធផលពីអតីតកាល មិនធានាលទ្ធផលអនាគតទេ។
