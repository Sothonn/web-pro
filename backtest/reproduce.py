"""Reproduce the numbers in pine/BACKTEST_RESULTS.md: v1 defaults vs the v2 presets."""
import sys, os, datetime as dt
from dataclasses import replace
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(__file__))
import run as RUN
from engine import run as R, stats

OOS = 1767225600  # 2026-01-01 UTC: settings were chosen on 2024-2025 only
V2 = {"htf_narr": False, "arm_swings": False, "sl_mode": "prot", "tp_mode": "rcap", "tp_r": 1.0}
PRESETS = [
    ("NQ", "v1 defaults (all windows)", {}),
    ("NQ", "v2 Custom defaults (all windows)", {**V2}),
    ("NQ", "Preset NQ · PM", {**V2, "use_lon": False, "use_am": False, "use_pm": True, "narr_pick": "key", "spread": 0.5}),
    ("NQ", "Preset NQ · AM (far target)", {"htf_narr": False, "arm_swings": True, "raid_min_age": 60, "hold_bias": False,
                                            "shift_disp": True, "sl_mode": "prot", "tp_mode": "narr",
                                            "use_lon": False, "use_am": True, "use_pm": False, "spread": 0.5}),
    ("EURUSD", "v1 defaults (all windows)", {}),
    ("EURUSD", "v2 Custom defaults (all windows)", {**V2}),
    ("EURUSD", "Preset EURUSD · London + PM", {**V2, "use_lon": True, "use_am": False, "use_pm": True, "shift_type": "cisd", "spread": 0.00002}),
    ("EURUSD", "  same, spread 0.5 pip", {**V2, "use_lon": True, "use_am": False, "use_pm": True, "shift_type": "cisd", "spread": 0.00005}),
    ("XAUUSD", "v1 defaults (all windows)", {}),
    ("XAUUSD", "v2 Custom defaults (all windows)", {**V2}),
    ("XAUUSD", "Preset XAUUSD · London", {**V2, "use_lon": True, "use_am": False, "use_pm": False, "narr_pick": "key", "spread": 0.2}),
]

def job(a):
    name, label, over = a
    P = RUN.prep(name)
    tr = R(P, replace(RUN.INSTR[name][3], **over))
    yr = lambda t: dt.datetime.utcfromtimestamp(t).year
    months = (P.t[-1] - P.t[0]) / (86400 * 30.44)
    out = {"name": name, "label": label, "all": stats(tr), "is": stats([x for x in tr if x["t"] < OOS]),
           "oos": stats([x for x in tr if x["t"] >= OOS]), "per_month": len(tr) / months,
           "years": {y: stats([x for x in tr if yr(x["t"]) == y]) for y in (2024, 2025, 2026)},
           "win": {w: stats([x for x in tr if x["win"] == k]) for k, w in ((1, "London"), (2, "AM"), (3, "PM"))}}
    return out

if __name__ == "__main__":
    with Pool(4) as p:
        res = p.map(job, PRESETS, chunksize=1)
    f = lambda s: f"{s['n']} | {s['wr']:.1f}% | {s['pf']:.2f} | {s['net']:+.1f}R" if s["n"] else "0 | – | – | –"
    print("| Market | Settings | Trades | Win rate | PF | Net | Max DD | Trades/month | 2024-25 (in-sample) WR / PF | 2026 (out-of-sample) WR / PF |")
    print("|---|---|---|---|---|---|---|---|---|---|")
    for r in res:
        a, i, o = r["all"], r["is"], r["oos"]
        print(f"| {r['name']} | {r['label']} | {a['n']} | {a['wr']:.1f}% | {a['pf']:.2f} | {a['net']:+.1f}R | {a['dd']:.1f}R | {r['per_month']:.1f} | "
              f"{i['wr']:.1f}% / {i['pf']:.2f} | {o['wr']:.1f}% / {o['pf']:.2f} |")
    print()
    print("| Market | Settings | 2024 WR / PF | 2025 WR / PF | 2026 WR / PF | London | AM | PM |")
    print("|---|---|---|---|---|---|---|---|")
    for r in res:
        y = r["years"]; w = r["win"]
        g = lambda s: f"{s['wr']:.1f}% / {s['pf']:.2f}" if s["n"] else "–"
        h = lambda s: f"{s['n']}: {s['wr']:.0f}% / {s['pf']:.2f}" if s["n"] else "–"
        print(f"| {r['name']} | {r['label']} | {g(y[2024])} | {g(y[2025])} | {g(y[2026])} | {h(w['London'])} | {h(w['AM'])} | {h(w['PM'])} |")
