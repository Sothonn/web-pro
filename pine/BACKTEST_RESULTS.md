# ICT Silver Bullet — backtest of v1 and the v2 presets

The indicator was ported line by line to Python (`backtest/`) and run on ~3 years of 1-minute data before
anything in the Pine script was changed. This file is the evidence behind the v2 presets. The Khmer
summary for traders is `pine/README_KM.md`.

## 1. Data and method

| Item | Value |
|---|---|
| Data | HistData.com 1-minute Bid bars, **2 Jan 2024 – 13 Nov 2026** (~2.9 years, ~1 million bars per market) |
| Markets | **NQ** = Nasdaq-100 cash index `NSXUSD` (moves bar for bar with NQ1!, price differs by the futures basis) · **EURUSD** · **XAUUSD** |
| Chart | 1 minute (as the PDF executes) · New York time, DST-aware · trading day from 18:00 (NQ) / 17:00 (FX, gold) |
| Selection | Settings were chosen on **2024–2025 only** (in-sample). **2026 was not looked at while choosing** (out-of-sample). Rule: highest win rate among settings with profit factor ≥ 1.25 in-sample, at least 80 trades per window. |
| Costs | Presets: NQ 0.5 point slippage, EURUSD 0.2 pip spread, XAUUSD $0.20 spread. Chart = Bid: longs fill on the Ask; shorts are stopped / take profit on the Ask. v1 rows: no cost (as the v1 dashboard). |
| Trade rules | As the indicator: limit at the FVG near edge, 1 filled trade per window, max 3 per day, flat at 16:00 New York, stop and target in the same bar → stop. |

The port was checked against the PDF chart examples (section 4) and against the time of day of known
volatility (09:30, 10:00, 08:30 news, 03:00 London open all show up at the right minute).

## 2. Why v1 lost (what the dashboard showed)

| Cause | Evidence (v1 defaults, all windows) |
|---|---|
| **Stop too tight for 1-minute noise** — beyond FVG candle 1 | Median planned R:R 4.2 (NQ) · 7.9 (gold) · 8.6 (EURUSD); median time in trade 9–12 min; 75–84 % of trades hit the stop |
| **15m FVGs used as the draw** (`HTF FVGs can be the narrative DOL` on) | A 15m FVG was the DOL of 53 % (NQ), 44 % (gold), 40 % (EURUSD) of trades — the PDF's draws are daily / session / weekly levels |
| **Bias from 1-minute swing raids** | One night (22–23 Feb 2026) produced about 40 bias events (shifts and invalidations); every 10-bar swing raid + 1-minute CISD was treated like a stop raid of PDH / PDL |
| **Hold until a far DOL blocked real reversals** | PDF example #2 (4 Dec 2025): bias held bullish toward ON H, so the PM short after the buy-side raids could not happen |
| **Every window traded** | ~2.3 trades a day; London on NQ and AM on EURUSD / gold showed no edge that held out-of-sample in any setting tested |

Result: win rate 15–25 %, profit factor 0.94–1.07, drawdowns of 60–171 R.

## 3. Results

v1 and v2-Custom rows: no costs. Preset rows: costs included.

| Market | Settings | Trades | Win rate | PF | Net | Max DD | Trades / month | 2024–25 in-sample WR / PF | 2026 out-of-sample WR / PF |
|---|---|---|---|---|---|---|---|---|---|
| NQ | v1 defaults (all windows) | 1746 | 25.1% | 1.07 | +97.7R | 60.5R | 50.8 | 24.7% / 1.04 | 26.3% / 1.16 |
| NQ | v2 core, all windows (Custom defaults) | 1034 | 50.2% | 0.88 | −54.7R | 64.6R | 30.1 | 49.9% / 0.87 | 50.8% / 0.91 |
| NQ | **Preset NQ · PM** | 365 | **54.5%** | **1.29** | +28.4R | 8.3R | 10.6 | 55.5% / 1.25 | 52.3% / 1.42 |
| NQ | Preset NQ · AM (far target) | 672 | 35.4% | 1.30 | +126.6R | 21.5R | 19.5 | 37.1% / 1.35 | 31.7% / 1.19 |
| EURUSD | v1 defaults (all windows) | 1614 | 15.6% | 0.94 | −85.2R | 171.1R | 46.9 | 15.7% / 0.91 | 15.4% / 1.00 |
| EURUSD | v2 core, all windows (Custom defaults) | 1054 | 54.4% | 1.25 | +91.9R | 12.2R | 30.6 | 55.1% / 1.26 | 52.4% / 1.21 |
| EURUSD | **Preset EURUSD · London + PM** (0.2 pip) | 697 | **54.2%** | **1.27** | +59.9R | 8.2R | 20.3 | 55.2% / 1.30 | 51.7% / 1.22 |
| EURUSD | same preset, 0.5 pip spread | 680 | 50.3% | 1.06 | +14.4R | 13.5R | 19.8 | 51.1% / 1.07 | 48.2% / 1.04 |
| XAUUSD | v1 defaults (all windows) | 1530 | 18.2% | 0.96 | −52.2R | 155.1R | 44.5 | 17.2% / 0.93 | 20.3% / 1.02 |
| XAUUSD | v2 core, all windows (Custom defaults) | 941 | 49.7% | 0.93 | −25.8R | 54.3R | 27.4 | 49.7% / 0.96 | 49.8% / 0.89 |
| XAUUSD | **Preset XAUUSD · London** | 321 | **54.5%** | 1.14 | +19.1R | 10.2R | 9.3 | 54.7% / 1.19 | 54.1% / 1.05 |

