"""Python port of the ENGINE of pine/ict_silver_bullet_indicator.pine (1-minute chart).

Faithful to the Pine logic, section by section (numbers match the Pine comments).
Cfg() reproduces the v1 indicator defaults (before the presets). The options
marked NEW were added for the study; the ones the v2 presets use are in the Pine
script too (protected-extreme stop, R target capped at the DOL, key-level DOL,
swing-raid filter, shift displacement, spread). reproduce.py lists the presets.
"""
import math
from dataclasses import dataclass, field, replace
import numpy as np

K_DAY, K_WEEK, K_SESS, K_NWOG, K_HTF, K_SW = 0, 1, 2, 3, 4, 5
NAN = float("nan")


@dataclass
class Cfg:
    # instrument
    tick: float = 0.25
    is_fx: bool = False
    pip: float = 0.0           # 0 = auto (fx: tick*10)
    fw_pts: float = 10.0       # min framework, points (non-fx)
    fw_pips: float = 15.0      # min framework, pips (fx)
    # 1 windows (minutes of NY day, [start, end))
    use_lon: bool = True
    use_am: bool = True
    use_pm: bool = True
    win_lon: tuple = (180, 240)
    win_am: tuple = (600, 660)
    win_pm: tuple = (840, 900)
    # 2 liquidity
    use_daily: bool = True
    daily_keep: int = 5
    use_weekly: bool = True
    use_nwog: bool = True
    use_sess: bool = True
    use_on: bool = True
    sess_keep: int = 2
    use_swing: bool = True
    sw_len: int = 10
    swing_dol: bool = False
    use_htf_fvg: bool = True
    htf_fvg_tk: int = 1
    htf_keep: int = 5
    htf_arm: bool = False
    htf_narr: bool = True
    # 3 bias
    hold_bias: bool = True
    shift_type: str = "both"   # both / cisd / mss
    mss_len: int = 3
    raid_max: int = 60
    raid_reset: bool = True
    raid_close: bool = False
    reset_bias: bool = True
    use_htf: bool = False
    use_pd: bool = False
    pd_day: bool = False
    # 4 setup
    disp_mult: float = 1.0
    min_fvg_tk: int = 1
    fvg_all3: bool = True
    entry_mode: str = "edge"   # edge / ce / far
    replace_fvg: bool = True
    grace_bars: int = 0
    # 5 risk
    sl_mode: str = "c1"        # c1 / swing / far / c12 (NEW)
    sl_swing_lb: int = 10
    sl_buf_tk: int = 1
    tp_mode: str = "narr"      # narr / near / legacy / r / nearfw (NEW)
    tp_r: float = 2.0
    tp_off_tk: int = 0
    min_rr: float = 0.0
    fw_far: bool = True
    # 6 management
    max_per_win: int = 1
    max_per_day: int = 3
    use_flat: bool = True
    flat_min: int = 16 * 60
    both_sl: bool = True
    # ---- NEW options (off by default) ----
    spread: float = 0.0        # price units; chart = bid, longs buy at ask, shorts cover at ask
    swing_narr: bool = False   # engineered (swing) liquidity may be the narrative / setup DOL
    swing_narr_min_len: int = 0  # only swings confirmed with >= this strength (0 = sw_len)
    arm_swings: bool = True    # swing raids arm a shift (current behaviour)
    win_flat: tuple = None     # per-window time stop (minutes of NY day) e.g. (570, 720, 960)
    be_at_r: float = 0.0       # move stop to entry once price reaches this R (0 = off)
    max_shift_age: int = 0     # minutes: the bias must have been set/confirmed within this time (0 = off)
    shift_disp: bool = False   # shift candle must be a displacement candle (body >= disp_mult*ATR)
    min_fvg_atr: float = 0.0   # FVG size >= this x ATR(14)
    sweep_in_win: bool = False # a raid against the trade direction inside the window before the FVG
    max_risk_atr: float = 0.0  # skip if risk > this x ATR(14) (0 = off)
    tp_min_r: float = 0.0      # nearfw: nearest level must also be >= this R
    partial: float = 0.0       # fraction closed at TP1 (nearest liquidity) then BE, rest to DOL
    sl_min_atr: float = 0.0    # widen the stop so risk >= this x ATR(14) (0 = off)
    raid_min_age: int = 0      # swing raids arm a shift only if the swing is >= this many bars old
    shift_disp_mult: float = 0.0  # >0: shift candle body >= this x ATR (overrides disp_mult for shifts)
    narr_pick: str = "nearest" # nearest / key (prefer daily, weekly, NWOG, ON levels) / chain
    bias_mode: str = "auto"    # auto (raid + shift) / fvg (direction of the displacement FVG)
    sweep_lb: int = 0          # >0: a raid against the trade within this many bars before the FVG (any level, swings incl.)

    @property
    def min_fw(self):
        if self.is_fx:
            pip = self.pip if self.pip > 0 else self.tick * 10
            return self.fw_pips * pip
        return self.fw_pts


class Lv:
    __slots__ = ("price", "hi", "tag", "kind", "born", "day", "seq", "slen", "pbar")

    def __init__(s, price, hi, tag, kind, born, day, seq, slen=0, pbar=None):
        s.price = price; s.hi = hi; s.tag = tag; s.kind = kind
        s.born = born; s.day = day; s.seq = seq; s.slen = slen
        s.pbar = born if pbar is None else pbar


