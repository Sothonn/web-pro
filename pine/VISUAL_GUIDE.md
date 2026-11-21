# ICT Silver Bullet — visual guide (v3 UI · EchoFi)

How `ict_silver_bullet_indicator.pine` looks on the chart, which settings control it, and how to check it in TradingView.

Everything in this guide is presentation. The model rules, including the v2 presets (group 0), are in `SILVER_BULLET_RULES.md`; the backtest behind the presets is `BACKTEST_RESULTS.md`. The display inputs (groups 7–11 and 13) are never read by the engine, so changing them cannot move a signal or an alert.

The source before this redesign (v2 UI) is kept byte-for-byte at `pine/backup/ict_silver_bullet_indicator.v2-original.pine`. To go back, paste that file into the Pine Editor instead.

---

## 1. Design reference and colour tokens

The approved reference is the **EchoFi dashboard** (three screenshots: laptop view, angled close-up, font and colour sheet). The colours below were measured from the screenshot pixels, not taken from labels. The printed palette swatches (#000000, #C2F4FF, #C6C0FF, #B1FFC2, #FFFFFF) match their labels; the dark surfaces, borders and greys are not printed, so they were sampled from the dashboard itself.

| Token | Value | Where it comes from in EchoFi | Used for |
|---|---|---|---|
| Canvas | `#0C0E10` | gaps between cards (#07090A – #131517, lit by a radial gradient) | dashboard background, gaps between cards |
| Card | `#161819` | card surfaces (#151718 – #17191A) | card surface; also the base of the chart chips |
| Raised | card + 6 % white ≈ `#242626` | pills, segmented controls, input box (#1C2121 – #27292B) | status banner |
| Tooltip | card + 12 % white ≈ `#323435` | chart tooltip (#353C3C) | signal labels and price tags on dark charts |
| Hairline | card + 10 % white ≈ `#2D2F30` | subtle edges | outer frame of the dashboard |
| Text | `#FFFFFF` | values, card titles, active nav | values, titles |
| Secondary | `#8F9295` | labels ("Balance", "Market cap", inactive "Sell") | labels, captions |
| Muted | `#6B6E71` | axis labels, inactive elements | inactive states, placeholders |
| Cyan | `#C2F4FF` | price line, highlighted bar, slider, gauge (printed palette) | **live / primary**: pending order, entry, FVG, live window, done steps |
| Mint | `#B1FFC2` | "Buy", "+12.00 %", stablecoin line (printed palette) | **bullish / positive**: Buy, longs, targets, profit |
| Lavender | `#C6C0FF` | volume series, toggle, tooltip dot (printed palette) | **secondary**: buy-side liquidity, held bias, next step |
| Pink | `#ECA0FE` | gauge "$100k+" segment | sell-side liquidity |
| Red (restrained) | `#FA9E98` | not in EchoFi; a pastel red at the palette's lightness | **bearish / risk**: Sell, shorts, stops, losses, warnings |

**Typography.** EchoFi uses Banana Grotesk; Pine can only use TradingView's fonts, so the dashboard uses TradingView's default sans-serif (the closest match) and EchoFi's type scale in typographic points. Size *Small*: label 8 · value 10 · title 11 · figure 13 · hero 18 (EchoFi: 11 · 13 · 15 · 17 · 24 px). Titles and values use regular weight like EchoFi; bold is kept for the brand, the Buy / Sell hero and the strip brand.

### What was adapted, and what was not

| EchoFi pattern | In the indicator |
|---|---|
| Charcoal canvas with cards | Table canvas with card surfaces, separated by canvas gaps. Pine tables cannot draw rounded corners, per-card borders or blur, so the cards are square and are separated by surface contrast (which is also how EchoFi separates them: cards are only ~8 levels lighter than the canvas). |
| Header bar: brand left, account right | Header on the canvas: `◆ Silver Bullet` left, ticker and timeframe right, preset and cost below |
| Stat strip: grey label over white value | Market tiles, Windows tiles, the Strip layout |
| Analytics card: large figure over grey label | Performance card |
| Large "Buy" heading in mint | Signal card hero: **Buy** (mint), **Sell** (red) or *No signal* (grey). It is a status readout, not a control |
| Order panel: grey label left, white value right | Levels card |
| Raised input / segmented surface | Status banner (raised surface, coloured text) |
| Slider | Position meter `SL ───┃───●─── TP` (text) while a trade is open |
| Tooltip card with coloured dots | Signal labels and right-edge price tags on the tooltip surface |
| Cyan main series, lavender / pink secondary series | Cyan = the live setup; lavender / pink = liquidity levels |
| Segmented controls, toggles, white buttons, search, avatar | **Not adapted** — in Pine they would be fake controls |
| Charts (line, bars, gauge) | **Not adapted** — the TradingView chart is the chart; no fake chart widgets |

---

## 2. Chart visual language

### States

| State | Colour | How it looks |
|---|---|---|
| Bullish | Mint `#B1FFC2` | ▲ labels, long signals, profit zone, TP line and tag |
| Bearish | Red `#FA9E98` | ▼ labels, short signals, loss zone, SL line and tag |
| Live / pending | Cyan `#C2F4FF` | pending limit order, entry line and tag, live window |
| FVG | Cyan `#C2F4FF` (faint) | BISI / SIBI box — part of the live setup |
| Buy-side liquidity | Lavender `#C6C0FF` | levels above price |
| Sell-side liquidity | Pink `#ECA0FE` | levels below price |
| Neutral / inactive | Grey `#8F9295` | cancelled setups, window tags, 9:30 line |

On light charts, lines, fills and text drawn in these pastels are darkened automatically (lines and fills × 0.62, text × 0.5) so they stay visible; on dark charts text is lightened 12 %.

### Signal lifecycle

| Phase | Signal label | Other drawings |
|---|---|---|
| Setup (limit placed) | **Tooltip chip**, mint / red text · `▲ BUY LIMIT · AM → PDH` | faint cyan FVG box, dashed cyan entry line, dotted SL / TP lines |
| Filled | **Solid mint / red chip, dark text** · `▲ BUY · AM → PDH` (EchoFi's solid button look) | fill dot, entry line turns solid, R:R zones begin |
| Closed | Back to the tooltip chip (history) | result chip `✓ TP +1.00R` (mint) / `✕ SL −1.00R` (red) / `⏱ +0.40R` (grey) |
| Cancelled | Dim chip, grey text (or removed) | FVG box turns grey with a short reason: `✕ window ended`, `✕ DOL hit first`, `✕ bias flip`, `✕ replaced` |

Hover any signal label for the full entry, stop, target, DOL, R:R and the time of its last state change.

### Liquidity level hierarchy

| Level | Line |
|---|---|
| PWH / PWL | Solid, 2 px |
| PDH / PDL | Solid, 1 px |
| NWOG H / L | Solid, 1 px, lighter |
| Session H / L (Asia, Lon, NYAM, NYPM, ON) and HTF FVG edges | Solid, 1 px, lighter still |
| ODH / ODL, OWH / OWL | Solid, 1 px, faded |
| Swing BSL / SSL | Dotted, faint (hidden by default) |
| Swept / expired | Dashed and faded / faded (or removed) |

Level lines end at a right-edge tag column; close tags merge (`PDH · Asia H`); the tag at the live target folds into the TP tag. Window tags are letter-spaced caps above the first bar (`S B  L O N D O N`); the 9:30 line is a faint dotted grey line (`9 : 3 0  O P E N`).

### Live price tags

While an order or trade is active, three tooltip chips sit at the right edge: `LIMIT` / `ENTRY 25830.25` (cyan), `SL 25769.75` (red) and `TP 25890.75 · 1R · 1.00R` (mint). They exist on the last bar only.

---

## 3. Dashboard

The dashboard follows the chart theme (it reads the chart background), or you can force Dark (the EchoFi palette) or Light (its light counterpart). It is rebuilt on every update of the last bar. Cards show only what applies: the position rows appear only while an order or trade is live, the warning only when it applies.

**Full** — header and cards (each card can be hidden in group 13; Performance in group 10):

```
◆ Silver Bullet                               NQ1! • 1m
NQ · PM preset • cost 0.5

  Market                                           Held     ← title white · tag lavender
  Bias              HTF 1H            P / D 1H
  ▲ Bullish         ▲ Bullish         Discount              ← mint / white
  CISD after NYAM L raid (13:41)

  Signal                                      PM window
  Buy                                              Limit    ← hero: mint Buy / red Sell / grey No signal
  [ Limit pending • placed 14:12                        ]   ← raised surface, cyan
  ● Raid            ● Shift           ● DOL                  ← ● done (cyan) · ◐ next (lavender) · ○ waiting
  ● Window          ● FVG             ◐ Fill

  Levels                                            Long
  Limit                                        25830.25     ← cyan
  Stop                      risk 60.50         25769.75     ← red
  Target                            1R         25890.75     ← mint
  R:R                                              1.00
  Narrative DOL                    ODH         25891.00
                                     61.25 away • held
  Protected                   raid low         25770.00

  Windows                                       New York
  London 03:00      AM 10:00          PM 14:00
  Off               Off               ● 23m left            ← live cyan · next white · off dim

  Performance                                  12 trades
  +6.40R            58.3%             1.85                  ← figures over labels
  Net R             Win rate          Profit factor
  7W • 5L • today 1 / 3
  +0.00R • 0        +0.00R • 0        +6.40R • 12
  London            AM                PM
  Last • Setup LONG limit @ 25830.25 → 1R (14:12)
```

While a trade is open, the Levels card shows `Entry`, `Open P/L` (with R:R as meta) and the position meter `SL  ─────────┃────●──────  TP` (┃ = entry, ● = price).

The Market card always shows the HTF structure and premium / discount of the previous closed HTF bar, because the indicator computes them on every bar. When the HTF or P / D filter is on, its label says `· filter`; when it is off, the tooltip says the value is information only.

**Compact** — one card:

```
◆ Silver Bullet                               NQ1! • 1m
NQ · PM preset • cost 0.5
  Bias              PM window         Net R
  ▲ Bullish         ● 23m left        +6.40R
  [ Buy limit @ 25830.25                                ]
  Narrative DOL                    ODH         25891.00
  Protected                   raid low         25770.00
```

**Strip** — a brand card and one band of label-over-value tiles (the EchoFi header strip), for small screens; use *Top center* or *Bottom center*:

```
[ ◆ SB ]  [ Bias        PM window     Signal                 Narrative DOL      Net R  ]
[      ]  [ ▲ Bullish   ● 23m left    Buy limit @ 25830.25   ODH 25891.00       +6.40R ]
```

Positions: top / middle / bottom × left / right, plus top center and bottom center. Sizes: Tiny, Small, Normal, Large. Transparency 0–90 (canvas and cards). Card spacing: Airy or Tight (group 13).

---

## 4. Settings map

| Group | What it controls | Affects signals? |
|---|---|---|
| 0 · Preset & costs | Preset (Auto / NQ PM / NQ AM / EURUSD / XAUUSD / Custom) and spread / slippage | **Yes** |
| 1 · Silver Bullet windows | Window times | **Yes** |
| 2 · Liquidity pools | Which levels feed raids / DOL | **Yes** |
| 3 · Bias | Bias engine, hold until DOL, shift, raid timer, HTF, P / D filters | **Yes** |
| 4 · FVG setup & entry | Displacement, FVG size, all 3 candles in the window, entry price | **Yes** |
| 5 · Stop, target & framework | SL / TP mode, minimum framework | **Yes** |
| 6 · Trade limits & exits | Per-window / per-day limits, flat time, fill-bar replay | **Yes** |
| 7 · Chart display | Window shading + colour (default cyan, 5 %), window tags, 9:30 line, raids & shifts, bias ribbon | No |
| 8 · Liquidity levels (display) | Level types, line length, swept / expired history, tag size, price on tags, merge distance, tag offset | No |
| 9 · Signals & trades | Trade drawings, label style and size, fill marker, live price tags, cancelled setups, R:R zone transparency | No |
| 10 · Dashboard | Show / layout, position, size, theme, transparency, Performance card | No |
| 11 · Colors | Bull, Bear, Pending / live, FVG, Buy-side, Sell-side (EchoFi defaults) | No |
| 12 · Alerts | alert() format, JSON extras, event toggles | Alert content (unchanged) |
| 13 · Dashboard theme & cards | Canvas, Card, Accent 2 (lavender), Text, Secondary, Muted; Market / Signal / Levels / Windows cards; card spacing | No |

Groups 0–6 and 12 are unchanged, and every input of groups 0–12 keeps its name, type, title, options and position; group 13 is new and declared last, so settings saved with earlier versions keep their places. Only display defaults changed. To get the v2 colours back: Bull `#089981`, Bear `#F23645`, Pending `#FF9800`, FVG `#9575CD`, Buy-side `#2962FF`, Sell-side `#E91E63`, window shading `#787B861F`. A chart that already has the indicator keeps its saved colours; use *Settings → Defaults → Reset settings* (or add the indicator again) to get the EchoFi palette.

---

## 5. What was verified, and what needs TradingView

**Checked offline (in the build environment):**

- The `pynescript` Pine grammar parses the whole script.
- A scope-aware static check (undefined names, argument counts of user functions and methods, duplicate function names, locals shadowing globals), run on this version and on the backup for comparison.
- A line-by-line diff against the backup: every changed line is in a presentation section (header comment, display inputs, group 13, theme, display helpers, drawing layer, last-bar tags, dashboard). The engine, the logic helpers, the logic and alert inputs, every `alert()`, `alertcondition()` and `fire()` call and the `indicator()` declaration are byte-identical, and the logic functions that live inside presentation sections (`fire`, `htfStruct`, `htfFvgSrc`, `sigText`, `tradeTip`, `shortWhy`, `extendTo`, `layoutLevels` …) are byte-identical too.

**Not verified — needs a compile and a look in TradingView:**

- **Integer `text_size` in `table.cell()`** (typographic points). Pine v6 accepts integers here (the v6 launch post uses `text_size = 60`), but it was not compiled from here. If the editor rejects it, replace the five `int fs… =` lines in *THEME & STYLE* with size constants (for example `fsLab = size.tiny`, `fsVal = size.small`, `fsTtl = size.small`, `fsBig = size.normal`, `fsHero = size.large`), change `int sz`, `int asz`, `int csz` in the dashboard helpers to `string`, and replace `text_size = 6` with `size.tiny`, and `fsVal - 1` with `fsVal`.
- `text_formatting = text.format_bold` (already used by v2), `chart.bg_color` (already used by v2).
- `table.merge_cells()` with merged text wider than its columns, `height` (in %) for the gap and padding rows, and the minimum size of empty cells — these decide the final spacing.
- Rebuilding the table on each update of the last bar: every table in `table.all` is deleted and a fresh one is created. This deviates from the docs' "create once with `var`, then fill" pattern on purpose — the cards merge cells and change their row structure with the state, and it is not documented whether `table.clear()` also clears merges. If you see a problem here, create the table once (`var table dash = table.new(tblPos, 14, 64, …)`) and replace the delete loop with `table.clear(dash, 0, 0, 13, 63)`.
- Glyph rendering in TradingView's font: thin spaces (U+2009) in window tags; `● ◐ ○ – ┃ ─ •` in the confirmation chain, meter and captions.
- How the point sizes compare with TradingView's own size constants on your screen (use *Size* in group 10 to scale).

---

## 6. TradingView testing checklist

**Setup**
- [ ] Paste the script into the Pine Editor, save, and confirm it compiles with no errors (warnings are fine).
- [ ] Remove the old copy from the chart and add the new one (or *Reset settings*), so the EchoFi colour defaults apply. **Re-create your alerts** — an existing alert keeps running the script version it was created with.
- [ ] Use a 1-minute chart with plenty of history. The header line shows the expected preset: NQ1! → *NQ · PM*, EURUSD → *FX · Lon+PM*, XAUUSD → *Gold · Lon*; the Windows card shows only those windows as on.

**Signals unchanged (side-by-side with the backup)**
- [ ] Add `pine/backup/ict_silver_bullet_indicator.v2-original.pine` and this version to the same chart with the same settings. Trades, W / L, win rate, profit factor, net R and net R per window match exactly.
- [ ] Setup, fill and exit labels appear on the same bars, at the same prices; the bias and the DOL tag / price match.
- [ ] Alerts: *Any alert() function call* text and JSON messages are identical; the four `alertcondition` alerts are still listed.

**Visuals**
- [ ] Dark chart: charcoal canvas, card surfaces, white values, grey labels; cyan / mint / lavender / red only where the tables above say.
- [ ] Pending setup → tooltip chip + dashed cyan entry line + faint cyan FVG box. Fill → solid mint / red chip with dark text, fill dot, zones. Exit → result chip; setup label back to the tooltip chip. Cancel → grey.
- [ ] Signal card: *Buy* / *Sell* / *No signal*; banner text matches the state; the chain shows ● for done steps and ◐ on the first open step; hover each step for its rule.
- [ ] Levels card while pending and while in a trade (Open P/L, meter). Market tiles: `· filter` appears only when the HTF / P-D filter is on.
- [ ] Each layout (Full / Compact / Strip), size (Tiny → Large), position, *Airy* / *Tight*, and each card toggle.
- [ ] Light chart with Theme *Auto*: light dashboard; lines, fills and coloured text are dark enough to read.
- [ ] Nothing moves on an unconfirmed bar except the right-edge tags, the dashboard and the open P/L / meter (display only).
- [ ] Performance: the script loads within TradingView's time limit on a long 1-minute history; old drawings are dropped at the 500-object limit without errors.