By year and by window (n: win rate / PF):

| Market | Settings | 2024 | 2025 | 2026 | London | AM | PM |
|---|---|---|---|---|---|---|---|
| NQ | v1 defaults | 25.6% / 1.11 | 23.7% / 0.97 | 26.3% / 1.16 | 613: 21% / 1.02 | 599: 27% / 1.05 | 534: 28% / 1.17 |
| NQ | Preset NQ · PM | 59.7% / 1.40 | 51.2% / 1.09 | 52.3% / 1.42 | – | – | 365: 55% / 1.29 |
| NQ | Preset NQ · AM | 35.7% / 1.54 | 38.4% / 1.15 | 31.7% / 1.19 | – | 672: 35% / 1.30 | – |
| EURUSD | v1 defaults | 13.9% / 0.89 | 17.5% / 0.93 | 15.4% / 1.00 | 533: 12% / 0.90 | 558: 14% / 0.90 | 523: 21% / 1.02 |
| EURUSD | Preset EURUSD | 55.5% / 1.34 | 55.0% / 1.25 | 51.7% / 1.22 | 307: 56% / 1.26 | – | 390: 53% / 1.30 |
| XAUUSD | v1 defaults | 18.0% / 1.08 | 16.4% / 0.79 | 20.3% / 1.02 | 520: 13% / 1.04 | 520: 22% / 1.06 | 490: 20% / 0.76 |
| XAUUSD | Preset XAUUSD | 55.2% / 1.27 | 54.2% / 1.11 | 54.1% / 1.05 | 321: 55% / 1.14 | – | – |

Every preset is profitable in every year, in-sample and out-of-sample. The edges are real but
**modest** (PF 1.14–1.30): expect losing weeks, and size positions by the stop distance.

### Which market suits the Silver Bullet best

1. **NQ1!** — the market of the PDF. The PM preset is the most robust: a wide structural stop makes
   0.5–1 point of slippage almost irrelevant (PF 1.25 → 1.19 at 1 point). The AM window works only with
   far targets (35 % win rate, larger winners). London has no edge on NQ.
2. **EURUSD** — London and PM have an edge (~54 % win rate) **only with a low spread** (≤ 0.2–0.3 pip,
   ECN account). At 0.5 pip it is break-even, at 1 pip it loses. The AM window has no edge.
3. **XAUUSD** — weakest (PF 1.14, falling each year). London only. Not recommended for this model.

## 4. PDF chart examples (NQ, 1 minute)

| PDF example | PDF trade | v1 defaults | v2 preset |
|---|---|---|---|
| #2 · 4 Dec 2025 · PM | Short from the PM FVG toward engineered sell-side / previous session low | Long 14:36 → stop | **NQ · PM: short 14:08** (right direction; the 1R target at the protected stop distance was not reached by 16:00, time exit −0.2R) |
| #1 · 26 Jan 2026 · AM | Long from the BISI ~10:10 toward the old daily high | No AM trade (bias turned bearish at 09:30 / 10:09 on 1-minute CISDs after the PDH raid) | NQ · AM: no trade either |
| #3 · 23 Feb 2026 · AM | Short from the SIBI 10:05 toward the overnight low | Long 10:11 → stop (London low reached 09:46 released the bias, a 1-minute CISD flipped it) | NQ · AM: same long → stop |

The AM examples need the trader's reading of the draw (the PDF: "the factor you lean heavily on is the
skill set of knowing where price is going"). The closest mechanical rule, chaining the DOL (keep the bias
and move to the next level when one is reached), reproduces #3 exactly (short 10:05 → overnight low,
target hit) but still misses #1, turns #2 into a long, and has no edge over 3 years (section 5). For the AM window use **Bias engine → Manual DOL**: type the draw you
read (e.g. the old daily high) and the indicator takes only Silver Bullet setups toward it.

## 5. What was tested and rejected

Each line was run on all three markets and all windows (in-sample and out-of-sample):

| Idea | Result |
|---|---|
| Bias read on 5m or 15m bars (entries on 1m) | No improvement on NQ / gold; worse on EURUSD |
| Bias = direction of the displacement FVG in the window (no raid needed) | No edge |
| Larger minimum framework (NQ 20–75 pts, gold $3–20, EURUSD 10–30 pips) | Helps EURUSD with far targets only; no effect on NQ / gold |
| Chain the narrative DOL (keep holding toward the next level) | Reproduces PDF example #3, misses #1, reverses #2; no edge overall |
| HTF order-flow filter, premium / discount filter, max shift age, sweep before the FVG, stronger displacement, CE entry, no FVG replacement | No consistent improvement out-of-sample |
| Smaller targets (0.5R, 0.75R) | Win rate up to 60–73 %, profit factor down; 0.75R is an option (`R multiple`), 1R is the default |
| Break-even at 0.5R / 0.75R | Lower win rate (break-even exits are not wins), PF gain inconsistent |
| Time stop per window, cap on stop size | No improvement |

## 6. Limits

- Past results; HistData Bid bars, not your broker's feed. Your fills, spread and NQ1! prices will differ.
- TradingView loads only a few weeks of 1-minute bars, so the dashboard statistics cover far fewer trades
  than this study. Small samples swing a lot: 20 trades at 55 % can show anything from ~35 % to ~75 %.
- Not compiled in TradingView from this environment: please paste, compile and send any error message.