def rma(x, n):
    out = np.full(len(x), np.nan)
    if len(x) < n:
        return out
    out[n - 1] = np.mean(x[:n])
    a = 1.0 / n
    for i in range(n, len(x)):
        out[i] = out[i - 1] + a * (x[i] - out[i - 1])
    return out


def pivots(src, left, right, high=True):
    """ta.pivothigh / ta.pivotlow: value at bar i = src[i-right] when it is the
    extreme of src[i-right-left .. i]. Right side strict, left side non-strict."""
    n = len(src)
    out = np.full(n, np.nan)
    from numpy.lib.stride_tricks import sliding_window_view
    w = left + right + 1
    if n < w:
        return out
    win = sliding_window_view(src, w)          # win[k] = src[k .. k+w-1], pivot at k+left
    c = win[:, left]
    if high:
        lmax = win[:, :left].max(axis=1) if left else np.full(len(c), -np.inf)
        rmax = win[:, left + 1:].max(axis=1)
        ok = (c >= lmax) & (c > rmax)
    else:
        lmin = win[:, :left].min(axis=1) if left else np.full(len(c), np.inf)
        rmin = win[:, left + 1:].min(axis=1)
        ok = (c <= lmin) & (c < rmin)
    idx = np.arange(len(c)) + w - 1             # confirmation bar
    out[idx[ok]] = c[ok]
    return out


def htf_buckets(t, minutes):
    return t // (minutes * 60)


def htf_fvg_series(t, o, h, l, c, tick, minutes=15):
    """Per chart bar: FVG completed by the previous CLOSED HTF bar.
    Returns arrays dir, top, bot, key (bucket id of that HTF bar)."""
    b = htf_buckets(t, minutes)
    # build HTF bars
    starts = np.r_[0, np.where(np.diff(b) != 0)[0] + 1]
    ends = np.r_[starts[1:], len(t)]
    H = np.array([h[s:e].max() for s, e in zip(starts, ends)])
    L = np.array([l[s:e].min() for s, e in zip(starts, ends)])
    B = b[starts]
    m = len(starts)
    d = np.zeros(m, dtype=np.int8)
    top = np.full(m, np.nan)
    bot = np.full(m, np.nan)
    for k in range(2, m):
        if L[k] > H[k - 2]:
            d[k] = 1; top[k] = L[k]; bot[k] = H[k - 2]
        elif H[k] < L[k - 2]:
            d[k] = -1; top[k] = L[k - 2]; bot[k] = H[k]
    # chart bars in HTF bar k see HTF bar k-1
    hd = np.zeros(len(t), dtype=np.int8)
    ht = np.full(len(t), np.nan)
    hb = np.full(len(t), np.nan)
    hk = np.full(len(t), -1, dtype=np.int64)
    for k in range(1, m):
        s, e = starts[k], ends[k]
        hd[s:e] = d[k - 1]; ht[s:e] = top[k - 1]; hb[s:e] = bot[k - 1]; hk[s:e] = B[k - 1]
    return hd, ht, hb, hk


def htf_struct_series(t, h, l, c, minutes=60):
    """htfStruct() of the previous closed HTF bar: dir, legHi, legLo."""
    b = htf_buckets(t, minutes)
    starts = np.r_[0, np.where(np.diff(b) != 0)[0] + 1]
    ends = np.r_[starts[1:], len(t)]
    H = np.array([h[s:e].max() for s, e in zip(starts, ends)])
    L = np.array([l[s:e].min() for s, e in zip(starts, ends)])
    C = np.array([c[e - 1] for e in ends])
    m = len(starts)
    ph = pivots(H, 2, 2, True)
    pl = pivots(L, 2, 2, False)
    dirs = np.zeros(m); lh = np.full(m, np.nan); ll = np.full(m, np.nan)
    hiLvl = loLvl = lastPH = lastPL = legHi = legLo = NAN
    dr = 0
    for k in range(m):
        if not math.isnan(ph[k]):
            hiLvl = ph[k]; lastPH = ph[k]
        if not math.isnan(pl[k]):
            loLvl = pl[k]; lastPL = pl[k]
        if not math.isnan(hiLvl) and C[k] > hiLvl:
            dr = 1; hiLvl = NAN
            legLo = lastPL if not math.isnan(lastPL) else L[k]; legHi = H[k]
        if not math.isnan(loLvl) and C[k] < loLvl:
            dr = -1; loLvl = NAN
            legHi = lastPH if not math.isnan(lastPH) else H[k]; legLo = L[k]
        if dr == 1 and not math.isnan(legHi):
            legHi = max(legHi, H[k])
        if dr == -1 and not math.isnan(legLo):
            legLo = min(legLo, L[k])
        dirs[k] = dr; lh[k] = legHi; ll[k] = legLo
    hd = np.zeros(len(t)); hh = np.full(len(t), np.nan); hl = np.full(len(t), np.nan)
    for k in range(1, m):
        s, e = starts[k], ends[k]
        hd[s:e] = dirs[k - 1]; hh[s:e] = lh[k - 1]; hl[s:e] = ll[k - 1]
    return hd, hh, hl


