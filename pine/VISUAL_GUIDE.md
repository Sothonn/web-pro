# ICT Silver Bullet — visual guide

How `ict_silver_bullet_indicator.pine` looks on the chart, which settings control it, and how to test the redesign in TradingView.

Everything in this guide is presentation. The model rules, including the PDF-alignment changes (bias hold, narrative DOL, overnight and HTF FVG levels, TP modes, framework, dealing range, fill-bar replay), are in `SILVER_BULLET_RULES.md`; its §9 lists each new setting with its previous-behaviour value. The display inputs (groups 7–11) are never read by the engine, so changing them cannot move a signal or an alert.

---

## 1. Visual language

### States

| State | Colour | How it looks |
|---|---|---|
| Bullish | Bull `#089981` | ▲ arrows, long labels, profit zone, TP line |
| Bearish | Bear `#F23645` | ▼ arrows, short labels, loss zone, SL line |
| Pending / live | Amber `#FF9800` | Pending limit order, live window in the dashboard |
| Neutral / inactive | Grey `#787B86` | Neutral bias, cancelled setups, window tags, 9:30 line |
| FVG | Violet `#9575CD` | BISI / SIBI box |
| Buy-side liquidity | Blue `#2962FF` | Levels above price |
| Sell-side liquidity | Pink `#E91E63` | Levels below price |

Coloured **text** is passed through a contrast helper. It is lightened 12 % on dark charts and darkened 20 % on light charts, so tags stay readable on both themes. Fills and lines keep the exact input colour.

### Signal lifecycle

| Phase | Signal label | Other drawings |
|---|---|---|
| Setup (limit placed) | **Tinted** label · `▲ BUY LIMIT · AM → PDH` | FVG box, dashed entry line, dotted SL / TP lines |
| Filled | **Solid** label · `▲ BUY · AM → PDH` | Fill dot at the exact fill price, entry line turns solid, R:R zones begin |
| Closed | Label goes back to tinted (history) | Result label `✓ TP +2.70R` / `✕ SL −1.00R` / `⏱ +0.40R` |
| Cancelled | Grey, faded (or removed) | FVG box turns grey with a short reason: `✕ window ended`, `✕ DOL hit first`, `✕ bias flip`, `✕ replaced` |

Hover any signal label for the full entry, stop, target, DOL, R:R and the time of its last state change.

### Liquidity level hierarchy

| Level | Line |
|---|---|
| PWH / PWL | Solid, 2 px |
| PDH / PDL | Solid, 1 px |
| NWOG H / L | Solid, 1 px, slightly lighter |
| Session H / L (Asia, Lon, NYAM, NYPM, ON = overnight 18:00–09:30) | Solid, 1 px, lighter |
| HTF FVG near edge (`15m FVG` / `1H FVG`) | Solid, 1 px, lighter |
| ODH / ODL, OWH / OWL (older levels) | Solid, 1 px, faded |
| Swing BSL / SSL | Dotted, 50 % (hidden by default) |
| Swept | Dashed, faded, tag left at the sweep bar |
| Expired | Faded (or removed) |

Active level lines end at a right-edge tag column by default, instead of running across the whole chart. Tags closer together than 0.3 × ATR merge into one tag, e.g. `PDH · Asia H`. While a trade is live, the level tag at the target is folded into the TP tag so the two don't overlap.

### Live price tags

While an order or trade is active, three tags sit at the right edge:
`LIMIT` / `ENTRY 25830.25`, `SL 25807.75`, and `TP 25891.00 · PDH · 2.70R`. They exist only on the last bar, so they add no history clutter.

---

## 2. Dashboard

The dashboard follows the chart theme automatically (it reads the chart background colour), or you can force Dark or Light. It has three layouts:

**Full**: everything, with no inner grid lines.

