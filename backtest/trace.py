import sys, run, datetime as dt
from zoneinfo import ZoneInfo
from engine import run as R
from dataclasses import replace
NY = ZoneInfo("America/New_York")
def trace(name, day, frm="00:00", to="23:59", cfg=None, prev_evening=True, filt=None):
    P = run.prep(name)
    d = dt.date.fromisoformat(day)
    a = dt.datetime.combine(d - dt.timedelta(days=1 if prev_evening else 0), dt.time(17, 0) if prev_evening else dt.time.fromisoformat(frm), NY)
    b = dt.datetime.combine(d, dt.time.fromisoformat(to), NY)
    log = []
    R(P, cfg or run.INSTR[name][3], log=log, log_from=int(a.timestamp()), log_to=int(b.timestamp()))
    for line in log:
        if filt is None or any(k in line for k in filt):
            print(line)
if __name__ == "__main__":
    trace(sys.argv[1], sys.argv[2], to=sys.argv[3] if len(sys.argv) > 3 else "16:00",
          filt=sys.argv[4].split(",") if len(sys.argv) > 4 else None)