class Prep:
    """Per-bar series that do not depend on most settings (cached per instrument)."""

    def __init__(s, d, cal, cfg_tick):
        s.t = d["t"]; s.o = d["o"]; s.h = d["h"]; s.l = d["l"]; s.c = d["c"]
        s.n = len(s.t)
        s.lmin = cal["lmin"]; s.tday = cal["tday"]; s.week = cal["week"]; s.wd = cal["wd"]
        s.lt = cal["lt"]
        o, h, l, c = s.o, s.h, s.l, s.c
        pc = np.r_[c[0], c[:-1]]
        tr = np.maximum(h - l, np.maximum(np.abs(h - pc), np.abs(l - pc)))
        tr[0] = h[0] - l[0]
        s.atr = rma(tr, 14)
        s.newDay = np.r_[True, s.tday[1:] != s.tday[:-1]]
        s.newWeek = np.r_[True, s.week[1:] != s.week[:-1]]
        s.cache = {}

    def piv(s, n, high):
        k = ("piv", n, high)
        if k not in s.cache:
            s.cache[k] = pivots(s.h if high else s.l, n, n, high)
        return s.cache[k]

    def htf_fvg(s, tick, minutes=15):
        k = ("hfvg", minutes)
        if k not in s.cache:
            s.cache[k] = htf_fvg_series(s.t, s.o, s.h, s.l, s.c, tick, minutes)
        return s.cache[k]

    def htf_struct(s, minutes=60):
        k = ("hst", minutes)
        if k not in s.cache:
            s.cache[k] = htf_struct_series(s.t, s.h, s.l, s.c, minutes)
        return s.cache[k]

    def roll(s, n, high):
        k = ("roll", n, high)
        if k not in s.cache:
            from numpy.lib.stride_tricks import sliding_window_view
            src = s.h if high else s.l
            out = np.full(s.n, np.nan)
            w = sliding_window_view(src, n)
            out[n - 1:] = w.max(axis=1) if high else w.min(axis=1)
            s.cache[k] = out
        return s.cache[k]


def in_ses(lmin, a, b):
    """session [a, b) in minutes of NY day; b <= a means it crosses midnight."""
    if b > a:
        return (lmin >= a) & (lmin < b)
    return (lmin >= a) | (lmin < b)