```
◆ ICT SILVER BULLET           NQ1! · 1
Window        ● AM LIVE · 23m left
Bias          ▲ BULLISH
              CISD after NWOG L raid (04:35) · held
Narrative DOL ODH 25891.00 · 61.25 away · held
Protected     25578.00 · raid low
Status        ◌ PENDING LONG            ← tinted pill
Limit         25830.25
Stop          25807.75
Target        25891.00 · PDH
R:R           2.70
PERFORMANCE
Today         1 / 3 trades
Trades        12 · 7W / 5L
Win rate      58.3%
Profit factor 1.85
Net R         +6.40R
  London      +1.00R (3)
  AM          +4.40R (6)
  PM          +1.00R (3)
Last event    Setup LONG limit @ 25830.25 → PDH (10:12)
```

The position card (Limit / Entry, Stop, Target, R:R or Open P/L) appears only while an order or trade is live. The HTF row appears only when the HTF filter is on. The timeframe warning row appears only when it applies.

**Compact**: header, Window, Bias, DOL, Status (with entry price), and one line of Net R · win rate · PF. Hover a row for its detail.

**Strip (one row)**: `◆ SB | ● AM LIVE | ▲ BULL | ◌ PENDING LONG @ 25830.25 | +6.40R`. This is meant for small screens; put it at *Top center* or *Bottom center*.

Positions: top / middle / bottom × left / right, plus top center and bottom center. Sizes: Tiny, Small, Normal, Large. Background transparency is 0–90.

---

## 3. Settings map

| Group | What it controls | Affects signals? |
|---|---|---|
| 1 · Silver Bullet windows | Window times | **Yes** |
| 2 · Liquidity pools | Which levels feed raids / DOL (now incl. overnight session and HTF FVGs) | **Yes** |
| 3 · Bias | Bias engine (incl. Manual DOL), hold until DOL, shift, raid timer, HTF, P/D filters | **Yes** |
| 4 · FVG setup & entry | Displacement, FVG size, all 3 candles in the window, entry price | **Yes** |
| 5 · Stop, target & framework | SL / TP mode / minimum framework and how it is measured | **Yes** |
| 6 · Trade limits & exits | Per-window / per-day limits, flat time, fill-bar replay | **Yes** |
| 7 · Chart display | Window shading + colour, window tags, 9:30 line, raids & shifts, bias ribbon | No |
| 8 · Liquidity levels (display) | Show levels; Daily / Weekly / Session / NWOG / HTF FVG / Swings; line length; swept / expired history; tag size; price on tags; merge distance; tag offset | No |
| 9 · Signals & trades | Trade drawings; label style (Detailed / Compact / Arrow only) and size; fill marker; live price tags; keep cancelled setups; R:R zone transparency | No |
| 10 · Dashboard | Show / layout, position, size, theme, transparency, performance section | No |
| 11 · Colors | Bull, Bear, Pending, FVG, Buy-side, Sell-side | No |
| 12 · Alerts | alert() format, JSON extras, event toggles | Alert content (unchanged) |

Group 12 is unchanged. Groups 1–6 changed in the PDF-alignment update (new settings and defaults: see `SILVER_BULLET_RULES.md` §9). Display defaults that changed: level lines are short, level tags are Tiny, and the FVG and Sell-side colours are new. To get the old look back, set *Line length* to *Extend to chart edge*, *Tag size* to *Small*, *FVG* to `#5B7CFA` and *Sell-side* to `#C2185B`.

---

## 4. What was not verified

The redesign was checked offline. It passed the `pynescript` Pine grammar parse, a custom check for undefined names, call arity and global reassignment, and a byte-level diff proving the engine, logic helpers, inputs and alerts are unchanged. **It has not been compiled in the TradingView Pine Editor or looked at on a live chart.** These Pine v6 APIs could not be checked against the official reference from the build environment:

