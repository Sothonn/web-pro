"""Download HistData.com ASCII M1 bars (EST without DST) for pairs/periods.

Usage: python download_histdata.py data nsxusd,xauusd,eurusd 2024,2025,2026/1,2026/2,...
(complete years as YYYY, the current year month by month as YYYY/M)."""
import os, re, sys, time, urllib.request, urllib.parse

OUT = sys.argv[1]
PAIRS = sys.argv[2].split(",")
PERIODS = sys.argv[3].split(",")     # e.g. 2024,2025,2026/1,...
os.makedirs(OUT, exist_ok=True)
UA = "Mozilla/5.0 (X11; Linux x86_64)"

def get(url, data=None, ref=None):
    req = urllib.request.Request(url, data=data, headers={"User-Agent": UA, **({"Referer": ref} if ref else {})})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read(), r.headers.get("Content-Type", "")

for pair in PAIRS:
    for per in PERIODS:
        name = f"{pair}_{per.replace('/', '-')}.zip"
        out = os.path.join(OUT, name)
        if os.path.exists(out) and os.path.getsize(out) > 1000:
            continue
        page = f"https://www.histdata.com/download-free-forex-historical-data/?/ascii/1-minute-bar-quotes/{pair}/{per}"
        for attempt in range(4):
            try:
                html, _ = get(page)
                html = html.decode("utf-8", "replace")
                form = html[html.find('id="file_down"'):]
                form = form[:form.find("</form>")]
                fields = dict(re.findall(r'name="(\w+)" id="\w+" value="([^"]*)"', form))
                if "tk" not in fields:
                    print(pair, per, "no form (not available)", flush=True)
                    break
                body = urllib.parse.urlencode(fields).encode()
                data, ctype = get("https://www.histdata.com/get.php", body, page)
                if data[:2] != b"PK":
                    print(pair, per, "not a zip", ctype, data[:80], flush=True)
                    time.sleep(10)
                    continue
                open(out, "wb").write(data)
                print(pair, per, "ok", len(data), flush=True)
                break
            except Exception as e:
                print(pair, per, "error", e, flush=True)
                time.sleep(10)
        time.sleep(2)
print("DONE", flush=True)
