"""Download only missing, reachable JP unit icons. Run manually from the repo root."""
import argparse
import subprocess
import json
from pathlib import Path
import time

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--check", action="store_true", help="不足画像を表示するだけで通信・保存しない")
args = parser.parse_args()
folder = Path("public/icons")
needed = set()
for unit in json.loads(Path("src/characters.json").read_text(encoding="utf-8")):
    if unit["icon"]:
        continue
    base = int(unit["id"])
    needed.add(base + 30)
    if unit["initialRarity"] < 3:
        needed.add(base + 10)
    if unit["star6"]["available"]:
        needed.add(base + 60)

pending = [n for n in sorted(needed) if not (folder / f"{n}.webp").exists()]
print(f"Required {len(needed)}, missing {len(pending)}", flush=True)
if args.check:
    for number in pending:
        print(folder / f"{number}.webp")
    raise SystemExit(0)
if pending:
    folder.mkdir(parents=True, exist_ok=True)
failed = []
last = 0
for index, number in enumerate(pending, 1):
    time.sleep(max(0, last + 0.5 - time.monotonic()))
    last = time.monotonic()
    result = subprocess.run([
        "curl", "-q", "-fsS", "--max-time", "12",
        f"https://redive.estertion.win/icon/unit/{number}.webp",
    ], stdout=subprocess.PIPE)
    if result.returncode == 28:
        failed.append(number)
        print(f"Timeout: {number}", flush=True)
        if len(failed) >= 3 and failed[-3:] == pending[index-3:index]:
            raise SystemExit("Three consecutive timeouts, stopped")
        continue
    result.check_returncode()
    data = result.stdout
    if (data[:4] != b"RIFF" or data[8:12] != b"WEBP"
            or len(data) != int.from_bytes(data[4:8], "little") + 8):
        raise SystemExit(f"{number}: invalid WebP")
    (folder / f"{number}.webp").write_bytes(data)
    if index % 50 == 0 or index == len(pending):
        print(f"{index}/{len(pending)}", flush=True)
if failed:
    raise SystemExit(f"Missing: {failed}")
