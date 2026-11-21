"""Parallel evaluation of configurations with an in-sample / out-of-sample split."""
import os, sys, json, time
from dataclasses import replace
from multiprocessing import Pool
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
import run as RUN
from engine import run as R, stats, htf_bias

OOS_FROM = 1767225600  # 2026-01-01 00:00 UTC


def _job(args):
    name, label, over = args
    over = dict(over)
    hmin = over.pop("htf_min", 0)
    hover = over.pop("htf_over", {})
    base = RUN.INSTR[name][3]
    cfg = replace(base, **over)
    P = RUN.prep(name)
    ext = None
    if hmin:
        ext = htf_bias(P, replace(base, **hover), hmin)
    tr = R(P, cfg, ext=ext)
    ins = [x for x in tr if x["t"] < OOS_FROM]
    oos = [x for x in tr if x["t"] >= OOS_FROM]
    res = {"name": name, "label": label, "over": over, "all": stats(tr), "is": stats(ins), "oos": stats(oos),
           "win": {}}
    for w, nm in ((1, "Lon"), (2, "AM"), (3, "PM")):
        res["win"][nm] = {"is": stats([x for x in ins if x["win"] == w]), "oos": stats([x for x in oos if x["win"] == w]),
                          "risk_med": float(np.median([x["risk"] for x in tr if x["win"] == w])) if any(x["win"] == w for x in tr) else 0.0}
    return res


def evaluate(jobs, procs=4):
    with Pool(procs) as p:
        return p.map(_job, jobs, chunksize=1)


def line(r, per_win=False):
    a, b = r["is"], r["oos"]
    f = lambda s: (f"n={s['n']:4d} WR={s['wr']:5.1f}% PF={s['pf']:4.2f} net={s['net']:+7.1f}" if s["n"] else "n=   0")
    out = f"{r['name']:6s} {r['label']:38s} IS: {f(a)} | OOS: {f(b)}"
    if per_win:
        for k, v in r["win"].items():
            out += f"\n        {k:4s} IS: {f(v['is'])} | OOS: {f(v['oos'])}"
    return out


if __name__ == "__main__":
    pass
