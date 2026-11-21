# ICT Silver Bullet — rule book for `ict_silver_bullet_indicator.pine`

Source: *ICT Silver Bullet Model Explained* (the 3-page PDF: masterclass page 11, chart examples #1–#3,
$NQ examples #2–#3 on page 4). Re-checked against the PDF itself in v2.
Evidence for the v2 settings: `BACKTEST_RESULTS.md` (~3 years of 1-minute data). Khmer guide: `README_KM.md`.

## 1. What the PDF says (source of truth)

| Topic | PDF statement |
|---|---|
| Model | Time-based algorithmic model that forms every trading day in 60-minute windows; price delivers **from a Fair Value Gap toward a clearly defined draw on liquidity**, offering a minimum high-probability price framework. |
| Windows (New York time) | London Open **03:00–04:00** · AM **10:00–11:00** · PM **14:00–15:00**. Repeatable: forms every trading day in at least one of the three. |
| Draw on liquidity (DOL) | PDH/PDL, previous session highs/lows, previous weekly high/low, higher-timeframe inefficiencies (when applicable). The charts also use old daily highs/lows, NWOG, the overnight session low and **engineered (intraday) liquidity** — the schematic's two DOLs are swing lows; example #2 shorts "in the direction of engineered sell-side liquidity". |
| Entry | Inside an FVG **formed within the window**, a displacement FVG in the direction of the next likely DOL, after price **rebalances** (retraces into) it. Example #1 enters at the top of the BISI. |
| Minimum framework | **10 points (40 ticks)** indices, **15 pips** forex. "Framework = best-case price delivery expected, **not** the actual entry-to-exit range." Equivalence given: 10 handles = 20 pips, 5 handles = 10 pips. |
| Bias | "The factor you lean heavily on is the skill set of knowing where price is going … the next draw on liquidity (this need not be daily bias)." |
| Stop loss / target management | **Not defined** in the PDF. |
| Examples | All on NQ (E-mini futures, US100 CFD), execution 1m, context 15m / 1h. #1 (26 Jan 2026, AM): overnight stop raid → bullish delivery → BISI at ~10:10 → old daily high. #2 (4 Dec 2025, PM): buy-side cleared (12:00 stop raid, 13:32 minor buy-stop raid) → FVG at ~14:10 → engineered sell-side / previous session low. #3 (23 Feb 2026, AM): 09:30 raid of buy-side / NWOG low → displacement lower → SIBI at 10:05 → overnight session low, then PDL. $NQ #2: bearish HTF order flow, retrace into premium of the dealing range, M15 SIBI rebalance, CISD → NWOG / old daily lows. $NQ #3: London cleared sell-side → NY bullish bias → PDH. |

Common sequence: **raid of liquidity → shift the other way (MSS / CISD / displacement) → DOL = opposite-side liquidity → displacement FVG in the window → retrace into FVG → entry → DOL.**

## 2. Step-by-step rules (as coded, v2)

| # | Step | Rule (default) |
|---|---|---|
| 0 | Preset | **Auto (by symbol)**: gold → *XAUUSD · London*, forex → *EURUSD · London + PM*, anything else → *NQ / indices · PM*. *NQ / indices · AM (far target)* and *Custom* (groups 1–6 as typed) can be chosen. A preset sets the windows, bias, stop and target choices (table §8); the other settings still apply. Tested on **1-minute** charts. Timezone `America/New_York` (DST-aware). |
| 1 | Liquidity map | Untaken levels: PDH/PDL + old daily H/L (5 trading days), previous session H/L (Asia 20:00–00:00, London 02:00–05:00, NY AM 09:30–12:00, NY PM 13:30–16:00, overnight 18:00–09:30 → `ON H` / `ON L`, added at 09:30), PWH/PWL, NWOG edges, unfilled 15m FVGs (HTF inefficiencies, at their near edge; 5 trading days, max 40), intraday swing H/L (10-bar pivots). |
| 2 | Raid | Price trades through an untaken level (wick is enough; option: must close back inside). The level is removed from the pool. **Only key liquidity arms a shift** (daily, weekly, session incl. overnight, NWOG); swing raids arm one only with *swing raids can set the bias* (optionally only swings resting ≥ N minutes), HTF FVGs only with *HTF FVG rebalance arms a shift*. |
| 3 | Bias | **Bullish** = sell-side raid followed within 60 bars by a bullish **CISD or MSS** (the 60 bars count from the latest raid extreme). **Bearish** = mirror. Option: the shift candle must be a displacement candle. Resets every trading day. **Hold bias until DOL** (on, except the NQ AM preset): the shift stores a *protected extreme* and a *narrative DOL*; while held, raids in the bias direction are delivery, raids on the other side can only re-confirm; a close beyond the protected extreme → **neutral**. |
| 4 | DOL | **Narrative DOL**, fixed at the shift, ≥ minimum framework from the shift close: *Nearest level* = nearest untaken non-swing level in that direction (daily, weekly, session incl. overnight, NWOG; HTF FVGs only with *HTF FVGs can be the narrative DOL*), or *Key levels first* = nearest daily / weekly / NWOG / overnight level, else the nearest level. Setup DOL: the narrative DOL while set (**Manual DOL** mode: the price you type), otherwise the nearest untaken non-swing level beyond the entry. **Minimum framework**: from the FVG far edge to the DOL; inside it → setup skipped. |
| 5 | Window | Setups only inside the windows of the preset (Custom: the enabled windows). |
| 6 | Setup | **Displacement FVG** toward the DOL, all three candles inside the window. A limit order is placed when candle 3 closes. |
| 7 | Entry | Limit at the FVG **near edge** (first touch). Filled when a later bar trades into it (a long when the Ask reaches it: Bid ≤ entry − spread). |
| 8 | Stop loss | **Beyond the protected extreme** (the raid low / high behind the shift) + 1 tick; FVG candle 1 when there is none on the stop side. Shorts: + spread. |
| 9 | Take profit | **R multiple (1R), capped at the DOL** — entry ± 1 × risk, never beyond the draw. NQ AM preset: the narrative DOL itself. Options: *Narrative DOL* · *Nearest liquidity incl. swings, capped at narrative DOL* · *Nearest level ≥ framework (legacy)* · *Fixed R multiple*. |
| 10 | Cancel (before fill) | Window ends · DOL / target reached first · bias flips or is invalidated · newer FVG replaces it. |
| 11 | Exit | TP, SL, or close at **16:00 NY**. Shorts are stopped / take profit when the Ask (Bid + spread) reaches the level. |
| 12 | Limits | **1 filled trade per window, max 3 per day.** Cancelled setups don't count. |

## 3. Definitions

| Concept | Definition used |
|---|---|
| FVG (BISI / SIBI) | Bullish: `low[0] > high[2]`. Bearish: `high[0] < low[2]`. Min size 1 tick. |
| Displacement | FVG middle candle closes in FVG direction with body ≥ **1.0 × ATR(14)** (ATR taken before the move). |
| Raid / stop raid | Trade beyond an untaken liquidity level. |
| Key liquidity | Previous / old daily high-low, previous / old weekly high-low, previous session high-low (Asia, London, NY AM, NY PM, overnight), NWOG edges — the PDF's DOL list. |
| CISD | Bullish: close above the **open of the first candle in the down-close run** that made the raid low (re-anchored if a lower low prints). Bearish: mirror. |
| MSS | After a raid, first close beyond the last unbroken swing high/low (3-bar pivot). |
| Narrative DOL | The draw the bias is aiming at, chosen once when a shift sets the bias (§2 step 4). Levels at the same price are named together (`Lon L · ON L`). Released when price trades through it. |
| Protected extreme | The raid low (bullish) / raid high (bearish) behind the shift that set or last re-confirmed the bias. With the hold on, a **close** beyond it sets the bias to neutral. v2 places the stop just beyond it. |
| R multiple, capped at the DOL | Target = entry ± R × (entry − stop), but not beyond the setup DOL. The tag shows `1R` when the R level is used, the DOL name when the DOL is nearer. |
| Spread / slippage | One price amount (*Spread / slippage*, group 0). The chart is the Bid: long fills and short exits happen on the Ask. On futures it acts as slippage. Preset defaults: NQ 0.5, forex 0.2 pip, gold 0.20. |
| Manual DOL | Bias engine option. You type a price: bias is bullish while price closes below it, bearish while above it, and the setup DOL is that price. |
| Old daily high/low | A previous day's high/low not yet traded through (kept 5 trading days). |
| NWOG | Gap between last week's close and the new week's open; both edges are levels. |
| HTF FVG (inefficiency) | 3-candle FVG on the chosen higher timeframe (15m default, 60m option), read from closed HTF bars. Bearish FVG above price → buy-side level at its **bottom**; bullish FVG below price → sell-side level at its **top**. |
| Premium / discount | Optional filter (off): longs only with the entry at or below the 0.5, shorts at or above it. **Dealing range** (default mode): the last expansion leg on the HTF timeframe. Legacy mode: the current trading-day range. |
| HTF order flow | Optional filter: direction of the last structure break on the HTF (previous closed bar). Off. |
| Order block | Not used — the PDF never uses one. |

## 4. Assumptions (judgement calls not in the PDF)

- The PDF defines no stop and no trade management. v2 uses the protected extreme (the price that proves the narrative wrong) and a 1R target capped at the DOL because they tested best (`BACKTEST_RESULTS.md` §5 lists what else was tried). v1's candle-1 stop is still an option.
- Presets were chosen on 2024–2025 data and checked on 2026 data that was not used to choose them. NQ was tested on the Nasdaq-100 cash index (same bars as NQ1!, different price level).
- Bar-close simulation: if SL and TP are hit in the same bar → **SL** (conservative). On a 1-minute chart the fill bar can stop out but cannot hit TP, and entry + DOL in the same bar → **not filled**. Above 1 minute the fill bar is replayed on its 1-minute bars (*Resolve the fill bar with 1-minute data*).
- Fills at the limit price plus the spread / slippage setting (no gap improvement).
- Daily / weekly levels follow the symbol's own trading day (NQ futures: 18:00 NY; OANDA / FX: 17:00 NY).
- "HTF inefficiencies" = unfilled FVGs on the chosen HTF: no displacement filter, minimum size 1 tick, kept 5 trading days, newest 40 kept. *HTF FVG rebalance arms a shift* is off by default.
- The bias engine is a mechanical stand-in for the discretionary "where is price going next" skill the PDF stresses. The AM examples (#1, #3) are not reproduced by any mechanical rule that kept an edge over 3 years; use **Manual DOL** to type the draw you read.
- Narrative DOL: measured from the shift bar's close. If no level qualifies, the bias is set but **not held** and the dashboard says "none ≥ framework at the shift".
- "Traded through" means beyond the level by at least one tick, the same test as a raid. Reaching the DOL only releases the hold; it does not flip the bias by itself.
- A re-confirmation keeps the narrative DOL and moves the protected extreme.
- Framework with *Nearest liquidity* / *R multiple* targets: checked against the **DOL**, not the nearer target.

## 5. No-repaint guarantees

- All decisions run inside `if barstate.isconfirmed` → only on closed bars.
- Pivots are used only after their right-side bars close.
- HTF filter and the dealing range use the **previous closed** HTF bar (`[1]` + `lookahead_on`).
- HTF FVGs are read the same way: an FVG is added on the first chart bar after its third HTF candle closes.
- Fill-bar replay (`request.security_lower_tf`, 1-minute) reads the intrabars of the bar being confirmed only.
- Alerts use `alert.freq_once_per_bar_close`.

## 6. Dashboard

EchoFi-style cards (v3 UI), all built from values the indicator already computes:

- **Header** — instrument and timeframe; active preset and cost.
- **Market** — bias and its reason (`Held` while the hold is on); HTF order flow and premium / discount of the previous closed HTF bar (marked `· filter` when that filter is on, otherwise information only).
- **Signal** — *Buy* / *Sell* / *No signal*, the status (limit pending, in trade, scanning, waiting …) and the confirmation chain raid → shift → DOL → window → FVG → fill.
- **Levels** — limit / entry, stop (with risk), target (with its tag), R:R or open P/L and a stop → target meter while a trade is open, **Narrative DOL** (distance, held), **Protected** extreme.
- **Windows** — London / AM / PM: off, minutes until open, or minutes left while live.
- **Performance** — **net R**, **win rate**, **profit factor**, W/L, trades today, net R per window, last event.

A warning appears when a preset runs on a chart other than 1 minute. Three layouts: **Full**, **Compact** and **Strip**. Visual language, colour tokens, settings and the TradingView test checklist are in `VISUAL_GUIDE.md`.

The dashboard statistics cover only the bars TradingView has loaded (a few weeks of 1-minute data) — far fewer trades than the 3-year study, so expect them to differ from `BACKTEST_RESULTS.md`.

## 7. Alerts

**Detailed (recommended):** create an alert → condition *ICT SB* → **Any alert() function call**. Choose *Text* or *JSON (webhook)* in settings. Toggle setup / entry / TP / SL / cancel & time-exit.

Example JSON (entry):

```json
{"event":"entry","symbol":"NQ1!","tickerid":"CME_MINI:NQ1!","tf":"1","side":"long","window":"AM",
 "entry":25830.25,"sl":25807.75,"tp":25891,"dol":25891,"dol_tag":"ODH","price":25830.25,
 "time":"2026-01-26T15:12:00Z"}
```

`event` ∈ `setup`, `entry`, `tp`, `sl`, `cancel`, `time_exit`. Exits add `"r"`; cancels add `"note"`. Anything in *Extra JSON fields* (e.g. `"passphrase":"abc","qty":1`) is appended.

**Simple:** four `alertcondition()`s — *SB setup*, *SB entry*, *SB take profit*, *SB stop loss* (use "Once per bar close").

## 8. Presets (group 0)

| Setting | NQ · PM | NQ · AM (far target) | EURUSD · London + PM | XAUUSD · London | Custom default |
|---|---|---|---|---|---|
| Windows | PM | AM | London + PM | London | London + AM + PM |
| Swing raids can set the bias | off | on, swings resting ≥ 60 min | off | off | off |
| HTF FVGs can be the narrative DOL | off | off | off | off | off |
| Hold bias until DOL | on | **off** | on | on | on |
| Narrative DOL | Key levels first | Nearest level | Nearest level | Key levels first | Nearest level |
| Shift confirmation | CISD or MSS | CISD or MSS + displacement candle | **CISD only** | CISD or MSS | CISD or MSS |
| Stop loss | Protected extreme | Protected extreme | Protected extreme | Protected extreme | Protected extreme |
| Take profit | 1R capped at DOL | Narrative DOL | 1R capped at DOL | 1R capped at DOL | 1R capped at DOL |
| Framework | 10 points | 10 points | 15 pips | 10 points (= $10) | Auto |
| Spread / slippage | 0.5 | 0.5 | 0.2 pip | 0.20 | 0 |
| Tested win rate / PF (costs in) | 54.5 % / 1.29 | 35.4 % / 1.30 | 54.2 % / 1.27 | 54.5 % / 1.14 | see `BACKTEST_RESULTS.md` |

## 9. Restoring earlier behaviour

Set **Preset → Custom** and use the right-hand column.

| Setting (group) | v2 Custom default | v1 (before presets) |
|---|---|---|
| Spread / slippage (0) | -1 (= 0 in Custom) | 0 |
| ↳ swing raids can set the bias (2) | off | on, resting ≥ 0 |
| ↳ HTF FVGs can be the narrative DOL (2) | off | on |
| ↳ narrative DOL (3) | Nearest level | Nearest level |
| ↳ shift candle must be a displacement candle (3) | off | off |
| Stop loss (5) | Beyond protected extreme | Beyond FVG candle 1 |
| Take profit (5) | R multiple, capped at the DOL · 1R | Narrative DOL (R multiple 2.0 for *Fixed R*) |

Earlier PDF-alignment settings (v1 vs. the first version):

| # | Setting (group) | v1 default (PDF) | First version |
|---|---|---|---|
| 1 | **Hold bias until DOL** (3) | On | Off — any raid + shift flips the bias at once |
| 1 | **Bias engine → Manual DOL** (3) + *Manual DOL price* | Optional mode | — |
| 2 | **All 3 FVG candles must be inside the window** (4) | On | Off — candle 3 inside the window is enough |
| 3 | **↳ Overnight** session `1800-0930` (2) | On | Off |
| 4 | **Higher-timeframe FVGs** (2) + timeframe `15` / `60` | On, 15m | Off |
| 4 | **↳ HTF FVG rebalance arms a shift** (2) | Off | — |
| 5 | **Take profit** (5) | *Narrative DOL* | *Nearest level ≥ framework (legacy)* |
| 6 | **Framework measured** (5) | *FVG far edge → DOL · skip if inside* | *Entry → DOL · use a farther level (legacy)* |
| 7 | **Premium / discount filter** mode (3) | Off; mode *Dealing range* | Mode *Day range (legacy)* |
| A | **↳ count from the latest raid extreme** (3) | On | Off |
| B | **Resolve the fill bar with 1-minute data (chart > 1m)** (6) | On | Off |

## 10. Install

TradingView → Pine Editor → open the existing script (or a new indicator) → paste `ict_silver_bullet_indicator.pine` → Save → Add to chart. Use a **1-minute** chart. Remove the old copy from the chart first (inputs changed) and re-create your alerts (an alert keeps running the version it was created with).