- `text_formatting = text.format_bold` in `table.cell()`. This is used only in the four dashboard helpers `dHead`, `dSect`, `dRow` and `dCell`. If the editor rejects it, delete `, text_formatting = text.format_bold` from those lines. Values will show in regular weight instead of bold.
- `chart.bg_color` for the theme detection. If it misbehaves, set *Dashboard → Theme* to Dark or Light.
- `table.clear()`, `table.cell(tooltip=…)`, `label.style_circle`, `position.top_center` / `bottom_center` / `middle_*`, `size.large` in tables, and `array.sort_indices()`.

---

## 5. TradingView testing checklist

**Setup**
- [ ] Paste the script into the Pine Editor, save, and confirm it compiles with no errors. Warnings are fine.
- [ ] **Remove the old copy from the chart and add the new one.** Inputs were reorganised, so settings saved with the old version may land on the wrong fields.
- [ ] **Re-create your alerts.** An existing alert keeps running the script version it was created with.
- [ ] Use a 1-minute NQ1! or ES1! chart with plenty of history loaded.

**Signals vs. the previous version (side-by-side)**
- [ ] Add the previous version and this one to the same chart, with the previous dashboard on the left and the new one on the right. Set every setting in `SILVER_BULLET_RULES.md` §9 to its *previous behaviour* value on the new copy; then the checks below must match exactly. With the new defaults they are expected to differ.
- [ ] Trades, W / L, win rate, profit factor, net R and net R per window match exactly.
- [ ] Setup, fill and exit labels appear on the same bars, at the same prices.
- [ ] Bias text and the DOL tag / price match between the two dashboards.
- [ ] Replay (Bar Replay) through a full NY AM window: setup → fill → exit happen on the same bars in both.

**Alerts unchanged**
- [ ] *Any alert() function call* with Text format: the message wording is identical to the original.
- [ ] JSON format: the payload keys and values are identical (setup / entry / tp / sl / cancel / time_exit).
- [ ] The four `alertcondition` alerts (*SB setup / entry / take profit / stop loss*) are still listed and fire on bar close.

**No repaint**
- [ ] In replay or live, nothing appears or moves on an unconfirmed bar except the right-edge level and trade tags, the dashboard, and the open P/L. Those are display only and are expected to update every tick.
- [ ] After a reload, historical signals are in the same places as they were live.

**Visuals**
- [ ] Pending setup → tinted label, dashed entry line. Fill → solid label + fill dot, solid entry line, zones. Exit → result label, setup label back to tinted.
- [ ] Cancelled setup → grey box with a short reason; with *Keep cancelled setups* off it disappears.
- [ ] Each signal-label style (Detailed / Compact / Arrow only) and size renders, and hover tooltips show entry / SL / TP / R:R.
- [ ] Level tags line up at the right edge, close tags merge (`PDH · Asia H`), and there's no duplicate tag at the live TP.
- [ ] *Swept / expired → Remove* leaves no level history. *Keep, faded* shows dashed faded lines.
- [ ] Each level-type toggle (Daily / Weekly / Session / NWOG / HTF FVG / Swings) hides only its own levels, and the dashboard DOL is unaffected.
- [ ] Line length *Extend to chart edge* reproduces the original behaviour.
- [ ] Bias ribbon on → strip at the bottom matching the dashboard bias.

**Dark / light**
- [ ] Dark chart (default TradingView dark): dashboard is dark, coloured tags are readable.
- [ ] Light chart (Chart settings → Background white): with Theme *Auto* the dashboard turns light, and pink, blue and amber text is readable.
- [ ] Theme forced to Dark or Light overrides Auto. Transparency 0 → 90 works.

**Small screens**
- [ ] Strip layout at *Top center* on a narrow window or the mobile app.
- [ ] Compact layout at *Tiny* size doesn't cover price on a 1-minute chart.
- [ ] Every dashboard position renders without overlapping TradingView's own buttons.

**Performance**
- [ ] The script loads within TradingView's time limit on a long 1-minute history. There should be no "calculation takes too long" error.
- [ ] After loading lots of history, the oldest drawings are dropped (500-object limit) without errors, and the live trade tags and dashboard still update.