def run(P, cfg, collect=False, t_from=None, t_to=None, log=None, log_from=0, log_to=0, ext=None, rec=None):
    """Run the engine over all bars of P. Returns list of trade dicts."""
    t, o, h, l, c = P.t, P.o, P.h, P.l, P.c
    n = P.n
    tick = cfg.tick
    minFw = cfg.min_fw
    lmin = P.lmin
    atr = P.atr

    # windows
    win = np.zeros(n, dtype=np.int8)
    if cfg.use_pm:
        win[in_ses(lmin, *cfg.win_pm)] = 3
    if cfg.use_am:
        win[in_ses(lmin, *cfg.win_am)] = 2
    if cfg.use_lon:
        win[in_ses(lmin, *cfg.win_lon)] = 1
    win_prev = np.r_[0, win[:-1]]
    winStart = (win != 0) & (win != win_prev)
    w1 = np.r_[0, win[:-1]]; w2 = np.r_[0, 0, win[:-2]]
    all3 = (w1 == win) & (w2 == win)

    inAsia = in_ses(lmin, 20 * 60, 0)
    inLdn = in_ses(lmin, 2 * 60, 5 * 60)
    inNyAm = in_ses(lmin, 9 * 60 + 30, 12 * 60)
    inNyPm = in_ses(lmin, 13 * 60 + 30, 16 * 60)
    inOn = in_ses(lmin, 18 * 60, 9 * 60 + 30)

    swPH = P.piv(cfg.sw_len, True); swPL = P.piv(cfg.sw_len, False)
    msPH = P.piv(cfg.mss_len, True); msPL = P.piv(cfg.mss_len, False)
    loN = P.roll(cfg.sl_swing_lb, False); hiN = P.roll(cfg.sl_swing_lb, True)

    body1 = np.r_[0.0, (c - o)[:-1]]
    atr2 = np.r_[np.nan, np.nan, atr[:-2]]
    h2 = np.r_[np.nan, np.nan, h[:-2]]; l2 = np.r_[np.nan, np.nan, l[:-2]]
    gapU = l - h2; gapD = l2 - h
    a2 = np.nan_to_num(atr2, nan=0.0)
    bullF = (l > h2) & (np.round(gapU / tick) >= cfg.min_fvg_tk) & (body1 > 0) & (body1 >= cfg.disp_mult * a2)
    bearF = (h < l2) & (np.round(gapD / tick) >= cfg.min_fvg_tk) & (body1 < 0) & (-body1 >= cfg.disp_mult * a2)
    if cfg.min_fvg_atr > 0:
        bullF &= gapU >= cfg.min_fvg_atr * a2
        bearF &= gapD >= cfg.min_fvg_atr * a2

    hfD, hfTop, hfBot, hfK = P.htf_fvg(tick)
    htfDir, drHi, drLo = P.htf_struct(60) if (cfg.use_htf or cfg.use_pd) else (None, None, None)

    newDay = P.newDay; newWeek = P.newWeek

    # bar close time (1m) and flat time
    tclose = t + 60
    lt = P.lt
    offs = lt - t  # NY offset seconds

    # ---------------- state ----------------
    pool = []
    seq = 0
    dayNum = 0
    dHi = dLo = NAN
    wHi = wLo = NAN
    sess = {k: [False, NAN, NAN] for k in ("Asia", "Lon", "NYAM", "NYPM", "ON")}
    bias = 0
    biasT = -1
    ssArmed = bsArmed = False
    ssBar = bsBar = -1
    ssLow = bsHigh = NAN
    cisdUp = cisdDn = NAN
    narrDir = 0; narrPx = NAN; narrTag = ""
    protPx = NAN
    lastHfK = -2
    lastDir = 0
    dnRunOpen = upRunOpen = NAN
    msHi = msLo = NAN
    msHiBroken = msLoBroken = True
    tradesToday = 0
    tradesWin = 0
    T = None        # dict
    trades = []
    winRaidDn = winRaidUp = False   # NEW sweep-in-window tracking (sell-side / buy-side raided in this window)
    curWin = 0
    lastSsRaidBar = lastBsRaidBar = -10**9

    def add_level(px, hi, tag, kind, slen=0, pbar=None):
        nonlocal seq
        if px == px:
            pool.append(Lv(px, hi, tag, kind, i, dayNum, seq, slen, pbar))
            seq += 1

    def find_dol(dr, fromPx, minDist, withSw, sideOnly, withHtf, swMin=0):
        best = NAN; tag = ""
        for lv in pool:
            dist = (lv.price - fromPx) * dr
            if lv.kind == K_SW:
                if not withSw or lv.slen < swMin:
                    continue
            if lv.kind == K_HTF and not withHtf:
                continue
            if sideOnly and lv.hi != (dr == 1):
                continue
            if dist > 0 and dist >= minDist:
                if best != best or dist < (best - fromPx) * dr:
                    best = lv.price; tag = lv.tag
        return best, tag

    import datetime as _dt
    from zoneinfo import ZoneInfo as _ZI
    _NY = _ZI("America/New_York")
    def LOG(msg):
        if log is not None and log_from <= t[i] < log_to:
            log.append(_dt.datetime.fromtimestamp(int(t[i]), _NY).strftime("%m-%d %H:%M ") + msg)
    def find_narr(dr, fromPx, swMin):
        if cfg.narr_pick == "key":
            best = NAN; tag = ""
            for lv in pool:
                if lv.kind in (K_DAY, K_WEEK, K_NWOG) or (lv.kind == K_SESS and lv.tag.startswith("ON")):
                    if lv.hi != (dr == 1):
                        continue
                    dist = (lv.price - fromPx) * dr
                    if dist > 0 and dist >= minFw and (best != best or dist < (best - fromPx) * dr):
                        best = lv.price; tag = lv.tag
            if best == best:
                return best, tag
        return find_dol(dr, fromPx, minFw, cfg.swing_narr, True, cfg.htf_narr, swMin)

    t0 = t_from if t_from is not None else -1
    t1 = t_to if t_to is not None else 1 << 62

    for i in range(n):
        hi_ = h[i]; lo_ = l[i]; cl = c[i]; op = o[i]
        levels_added = False
        # ── 1. day / week roll-over
        if newDay[i]:
            dayNum += 1
            tradesToday = 0
            if cfg.reset_bias:
                bias = 0
                ssArmed = bsArmed = False
                narrDir = 0; narrPx = NAN; narrTag = ""
                protPx = NAN
            if cfg.use_daily and dHi == dHi:
                for lv in pool:
                    if lv.kind == K_DAY:
                        lv.tag = "ODH" if lv.hi else "ODL"
                add_level(dHi, True, "PDH", K_DAY)
                add_level(dLo, False, "PDL", K_DAY)
            dHi = hi_; dLo = lo_
        else:
            if dHi != dHi or hi_ > dHi:
                dHi = hi_
            if dLo != dLo or lo_ < dLo:
                dLo = lo_
        if newWeek[i]:
            if cfg.use_weekly and wHi == wHi:
                for lv in pool:
                    if lv.kind == K_WEEK:
                        lv.tag = "OWH" if lv.hi else "OWL"
                add_level(wHi, True, "PWH", K_WEEK)
                add_level(wLo, False, "PWL", K_WEEK)
            if cfg.use_nwog and i > 0:
                gHi = max(op, c[i - 1]); gLo = min(op, c[i - 1])
                if gHi - gLo >= tick:
                    add_level(gHi, gHi > cl, "NWOG H", K_NWOG)
                    add_level(gLo, gLo > cl, "NWOG L", K_NWOG)
            wHi = hi_; wLo = lo_
        else:
            if wHi != wHi or hi_ > wHi:
                wHi = hi_
            if wLo != wLo or lo_ < wLo:
                wLo = lo_
        if winStart[i]:
            tradesWin = 0
            winRaidDn = winRaidUp = False
        curWin = win[i]

        # ── 2. sessions
        for name, ins in (("Asia", inAsia[i]), ("Lon", inLdn[i]), ("NYAM", inNyAm[i]), ("NYPM", inNyPm[i]), ("ON", inOn[i])):
            s = sess[name]
            if ins:
                if not s[0]:
                    s[0] = True; s[1] = hi_; s[2] = lo_
                else:
                    if hi_ > s[1]: s[1] = hi_
                    if lo_ < s[2]: s[2] = lo_
            elif s[0]:
                s[0] = False
                if cfg.use_sess and (name != "ON" or cfg.use_on):
                    add_level(s[1], True, name + " H", K_SESS)
                    add_level(s[2], False, name + " L", K_SESS)

        # ── 3. swings & structure swings
        if cfg.use_swing and swPH[i] == swPH[i]:
            add_level(swPH[i], True, "BSL", K_SW, cfg.sw_len, i - cfg.sw_len); levels_added = True
        if cfg.use_swing and swPL[i] == swPL[i]:
            add_level(swPL[i], False, "SSL", K_SW, cfg.sw_len, i - cfg.sw_len); levels_added = True
        if msPH[i] == msPH[i]:
            msHi = msPH[i]; msHiBroken = False
        if msPL[i] == msPL[i]:
            msLo = msPL[i]; msLoBroken = False

        # ── 3b. HTF FVG
        if cfg.use_htf_fvg and hfK[i] >= 0 and hfK[i] != lastHfK:
            lastHfK = hfK[i]
            if hfD[i] != 0 and round((hfTop[i] - hfBot[i]) / tick) >= cfg.htf_fvg_tk:
                add_level(hfTop[i] if hfD[i] == 1 else hfBot[i], hfD[i] == -1, "15m FVG", K_HTF)
                levels_added = True

        # ── 4. candle runs (CISD)
        if cl < op:
            if lastDir != -1:
                dnRunOpen = op
            lastDir = -1
        elif cl > op:
            if lastDir != 1:
                upRunOpen = op
            lastDir = 1

        # ── 5. raids
        bsRaid = ssRaid = False
        hits_any_ss = hits_any_bs = False
        bsKind = ssKind = 99
        bsName = ssName_ = ""
        if pool:
            keep = []
            hits = []
            for lv in pool:
                fresh = lv.kind == K_NWOG and lv.born == i
                hit = (not fresh) and (hi_ > lv.price if lv.hi else lo_ < lv.price)
                if hit:
                    hits.append(lv)
                else:
                    keep.append(lv)
            if hits:
                hits_any_bs = any(x.hi for x in hits)
                hits_any_ss = any(not x.hi for x in hits)
                # Pine loops newest -> oldest; lowest kind wins, first found on ties
                for lv in sorted(hits, key=lambda x: -x.seq):
                    rejected = cl < lv.price if lv.hi else cl > lv.price
                    armable = (lv.kind != K_HTF or cfg.htf_arm) and (lv.kind != K_SW or (cfg.arm_swings and i - lv.pbar >= cfg.raid_min_age))
                    if armable and (not cfg.raid_close or rejected):
                        if lv.hi and lv.kind < bsKind:
                            bsRaid = True; bsKind = lv.kind; bsName = lv.tag
                        elif (not lv.hi) and lv.kind < ssKind:
                            ssRaid = True; ssKind = lv.kind; ssName_ = lv.tag
                pool = keep
                if log is not None:
                    LOG("raid " + ", ".join(f"{x.tag}@{x.price:.2f}" for x in hits) + f"  (armBS={bsRaid} armSS={ssRaid})")
        if hits_any_ss:
            lastSsRaidBar = i
        if hits_any_bs:
            lastBsRaidBar = i
        if curWin != 0:
            if ssRaid:
                winRaidDn = True
            if bsRaid:
                winRaidUp = True

        # ── 6a. narrative DOL reached / protected extreme broken
        if narrDir != 0:
            dolHit = hi_ > narrPx if narrDir == 1 else lo_ < narrPx
            broken = cfg.hold_bias and protPx == protPx and (cl < protPx if narrDir == 1 else cl > protPx)
            if broken:
                bias = 0; protPx = NAN
                LOG("bias -> NEUTRAL (close beyond protected)")
            if dolHit and not broken:
                LOG(f"narrative DOL reached {narrTag} {narrPx:.2f}")
            nxt = NAN
            if dolHit and not broken and cfg.narr_pick == "chain":
                nxt, ntg = find_dol(narrDir, cl, minFw, cfg.swing_narr, True, cfg.htf_narr,
                                    cfg.swing_narr_min_len if cfg.swing_narr_min_len > 0 else cfg.sw_len)
            if nxt == nxt:
                narrPx = nxt; narrTag = ntg
                LOG(f"next narrative DOL {ntg} {nxt:.2f}")
            elif broken or dolHit:
                narrDir = 0; narrPx = NAN; narrTag = ""

        # ── 6b. arm / shift
        holdUp = cfg.hold_bias and narrDir == 1
        holdDn = cfg.hold_bias and narrDir == -1
        armSs = ssRaid and not holdDn
        armBs = bsRaid and not holdUp
        if armSs:
            ssArmed = True; ssBar = i; ssLow = lo_; cisdUp = dnRunOpen
        elif ssArmed and lo_ < ssLow:
            ssLow = lo_; cisdUp = dnRunOpen
            if cfg.raid_reset:
                ssBar = i
        if armBs:
            bsArmed = True; bsBar = i; bsHigh = hi_; cisdDn = upRunOpen
        elif bsArmed and hi_ > bsHigh:
            bsHigh = hi_; cisdDn = upRunOpen
            if cfg.raid_reset:
                bsBar = i
        if ssArmed and i - ssBar > cfg.raid_max:
            ssArmed = False
        if bsArmed and i - bsBar > cfg.raid_max:
            bsArmed = False
        wantC = cfg.shift_type != "mss"
        wantM = cfg.shift_type != "cisd"
        cisdBull = ssArmed and wantC and cisdUp == cisdUp and cl > cisdUp
        mssBull = ssArmed and wantM and msHi == msHi and (not msHiBroken) and cl > msHi
        cisdBear = bsArmed and wantC and cisdDn == cisdDn and cl < cisdDn
        mssBear = bsArmed and wantM and msLo == msLo and (not msLoBroken) and cl < msLo
        upShift = cisdBull or mssBull
        dnShift = cisdBear or mssBear
        if cfg.shift_disp:
            bd = cl - op
            a = atr[i - 1] if i > 0 and atr[i - 1] == atr[i - 1] else 0.0
            km = cfg.shift_disp_mult if cfg.shift_disp_mult > 0 else cfg.disp_mult
            if upShift and not (bd > 0 and bd >= km * a):
                upShift = False
            if dnShift and not (bd < 0 and -bd >= km * a):
                dnShift = False
        if upShift and dnShift:
            if ssBar >= bsBar:
                dnShift = False
            else:
                upShift = False
        swMinN = cfg.swing_narr_min_len if cfg.swing_narr_min_len > 0 else cfg.sw_len
        if upShift:
            reUp = holdUp
            bias = 1; biasT = i; protPx = ssLow
            if not reUp:
                p, tg = find_narr(1, cl, swMinN)
                narrDir = 0 if p != p else 1; narrPx = p; narrTag = tg
            ssArmed = bsArmed = False
            LOG(f"SHIFT UP ({'CISD' if cisdBull else 'MSS'}) re={reUp} bias=+1 prot={protPx:.2f} narr={narrTag} {narrPx:.2f}")
        if dnShift:
            reDn = holdDn
            bias = -1; biasT = i; protPx = bsHigh
            if not reDn:
                p, tg = find_narr(-1, cl, swMinN)
                narrDir = 0 if p != p else -1; narrPx = p; narrTag = tg
            ssArmed = bsArmed = False
            LOG(f"SHIFT DOWN ({'CISD' if cisdBear else 'MSS'}) re={reDn} bias=-1 prot={protPx:.2f} narr={narrTag} {narrPx:.2f}")
        if msHi == msHi and cl > msHi:
            msHiBroken = True
        if msLo == msLo and cl < msLo:
            msLoBroken = True

        if rec is not None:
            rec["bias"][i] = bias; rec["narrDir"][i] = narrDir; rec["narrPx"][i] = narrPx
            rec["protPx"][i] = protPx; rec["narrTag"][i] = narrTag; rec["biasT"][i] = t[biasT] if biasT >= 0 else -1
        if ext is not None:
            k = ext["idx"][i]
            if k >= 0:
                bias = int(ext["bias"][k]); narrDir = int(ext["narrDir"][k]); narrPx = ext["narrPx"][k]
                protPx = ext["protPx"][k]; narrTag = ext["narrTag"][k]
                bt = ext["biasT"][k]
                biasT = int(np.searchsorted(t, bt)) if bt >= 0 else -1
            else:
                bias = 0; narrDir = 0; narrPx = NAN; protPx = NAN; narrTag = ""
        # ── 7. pending order
        filledNow = False
        if T is not None and T["st"] == 1:
            if win[i] != T["win"]:
                T["out"] += 1
            sp = cfg.spread
            dr = T["dir"]
            # chart = bid. long limit fills when ask <= entry (bid <= entry - spread);
            # short limit fills when bid >= entry.
            touched = (lo_ <= T["entry"] - sp) if dr == 1 else (hi_ >= T["entry"])
            tgt = min(T["tp"], T["dol"]) if dr == 1 else max(T["tp"], T["dol"])
            tgtHit = hi_ >= tgt if dr == 1 else lo_ <= tgt
            biasChg = (bias != dr) if cfg.bias_mode == "auto" else False
            why = ""
            if win[i] != T["win"] and T["out"] > cfg.grace_bars:
                why = "window"
            elif tgtHit:
                why = "target"
            elif biasChg:
                why = "bias"
            if why:
                T = None
            elif touched:
                T["st"] = 2
                T["fill_i"] = i
                ft = flat_ts(lt[i], cfg.flat_min) - offs[i]
                if cfg.win_flat is not None:
                    wf = cfg.win_flat[T["win"] - 1]
                    ft = min(ft, flat_ts(lt[i], wf) - offs[i])
                T["flatT"] = ft
                tradesToday += 1
                tradesWin += 1
                filledNow = True

        # ── 8. open trade
        if T is not None and T["st"] == 2:
            dr = T["dir"]; sp = cfg.spread
            sl = T["sl"]; tp = T["tp"]
            # long: stop when bid <= sl, target when bid >= tp
            # short: stop when ask >= sl (bid >= sl - spread), target when ask <= tp (bid <= tp - spread)
            if dr == 1:
                hitSL = lo_ <= sl
                hitTP = (not filledNow) and hi_ >= tp
            else:
                hitSL = hi_ >= sl - sp
                hitTP = (not filledNow) and lo_ <= tp - sp
            # partial: TP1
            if cfg.partial > 0 and not T["p1"] and not filledNow:
                tp1 = T["tp1"]
                hit1 = (hi_ >= tp1) if dr == 1 else (lo_ <= tp1 - sp)
                if hit1 and not hitSL:
                    T["p1"] = True
                    T["realized"] += cfg.partial * (tp1 - T["entry"]) * dr / T["risk"]
                    T["sl"] = T["entry"] + (0 if dr == 1 else 0)
                    hitSL = False
            timeUp = cfg.use_flat and tclose[i] >= T["flatT"]
            reason = ""
            if hitSL and hitTP:
                reason = "SL" if cfg.both_sl else "TP"
            elif hitSL:
                reason = "SL"
            elif hitTP:
                reason = "TP"
            elif timeUp:
                reason = "Time"
            if reason:
                if reason == "SL":
                    px = T["sl"]
                elif reason == "TP":
                    px = T["tp"]
                else:
                    px = cl if dr == 1 else cl + sp
                rest = 1.0 - (cfg.partial if T["p1"] else 0.0)
                r = T["realized"] + rest * dr * (px - T["entry"]) / T["risk"]
                if T["t_set"] >= t0 and T["t_set"] < t1:
                    trades.append({"t": int(t[T["set_i"]]), "fill": int(t[T["fill_i"]]), "exit": int(t[i]),
                                   "dir": dr, "win": T["win"], "r": r, "why": reason,
                                   "entry": T["entry"], "sl0": T["sl0"], "tp": T["tp"], "dol": T["dol"],
                                   "tag": T["tag"], "risk": T["risk"]})
                T = None
            elif cfg.be_at_r > 0 and not T.get("be"):
                fav = (hi_ - T["entry"]) if dr == 1 else (T["entry"] - (lo_ + sp))
                if fav >= cfg.be_at_r * T["risk"]:
                    T["sl"] = T["entry"]; T["be"] = True

        # ── 9. new setup
        fDir = 1 if bullF[i] else (-1 if bearF[i] else 0)
        wantDir = fDir if cfg.bias_mode == "fvg" else bias
        if fDir != 0 and fDir == wantDir and win[i] != 0 and (not cfg.fvg_all3 or all3[i]) \
                and (T is None or (T["st"] == 1 and cfg.replace_fvg)) \
                and tradesWin < cfg.max_per_win and tradesToday < cfg.max_per_day:
            ok = True
            if cfg.use_htf and not (htfDir[i] == fDir):
                ok = False
            if ok and cfg.max_shift_age > 0 and (biasT < 0 or i - biasT > cfg.max_shift_age):
                ok = False
            if ok and cfg.sweep_in_win and not (winRaidDn if fDir == 1 else winRaidUp):
                ok = False
            if ok and cfg.sweep_lb > 0 and i - (lastSsRaidBar if fDir == 1 else lastBsRaidBar) > cfg.sweep_lb:
                ok = False
            if ok:
                if fDir == 1:
                    fTop = lo_; fBot = h[i - 2]
                else:
                    fTop = l[i - 2]; fBot = hi_
                if cfg.entry_mode == "edge":
                    ent = fTop if fDir == 1 else fBot
                elif cfg.entry_mode == "ce":
                    ent = round(((fTop + fBot) / 2) / tick) * tick
                else:
                    ent = fBot if fDir == 1 else fTop
                buf = cfg.sl_buf_tk * tick
                if cfg.sl_mode == "c1":
                    sl = l[i - 2] - buf if fDir == 1 else h[i - 2] + buf
                elif cfg.sl_mode == "c12":
                    sl = min(l[i - 2], l[i - 1]) - buf if fDir == 1 else max(h[i - 2], h[i - 1]) + buf
                elif cfg.sl_mode == "swing":
                    sl = loN[i] - buf if fDir == 1 else hiN[i] + buf
                elif cfg.sl_mode == "prot" and protPx == protPx and (protPx - ent) * fDir < 0:
                    sl = protPx - buf if fDir == 1 else protPx + buf
                elif cfg.sl_mode == "prot":
                    sl = l[i - 2] - buf if fDir == 1 else h[i - 2] + buf
                else:
                    sl = fBot - buf if fDir == 1 else fTop + buf
                if cfg.sl_min_atr > 0 and atr[i] == atr[i]:
                    need = cfg.sl_min_atr * atr[i]
                    if (ent - sl) * fDir < need:
                        sl = ent - fDir * need
                if fDir == -1:
                    sl += cfg.spread  # short stop is hit by the ask
                risk = (ent - sl) * fDir
                newTp = cfg.tp_mode in ("narr", "near", "nearfw", "rcap")
                farE = fBot if fDir == 1 else fTop
                fwFrom = farE if cfg.fw_far else ent
                fwSrch = 0.0 if cfg.fw_far else minFw
                swMin = cfg.swing_narr_min_len if cfg.swing_narr_min_len > 0 else cfg.sw_len
                if newTp and narrDir == fDir and cfg.bias_mode == "auto":
                    dol = narrPx; tag = narrTag
                else:
                    dol, tag = find_dol(fDir, ent, fwSrch, cfg.swing_narr if newTp else cfg.swing_dol,
                                        newTp, (not newTp) or cfg.htf_narr, swMin if newTp else 0)
                fwOK = dol == dol and (dol - ent) * fDir > 0 and (dol - fwFrom) * fDir >= minFw
                tpLvl = dol
                if fwOK and cfg.tp_mode == "near":
                    q, qt = find_dol(fDir, ent, fwSrch, True, True, True)
                    if q == q and (q - dol) * fDir < 0:
                        tpLvl = q; tag = qt
                if fwOK and cfg.tp_mode == "nearfw":
                    # nearest liquidity (swings incl.) that is itself >= framework from the far edge
                    # (and >= tp_min_r), capped at the DOL
                    lim = max(minFw - (ent - farE) * fDir, cfg.tp_min_r * risk if risk > 0 else 0.0)
                    q, qt = find_dol(fDir, ent, max(lim, 0.0), True, True, True)
                    if q == q and (q - dol) * fDir < 0:
                        tpLvl = q; tag = qt
                tp = NAN
                if fwOK:
                    if cfg.tp_mode == "r":
                        tp = round((ent + fDir * cfg.tp_r * risk) / tick) * tick
                    elif cfg.tp_mode == "rcap":
                        tp = ent + fDir * cfg.tp_r * risk
                        if (tp - tpLvl) * fDir > 0:
                            tp = tpLvl
                    else:
                        tp = tpLvl - fDir * cfg.tp_off_tk * tick
                rr = (tp - ent) * fDir / risk if risk > 0 and tp == tp else NAN
                pdOK = True
                if cfg.use_pd:
                    mid = (dHi + dLo) / 2 if cfg.pd_day else (drHi[i] + drLo[i]) / 2
                    pdOK = mid == mid and (ent <= mid if fDir == 1 else ent >= mid)
                if cfg.max_risk_atr > 0 and risk > cfg.max_risk_atr * atr[i]:
                    pdOK = False
                if risk > 0 and rr == rr and rr > 0 and rr >= cfg.min_rr and pdOK:
                    tp1 = NAN
                    if cfg.partial > 0:
                        q, qt = find_dol(fDir, ent, max(cfg.tp_min_r * risk, 0.0), True, True, True)
                        tp1 = q if (q == q and (q - tp) * fDir < 0) else ent + fDir * 1.0 * risk
                    LOG(f"SETUP {'LONG' if fDir==1 else 'SHORT'} entry={ent:.2f} sl={sl:.2f} tp={tp:.2f} dol={tag}")
                    T = {"st": 1, "dir": fDir, "win": int(win[i]), "entry": ent, "sl": sl, "sl0": sl, "tp": tp,
                         "dol": dol, "tag": tag, "risk": risk, "out": 0, "set_i": i, "t_set": int(t[i]),
                         "fill_i": -1, "flatT": 0, "p1": False, "realized": 0.0, "tp1": tp1}

        # ── 11. expire levels
        if newDay[i] or levels_added:
            nSw = nHf = 0
            keep = []
            for lv in reversed(pool):
                kp = cfg.daily_keep if lv.kind == K_DAY else 10 if lv.kind == K_WEEK else 20 if lv.kind == K_NWOG else cfg.htf_keep if lv.kind == K_HTF else cfg.sess_keep
                tooMany = False
                if lv.kind == K_SW:
                    nSw += 1; tooMany = nSw > 40
                elif lv.kind == K_HTF:
                    nHf += 1; tooMany = nHf > 40
                if not (dayNum - lv.day >= kp or tooMany):
                    keep.append(lv)
            keep.reverse()
            pool = keep
    return trades


