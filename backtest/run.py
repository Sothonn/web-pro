"""Driver: load instruments, run configurations, print stats tables."""
import sys, os, time, json, datetime as dt
from dataclasses import replace
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from data import load_hd, calendar
from engine import Cfg, Prep, run, stats

# folder with the HistData zips (see README.md); override with SB_DATA=/path
HD = os.environ.get("SB_DATA", os.path.join(os.path.dirname(os.path.abspath(__file__)), "data"))

INSTR = {
    # name: (HistData pair, trading-day start hour NY, drop the CME 17-18h break, v1 default Cfg)
    "NQ":     ("nsxusd", 18, True,  Cfg(tick=0.25, is_fx=False, fw_pts=10.0)),
    "XAUUSD": ("xauusd",        17, False, Cfg(tick=0.01, is_fx=False, fw_pts=10.0)),
    "EURUSD": ("eurusd",        17, False, Cfg(tick=0.00001, is_fx=True, fw_pips=15.0)),
}

_prep = {}


def prep(name):
    if name in _prep:
        return _prep[name]
    sym, dsh, brk, _ = INSTR[name]
    d = load_hd(sym, HD)
    keep, cal = calendar(d["t"], dsh, brk)
    d = {k: v[keep] for k, v in d.items()}
    cal = {k: v[keep] for k, v in cal.items()}
    P = Prep(d, cal, INSTR[name][3].tick)
    _prep[name] = P
    return P


def ts(s):
    return int(dt.datetime.fromisoformat(s).replace(tzinfo=dt.timezone.utc).timestamp())


def fmt(st):
    if st["n"] == 0:
        return "n=0"
    return (f"n={st['n']:4d}  WR={st['wr']:5.1f}%  PF={st['pf']:5.2f}  net={st['net']:+7.2f}R  "
            f"avg={st['avg']:+.3f}R  maxDD={st['dd']:5.2f}R")


def by_window(trades):
    out = {}
    for w, nm in ((1, "London"), (2, "AM"), (3, "PM")):
        out[nm] = stats([x for x in trades if x["win"] == w])
    return out


if __name__ == "__main__":
    for name in sys.argv[1:] or INSTR:
        t0 = time.time()
        P = prep(name)
        tr = run(P, INSTR[name][3])
        st = stats(tr)
        print(f"{name}: bars={P.n} days={len(np.unique(P.tday))} time={time.time()-t0:.1f}s")
        print("  ALL    ", fmt(st))
        for k, v in by_window(tr).items():
            print(f"  {k:7s}", fmt(v))
