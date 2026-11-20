# ICT Silver Bullet — rule book for `ict_silver_bullet_indicator.pine`

Source: *ICT Silver Bullet Model Explained* (PDF pages 11, 12, 4 — masterclass page, chart examples #1–#3, $NQ examples #2–#3).
Every rule below is a setting in the indicator; defaults are shown.

## 1. What the PDF says (source of truth)

| Topic | PDF statement |
|---|---|
| Model | Time-based algorithmic model; price delivers **from a Fair Value Gap toward a clearly defined draw on liquidity** inside a 60-minute window. |
| Windows (New York time) | London Open **03:00–04:00** · AM **10:00–11:00** · PM **14:00–15:00** |
| Draw on liquidity (DOL) | PDH/PDL, previous session highs/lows, previous weekly high/low, HTF inefficiencies. Charts also use old daily highs/lows, NWOG, overnight low, engineered (intraday) liquidity. |
| Entry | Inside an FVG **formed within the window**, in the direction of the DOL, after price **rebalances** (retraces into) it. |
| Minimum framework | **10 points (40 ticks)** indices, **15 pips** forex — measured as expected delivery (FVG → DOL), not the realised trade. |
| Bias | "Need not be daily bias" — the job is finding the next most likely DOL. |
| Market / TF in examples | NQ (Nasdaq-100 E-mini, US100 CFD). Execution 1m; context 15m / 1h. |

Common sequence in all 7 charts: **raid of liquidity → shift the other way (MSS / CISD / displacement) → DOL = opposite-side liquidity → displacement FVG in the window → retrace into FVG → entry → DOL reached.**

## 2. Step-by-step rules (as coded)

| # | Step | Rule (default) |
|---|---|---|
| 0 | Market / timeframe | Any symbol; defaults tuned for NQ/ES on **1m** (works 1–5m; dashboard warns otherwise). Timezone `America/New_York` (DST-aware). |
| 1 | Liquidity map | Untaken levels: PDH/PDL + old daily H/L (5 trading days), previous session H/L (Asia 20:00–00:00, London 02:00–05:00, NY AM 09:30–12:00, NY PM 13:30–16:00, **overnight 18:00–09:30** → `ON H` / `ON L`, added at 09:30), PWH/PWL, NWOG edges, **unfilled 15m FVGs** (HTF inefficiencies, at their near edge; 5 trading days, max 40), intraday swing H/L (10-bar pivots). |
| 2 | Raid | Price trades through an untaken level (wick is enough; option: must close back inside). The level is then removed from the pool. An HTF FVG traded into is taken the same way, but arms a shift only when *HTF FVG rebalance arms a shift* is on (off by default). |
| 3 | Bias | **Bullish** = sell-side raid followed within 60 bars by a bullish **CISD or MSS** (the 60 bars count from the latest raid extreme: a lower low re-anchors the CISD level and restarts the count). **Bearish** = mirror. Resets every trading day. **Hold bias until DOL** (on): the shift stores a *protected extreme* and a *narrative DOL*, and the bias is held until that DOL is traded through. While held, raids in the bias direction are delivery (they cannot arm the opposite shift); raids on the other side can only re-confirm the bias and move the protected extreme. A close beyond the protected extreme → **neutral**. From neutral, or once the DOL is reached, any raid (swing raids included) + shift sets the bias as before. |
| 4 | DOL | **Narrative DOL**: fixed when the shift sets the bias = nearest untaken **non-swing** level in that direction (daily, weekly, session incl. overnight, NWOG, HTF FVG) that is **≥ minimum framework** from the shift close. Setup DOL: the narrative DOL while one is set (**Manual DOL** mode: the price you type); otherwise the nearest untaken non-swing level in the trade direction beyond the entry. Swings count for raids, not as the DOL. **Minimum framework**: measured from the **FVG far edge** to the setup DOL (best-case expected delivery); if the DOL is inside it the setup is **skipped** — no silent switch to a farther level. |
| 5 | Window | Setups only inside enabled windows. |
| 6 | Setup | **Displacement FVG** toward the DOL **formed within the window**: all three FVG candles are inside the window. A limit order is placed when candle 3 closes. |
| 7 | Entry | Limit at the FVG **near edge** (first touch). Filled when a later bar trades into it. |
| 8 | Stop loss | Beyond **FVG candle 1** (+1 tick). |
| 9 | Take profit | **Narrative DOL** (the setup DOL above). Options: **Nearest liquidity incl. swings, capped at narrative DOL** — the first untaken level on the way (engineered swing liquidity included), never beyond the DOL · *Nearest level ≥ framework (legacy)* — previous rule, swings only with *swings may also be the DOL target* · *Fixed R multiple*. |
| 10 | Cancel (before fill) | Window ends · DOL/target reached first · bias flips or is invalidated · newer FVG replaces it. |
| 11 | Exit | TP, SL, or close at **16:00 NY**. |
| 12 | Limits | **1 filled trade per window, max 3 per day.** Cancelled setups don't count. |

## 3. Definitions

| Concept | Definition used |
|---|---|
| FVG (BISI / SIBI) | Bullish: `low[0] > high[2]`. Bearish: `high[0] < low[2]`. Min size 1 tick. |
| Displacement | FVG middle candle closes in FVG direction with body ≥ **1.0 × ATR(14)** (ATR taken before the move). |
| Raid / stop raid | Trade beyond an untaken liquidity level. |
| CISD | Bullish: close above the **open of the first candle in the down-close run** that made the raid low (re-anchored if a lower low prints). Bearish: mirror. |
| MSS | After a raid, first close beyond the last unbroken swing high/low (3-bar pivot). |
| Narrative DOL | The draw the bias is aiming at, chosen once when a shift sets the bias: nearest untaken non-swing level in the bias direction, at least the minimum framework from the shift bar's close. HTF FVGs compete unless *HTF FVGs can be the narrative DOL* is off. Levels at the same price are named together (`Lon L · ON L`). Released when price trades through it. |
| Protected extreme | The raid low (bullish) / raid high (bearish) behind the shift that set or last re-confirmed the bias. With the hold on, a **close** beyond it sets the bias to neutral (wicks are allowed). |
| Re-confirmation | While the bias is held: a raid on the *other* side followed by a shift in the bias direction. It keeps the narrative DOL and moves the protected extreme to the new raid extreme. |
| Manual DOL | Bias engine option. You type a price: bias is bullish while price closes below it, bearish while above it, and the target is that price. |
| Old daily high/low | A previous day's high/low not yet traded through (kept 5 trading days). |
| NWOG | Gap between last week's close and the new week's open; both edges are levels. |
| HTF FVG (inefficiency) | 3-candle FVG on the chosen higher timeframe (15m default, 60m option), read from closed HTF bars. Bearish FVG above price → buy-side target at its **bottom**; bullish FVG below price → sell-side target at its **top**. Taken once price trades through that near edge. |
| Premium / discount | Optional filter (off): longs only with the entry at or below the 0.5 (discount), shorts at or above it (premium). **Dealing range** (default mode, PDF "0.5 of last expansion leg"): the last expansion leg on the HTF timeframe — after a bullish structure break, last swing low → highest high since; after a bearish break, last swing high → lowest low since (2-bar HTF pivots, closed HTF bars). Legacy mode: the current trading-day range. |
| HTF order flow | Optional filter: direction of the last structure break on the HTF (previous closed bar). Off. |
| Order block | Not used — the PDF never uses one, so it is not part of the model. |

## 4. Assumptions (judgement calls not in the PDF)

- Stop placement, entry price inside the FVG, cancel rules, 16:00 time exit and trade limits are standard ICT choices (confirmed with you).
- Bar-close simulation: if SL and TP are hit in the same bar → **SL** (conservative). On a **1-minute chart** (and whenever 1-minute data is missing) the fill bar can stop out but cannot hit TP, and entry + DOL in the same bar → **not filled**.
- On charts **above 1 minute** the fill bar is replayed on its 1-minute bars (*Resolve the fill bar with 1-minute data*, on): target first → not filled; entry first → filled, then stop / target are checked on the 1-minute bars after the fill (the fill's own 1-minute bar can stop out only; stop and target in one later 1-minute bar → the *same bar* setting). Bars after the fill bar still use the bar-level rule.
- Fills at the limit price (no slippage, no gap improvement).
- Daily / weekly levels follow the symbol's own trading day (NQ futures: 18:00 NY).
- "HTF inefficiencies" = unfilled FVGs on the chosen HTF: no displacement filter, minimum size 1 tick (setting), kept 5 trading days, newest 40 kept. The PDF says "rebalance of an M15 FVG, then CISD" as part of a context together with HTF order flow and a retrace into premium, not as a stand-alone trigger, so *HTF FVG rebalance arms a shift* is an option and off by default.
- The bias engine is a mechanical stand-in for the discretionary "where is price going next" skill the PDF stresses; use **Manual** bias, or **Manual DOL** to type the draw itself, if you want to supply that yourself.
- Narrative DOL: the PDF does not say where the framework is measured from at the shift, so the shift bar's close is used. If no level qualifies, the bias is set but **not held** (previous behaviour) and the dashboard says "none ≥ framework at the shift".
- "Traded through" means beyond the level by at least one tick, the same test as a raid. Reaching the DOL only releases the hold; it does not flip the bias by itself (the DOL raid can arm the opposite shift like any raid).
- A re-confirmation keeps the narrative DOL; it does not re-pick a nearer level.
- Framework with the *Nearest liquidity* take profit: the framework is checked against the **DOL**, not against the nearer take-profit level, because the PDF defines it as the expected delivery, not the entry-to-exit distance. The take-profit level can therefore be closer than 10 points; use *Min reward : risk* if you want a floor.
- **Known conflict — nearest DOL vs. HTF FVGs.** With HTF FVGs allowed as the narrative DOL (default, as specified), any unfilled HTF FVG between the shift and an old high / low or session level is nearer, so it becomes the narrative DOL; the hold is released as soon as it fills and the bias can then flip on the next raid + shift. On synthetic bars built like the three test cases this broke A and C and moved B's target to a 15m FVG; with the switch off all three behaved as described. Whether it bites on the real charts depends on whether such an FVG exists there — check the *Narrative DOL* row (or the shift-label tooltip) at the shift.
- The hold blocks a reversal only while its DOL is untaken. A hold started earlier in the day (e.g. in the overnight) whose DOL lies beyond a later raid will treat that raid as delivery until the DOL is reached or the protected extreme is closed through.

## 5. No-repaint guarantees

- All decisions run inside `if barstate.isconfirmed` → only on closed bars.
- Pivots are used only after their right-side bars close.
- HTF filter and the dealing range use the **previous closed** HTF bar (`[1]` + `lookahead_on`).
- HTF FVGs are read the same way (`[1]` + `lookahead_on`): an FVG is added on the first chart bar after its third HTF candle closes, once per HTF bar.
- Fill-bar replay (`request.security_lower_tf`, 1-minute) reads the intrabars of the bar being confirmed only, so it is decided at that bar's close like everything else.
- Alerts use `alert.freq_once_per_bar_close`.

## 6. Dashboard

Window (live with minutes left / next with countdown) · Bias + reason (`· held` while the hold is on) · HTF filter (when on) · P / D equilibrium and side (when the filter is on) · **Narrative DOL** (tag, price, distance; *Manual DOL* in that mode; the nearest level when no narrative is set, with the reason in the tooltip) · **Protected** extreme (Full layout; in the DOL tooltip in Compact and in the bias tooltip in Strip) · Status (waiting for window / scanning for FVG / pending limit / in trade / done) · position card while a trade is live (entry, stop, target, R:R or open P/L) · trades today · total trades (W/L) · **win rate** · **profit factor** · **net R** · net R per window · last event.

Three layouts: **Full**, **Compact** and **Strip (one row)**. The theme follows the chart automatically (or force Dark / Light). Visual language, settings and the TradingView test checklist are in `VISUAL_GUIDE.md`.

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

## 8. Install

TradingView → Pine Editor → new indicator → paste `ict_silver_bullet_indicator.pine` → Save → Add to chart. Use a 1-minute NQ/ES chart (or 1–5m on any symbol) with enough history loaded for the stats.

Updating from an earlier version: remove the old copy from the chart and add it again, because inputs were regrouped and saved settings may not map across. Then re-create your alerts, since existing alerts keep running the version they were created with.

## 9. PDF-alignment settings (defaults vs. previous behaviour)

Every change from the PDF-alignment update is a setting. The default is the PDF-faithful value; set the right-hand column to get the previous behaviour back.

| # | Setting (group) | Default (PDF) | Previous behaviour |
|---|---|---|---|
| 1 | **Hold bias until DOL** (3) | On — bias held until the narrative DOL is traded through; close beyond the protected extreme → neutral | Off — any raid + shift flips the bias at once |
| 1 | **Bias engine → Manual DOL** (3) + *Manual DOL price* | Optional mode | — (new mode; *Raid + shift* is still the default engine) |
| 2 | **All 3 FVG candles must be inside the window** (4) | On — the FVG is formed within the window | Off — candle 3 inside the window is enough (candles 1–2 may precede the window open) |
| 3 | **↳ Overnight** session `1800-0930` (2) | On — `ON H` / `ON L` added at 09:30 New York (needs *Previous session high & low*) | Off — no overnight levels |
| 4 | **Higher-timeframe FVGs** (2) + timeframe `15` / `60` | On, 15m — unfilled HTF FVGs are DOL candidates at their near edge | Off — no HTF inefficiencies |
| 4 | **↳ HTF FVG rebalance arms a shift** (2) | Off — see §4 | — (new option) |
| 4 | **↳ HTF FVGs can be the narrative DOL** (2) | On — as specified (see the conflict note in §4) | Off — narrative / setup DOL from liquidity levels only; HTF FVGs remain delivery and Nearest-liquidity TP levels |
| 5 | **Take profit** (5) | *Narrative DOL* (option: *Nearest liquidity incl. swings, capped at narrative DOL*) | *Nearest level ≥ framework (legacy)* — nearest non-swing level ≥ framework from the entry; swings only with *swings may also be the DOL target* |
| 6 | **Framework measured** (5) | *FVG far edge → DOL · skip if inside* | *Entry → DOL · use a farther level (legacy)* — levels inside the framework were passed over for the next one |
| 7 | **Premium / discount filter** mode (3) | Filter stays **off** (optional); mode *Dealing range (last HTF expansion leg)* | Mode *Day range (legacy)* |
| A | **↳ count from the latest raid extreme** (3, under *Max bars from raid to shift*) | On — the timer restarts when the raid extreme (and CISD level) re-anchors | Off — the timer counts from the first raid bar, so a re-anchored CISD could expire early |
| B | **Resolve the fill bar with 1-minute data (chart > 1m)** (6) | On — the fill bar is replayed on 1-minute bars (no effect on a 1-minute chart) | Off — bar-level rule: fill bar can stop out but never reach the target; entry + target in one bar → not filled |
