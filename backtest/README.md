# Silver Bullet backtester (Python)

A line-by-line port of the engine in `pine/ict_silver_bullet_indicator.pine`, used to test the
indicator on ~3 years of 1-minute data before changing it. Results: `pine/BACKTEST_RESULTS.md`.

## Data

Free 1-minute bars from [HistData.com](https://www.histdata.com) (Bid, time zone EST without DST):

```
python download_histdata.py data nsxusd,xauusd,eurusd 2024,2025,2026/1,2026/2,2026/3,2026/4,2026/5,2026/6,2026/7,2026/8,2026/9,2026/10,2026/11
```

`nsxusd` is the Nasdaq-100 cash index. It follows NQ1! bar for bar (only the price level differs by the
futures basis), which is what matters for raids, shifts, FVGs and R multiples. The data is not committed:
HistData's terms do not allow redistribution.

## Run

```
pip install numpy
python reproduce.py            # v1 defaults vs the v2 presets (tables in pine/BACKTEST_RESULTS.md)
python trace.py NQ 2026-02-23  # every raid / shift / setup of one day (PDF chart example #3)
```

Set `SB_DATA=/path/to/zips` if the zips are not in `./data`. One run of one market over the whole
period takes ~8 s; `grid.py` runs configurations in parallel with an in-sample (2024–2025) /
out-of-sample (2026) split.

## Files

| File | What it does |
|---|---|
| `engine.py` | The engine: liquidity pool, raids, bias (raid → CISD / MSS, hold until DOL), displacement FVG setups, fills, exits, statistics. `Cfg()` = v1 defaults. |
| `data.py` | HistData loader and New York calendar (DST-aware; trading day from 18:00 for NQ, 17:00 for FX / gold). |
| `run.py` | Instrument definitions (tick, framework, trading-day start). |
| `grid.py` | Parallel evaluation with the in-sample / out-of-sample split and per-window statistics. |
| `reproduce.py` | The tables of `pine/BACKTEST_RESULTS.md`. |
| `trace.py` | Event log for one day. |

## Differences from TradingView

- Data: HistData Bid bars, not your broker's feed. Prices of NQ1! and the cash index differ by the basis.
- 1-minute chart only (the presets were tested on 1 minute).
- The Pine script rounds the R target to the tick; the port does not (sub-tick differences).