def flat_ts(lt_i, flat_min):
    """Next flat time (NY local seconds) strictly after local bar time lt_i."""
    day0 = (lt_i // 86400) * 86400
    ft = day0 + flat_min * 60
    return ft if ft > lt_i else ft + 86400


def stats(trades):
    n = len(trades)
    if n == 0:
        return {"n": 0, "wr": float("nan"), "pf": float("nan"), "net": 0.0, "avg": float("nan"), "dd": 0.0, "w": 0, "l": 0}
    r = np.array([x["r"] for x in trades])
    w = int((r > 0).sum()); lo = int((r < 0).sum())
    gw = r[r > 0].sum(); gl = -r[r < 0].sum()
    eq = np.cumsum(r)
    dd = float((np.maximum.accumulate(np.r_[0, eq]) - np.r_[0, eq]).max())
    return {"n": n, "w": w, "l": lo, "wr": 100.0 * w / n, "pf": gw / gl if gl > 0 else float("inf"),
            "net": float(r.sum()), "avg": float(r.mean()), "dd": dd}


class Agg:
    """HTF bars aggregated from a 1m Prep (bucket = clock-aligned `minutes`)."""
    def __init__(s, P, minutes):
        b = P.t // (minutes * 60)
        starts = np.r_[0, np.where(np.diff(b) != 0)[0] + 1]
        ends = np.r_[starts[1:], P.n]
        s.minutes = minutes
        s.t = b[starts] * minutes * 60
        s.o = P.o[starts]
        s.h = np.maximum.reduceat(P.h, starts)
        s.l = np.minimum.reduceat(P.l, starts)
        s.c = P.c[ends - 1]
        s.n = len(starts)
        s.lmin = ((P.lt[starts] - P.t[starts] + s.t) % 86400) // 60
        s.tday = P.tday[starts]; s.week = P.week[starts]; s.wd = P.wd[starts]
        s.lt = s.t + (P.lt[starts] - P.t[starts])
        o, h, l, c = s.o, s.h, s.l, s.c
        pc = np.r_[c[0], c[:-1]]
        tr = np.maximum(h - l, np.maximum(np.abs(h - pc), np.abs(l - pc)))
        s.atr = rma(tr, 14)
        s.newDay = np.r_[True, s.tday[1:] != s.tday[:-1]]
        s.newWeek = np.r_[True, s.week[1:] != s.week[:-1]]
        s.cache = {}
    piv = Prep.piv
    htf_fvg = Prep.htf_fvg
    htf_struct = Prep.htf_struct
    roll = Prep.roll


def htf_bias(P, cfg_htf, minutes, cache={}):
    """Run the bias engine on HTF bars; return ext dict mapped to the 1m bars of P."""
    key = (id(P), minutes, repr(cfg_htf))
    if key in cache:
        return cache[key]
    A = P.cache.get(("agg", minutes))
    if A is None:
        A = Agg(P, minutes)
        P.cache[("agg", minutes)] = A
    n = A.n
    rec = {"bias": np.zeros(n, dtype=np.int8), "narrDir": np.zeros(n, dtype=np.int8), "narrPx": np.full(n, np.nan),
           "protPx": np.full(n, np.nan), "narrTag": np.empty(n, dtype=object), "biasT": np.full(n, -1, dtype=np.int64)}
    run(A, cfg_htf, rec=rec)
    # HTF bar k is usable by 1m bar j when A.t[k] + minutes*60 <= P.t[j] + 60
    close_t = A.t + minutes * 60
    idx = np.searchsorted(close_t, P.t + 60, side="right") - 1
    rec["idx"] = idx
    cache[key] = rec
    return rec
