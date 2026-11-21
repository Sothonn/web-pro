"""Load HistData.com 1-minute bars and build the per-bar New York calendar
fields the engine needs (trading day, week, minute of day)."""
import os, glob, datetime as dt
import numpy as np
from zoneinfo import ZoneInfo

NY = ZoneInfo("America/New_York")


def load_hd(pair, hd_dir):
    """HistData.com ASCII M1 zips (time = EST without DST, i.e. UTC-5)."""
    import zipfile
    cache = os.path.join(hd_dir, f"{pair}.npz")
    zips = sorted(glob.glob(os.path.join(hd_dir, f"{pair}_*.zip")))
    if os.path.exists(cache) and os.path.getmtime(cache) > max(os.path.getmtime(f) for f in zips):
        z = np.load(cache)
        return {k: z[k] for k in z.files}
    ts, O, H, L, C = [], [], [], [], []
    for zf in zips:
        z = zipfile.ZipFile(zf)
        for nm in z.namelist():
            if not nm.endswith(".csv"):
                continue
            arr = np.genfromtxt(z.open(nm), delimiter=";", dtype=None, encoding="utf-8",
                                names=("dt", "o", "h", "l", "c", "v"))
            dts = arr["dt"].astype(str)
            # 'YYYYMMDD HHMMSS' -> epoch (as if UTC) then +5h
            y = np.array([int(s[0:4]) for s in dts]); mo = np.array([int(s[4:6]) for s in dts])
            d = np.array([int(s[6:8]) for s in dts]); hh = np.array([int(s[9:11]) for s in dts])
            mi = np.array([int(s[11:13]) for s in dts])
            days = (np.array([dt.date(a, b, c).toordinal() for a, b, c in zip(y, mo, d)]) - dt.date(1970, 1, 1).toordinal())
            t = days.astype(np.int64) * 86400 + hh * 3600 + mi * 60 + 5 * 3600
            ts.append(t); O.append(arr["o"]); H.append(arr["h"]); L.append(arr["l"]); C.append(arr["c"])
    t = np.concatenate(ts)
    order = np.argsort(t, kind="stable")
    t = t[order]
    uniq = np.r_[True, np.diff(t) != 0]
    d = {"t": t[uniq], "o": np.concatenate(O)[order][uniq].astype(float), "h": np.concatenate(H)[order][uniq].astype(float),
         "l": np.concatenate(L)[order][uniq].astype(float), "c": np.concatenate(C)[order][uniq].astype(float)}
    np.savez(cache, **d)
    return d


def calendar(t, day_start_hour, drop_break=False):
    """Per-bar New York fields.

    day_start_hour: hour (NY) at which the trading day starts (18 = CME, 17 = FX).
    drop_break: remove bars in the 17:00-18:00 NY maintenance hour and outside
                Sunday 18:00 - Friday 17:00 (CME futures hours) — used for the
                Nasdaq-100 CFD so it trades like NQ1!.
    Returns (keep_mask, fields dict)."""
    # vectorised NY conversion via per-day offsets
    days = (t // 86400)
    uniq = np.unique(days)
    off = {}
    for d in uniq:
        # offset of NY vs UTC at noon UTC of that day; DST switches at 2am NY on
        # Sundays, so handle by checking two points
        base = int(d) * 86400
        o1 = dt.datetime.fromtimestamp(base, NY).utcoffset().total_seconds()
        o2 = dt.datetime.fromtimestamp(base + 86399, NY).utcoffset().total_seconds()
        off[int(d)] = (o1, o2)
    offs = np.empty(len(t), dtype=np.int64)
    for d in uniq:
        m = days == d
        o1, o2 = off[int(d)]
        if o1 == o2:
            offs[m] = int(o1)
        else:
            idx = np.where(m)[0]
            offs[idx] = [int(dt.datetime.fromtimestamp(int(x), NY).utcoffset().total_seconds()) for x in t[idx]]
    lt = t + offs                                  # NY local time as epoch-like seconds
    lmin = (lt % 86400) // 60                      # minute of NY day
    ldays = lt // 86400                            # NY local date (days since epoch)
    wd = (ldays + 3) % 7                           # 0 = Monday (1970-01-01 was Thursday)
    # weekly close Friday 17:00 NY, weekly open Sunday at day_start_hour
    fri_late = (wd == 4) & (lmin >= 17 * 60)
    sat = wd == 5
    sun_early = (wd == 6) & (lmin < day_start_hour * 60)
    keep = ~(fri_late | sat | sun_early)
    if drop_break:
        brk = (lmin >= 17 * 60) & (lmin < 18 * 60)
        keep &= ~brk
    # trading day: local time shifted so the day starts at day_start_hour
    tday = (lt + (24 - day_start_hour) * 3600) // 86400
    twd = (tday + 3) % 7                           # weekday of the trading day
    week = tday - twd                              # Monday of the trading week
    f = {"lt": lt, "lmin": lmin, "wd": wd, "tday": tday, "week": week, "offs": offs}
    return keep, f
