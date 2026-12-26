"""Collect Japanese master data into an isolated review directory. Python 3.11+."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sqlite3
import subprocess
import tempfile
import time
import unicodedata

ROOT = Path("src")
REPO = "Expugn/priconne-database/master/master_jp.db"
POINTER = "https://raw.githubusercontent.com/" + REPO
MEDIA = "https://media.githubusercontent.com/media/" + REPO
ARTICLE = "https://gamewith.jp/pricone-re/article/show/"
CHECKS = {
    "first": ("131925", "実装済みの専用装備キャラ"),
    "second": ("421723", "専用装備2の作成優先度"),
    "sp": ("545169", "専用装備1SP一覧"),
    "six": ("185813", "星6優先度一覧表"),
}
SOURCES = {
    "dungeon": "ダンジョンコイン", "arena": "アリーナコイン",
    "p_arena": "プリンセスアリーナコイン", "clan": "クランコイン",
    "master": "マスターコイン", "start": "スタートダッシュミッション",
    "hard": "ハードクエストで入手", "side": "サイドストーリーで入手",
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def download(url, path, expected=None):
    with tempfile.TemporaryDirectory(dir=path.parent) as tmp:
        source = Path(tmp) / "download"
        subprocess.run(["curl", "-q", "-fsSL", "--proto", "=https", "--max-time",
                        "120", "--retry", "1", "--compressed", url, "-o", str(source)],
                       check=True)
        if expected:
            require(digest(source) == expected, "DB の SHA-256 が一致しません")
        source.replace(path)


def fetch(cache, offline, refresh):
    cache.mkdir(parents=True, exist_ok=True)
    pointer = cache / "jp.db"
    if not offline:
        download(POINTER, pointer)
    sha = re.search(r"oid sha256:([0-9a-f]{64})", pointer.read_text()).group(1)
    db = cache / "m.db"
    changed = not db.exists() or digest(db) != sha
    if changed:
        require(not offline, "オフラインキャッシュの DB が不一致です")
        download(MEDIA, db, sha)
    articles = ["92923", "352021"] + [n for n, _ in CHECKS.values()]

    def article(n):
        path = cache / n
        if not offline and (refresh or changed or not path.exists()
                            or time.time() - path.stat().st_mtime > 86400):
            download(ARTICLE + n, path)
        return n, path.read_text(encoding="utf-8")

    with ThreadPoolExecutor(max_workers=3) as pool:
        pages = dict(pool.map(article, articles))
    return db, sha, pages


def norm(name):
    return unicodedata.normalize("NFKC", name).replace("=", "").replace("・", "").strip()


class Links(HTMLParser):
    """Read character links in the first table following each heading."""
    def __init__(self, html):
        super().__init__()
        self.tables = {}
        self.roster = []
        self.heading = self.section = self.rarity = self.href = None
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ("h2", "h3"):
            self.heading = ""
        elif tag == "table" and self.section:
            self.tables.setdefault(self.section, [])
        elif tag == "tr":
            self.rarity = re.search(r"\br([123])\b", a.get("class", ""))
        elif tag == "a":
            self.href = a.get("href", "").split("/")[-1]
        elif tag == "img" and self.href and self.href.isdigit():
            name = norm(a.get("alt", ""))
            if self.rarity and name:
                self.roster.append((self.href, name, int(self.rarity[1])))
            if self.section in self.tables:
                self.tables[self.section].append((self.href, name))
            self.href = None

    def handle_data(self, text):
        if self.heading is not None:
            self.heading += text

    def handle_endtag(self, tag):
        if tag in ("h2", "h3") and self.heading is not None:
            self.section = self.heading.strip()
            self.heading = None
        elif tag == "table":
            self.section = None
        elif tag == "tr":
            self.rarity = None
        elif tag == "a":
            self.href = None


def extract(path):
    db = sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)
    db.execute("PRAGMA trusted_schema=OFF")
    tables = [r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")]

    def read(prefix, width):
        matches = [t for t in tables if t.startswith("v1_" + prefix)
                   and re.fullmatch("v1_[0-9a-f]{64}", t)]
        require(len(matches) == 1, f"DB テーブル変更 {prefix}")
        cursor = db.execute("SELECT * FROM " + matches[0])
        require(len(cursor.description) == width, f"DB 列数変更 {prefix}")
        return cursor

    unlock = {r[21]: r for r in read("edef4c", 25)}
    units = {r[6]: r for r in read("bbc4b0", 25) if r[6] in unlock}
    limits = {r[8]: r[13] for r in read("532845", 19)}
    require(units.keys() == unlock.keys() == limits.keys(), "衣装IDの不一致")
    names = {norm(u[18]): i for i, u in units.items()}
    require(len(names) == len(units), "正規化した衣装名が重複")
    extra = {r[0] for r in read("a263c9", 6)}
    pure = {names[norm(r[4].removesuffix("のピュアメモリーピース"))]: r[6]
            for r in read("982b7c", 12) if r[4].endswith("のピュアメモリーピース")}
    costs = json.loads((ROOT / "costs.json").read_text())
    six = {}
    pure_cost = {}
    for r in read("4aa8b2", 25):
        if r[23] and r[9] in (1, 2):
            (pure_cost if r[9] == 1 else six)[r[21]] = r[23]
    require(six.keys() == pure_cost.keys() and six.keys() <= pure.keys(), "★6の素材不一致")
    equipment = {1: set(), 2: set()}
    for _, i, slot in read("67f500", 3):
        equipment[slot].add(i)
    piece = {r[24]: i for i, r in unlock.items()}
    sp = set()
    for r in read("fae819", 20):
        require(r[18] == costs["sp"], "SP費用変更")
        sp.add(piece[r[16]])
    for r in read("8851c2", 39):
        if r[30] in units and 2 <= r[32] <= 5:
            require(r[36] == costs["rarity"][r[32]], "才能開花費用変更")
    caps = {int(k): v for k, v in costs["caps"].items()}
    steps = sorted(caps)
    upgrades = {(r[11], r[24]) for r in read("bf28ca", 34)}
    require(upgrades == set(zip(steps, [caps[x] for x in steps[1:]])), "専用1の上限・費用変更")
    drops = {12: set(), 13: set(), 65: set()}
    for r in read("f4e3fe", 16):
        area = r[8] // 10000000
        if area in drops:
            drops[area].update((r[3], r[4], r[6], r[15]))
    db.close()
    hard = {piece[v] for v in drops[12] if v in piece}
    side = {piece[v] for v in drops[65] if v in piece}
    vh = {i for i, v in pure.items() if v in drops[13]}
    features = dict(first=equipment[1], second=equipment[2], sp=sp, six=set(six))
    rows = []
    groups = {}
    for i, u in sorted(units.items()):
        category = ("extra" if i in extra else "permanent" if not u[11]
                    else "event" if u[13] == 1 else "limited")
        require(limits[i] == (120 if category == "permanent" else 40), f"限界突破費 {i}")
        name = u[18]
        person = name if "デレマス" in name else name.split("（")[0]
        rows.append(dict(
            id=str(i), name=name, groupId=groups.setdefault(person, str(i)),
            initialRarity=u[13], category=category, icon=None,
            unlockCost=unlock[i][12] if category == "permanent" else None,
            hasPurePiece=i in pure,
            star6=dict(available=i in six, memoryCost=six.get(i, 0), pureCost=pure_cost.get(i, 0)),
            equipment1=dict(available=i in equipment[1], maxLevel=max(steps) if i in equipment[1] else 0,
                            spAvailable=i in sp),
            equipment2=dict(available=i in equipment[2]), limitBreakCost=limits[i],
            memorySources=[], pureMemorySources=["very_hard"] if i in vh else []))
    return rows, names, features, hard, side


def reconcile(pages, rows, names, features, hard, side):
    articles = {}
    roster = Links(pages["92923"]).roster
    require({(n, r) for _, n, r in roster} ==
            {(norm(x["name"]), x["initialRarity"]) for x in rows},
            "名前・初期★が全キャラ一覧と一致しません")
    for href, name, _ in roster:
        articles.setdefault(href, set()).add(names[name])

    def lookup(links, heading):
        require(links.tables.get(heading), f"見出し・表を確認してください {heading}")
        result = set()
        for href, name in links.tables[heading]:
            candidates = articles.get(href, set())
            # 専用2の正月衣装など、画像の代替テキストでは衣装名が省略される。
            if len(candidates) == 1 and heading not in SOURCES.values():
                i = next(iter(candidates))
            elif name in names:
                i = names[name]
                require(not candidates or i in candidates, f"名前とリンクが不一致 {name}")
            else:
                require(len(candidates) == 1, f"衣装の特定不可 {heading} {href} {name}")
                i = next(iter(candidates))
            result.add(i)
        return result

    for k, (n, heading) in CHECKS.items():
        diff = lookup(Links(pages[n]), heading) ^ features[k]
        require(not diff, f"{k} の実装対象が不一致 {sorted(diff)}")
    links = Links(pages["352021"])
    sources = {k: lookup(links, title) for k, title in SOURCES.items()}
    require(sources["hard"] == hard and sources["side"] <= side, "クエスト報酬不一致")
    sources["side"] = side
    # 公式告知で確認済みのカイザーインサイト、ネビア。根拠は doc/data-sources.md。
    sources["master"].update({106901, 118601})
    for x in rows:
        x["memorySources"] = [k for k in ("hard", "dungeon", "arena", "p_arena",
                                           "clan", "master", "side", "start")
                              if int(x["id"]) in sources[k]]


def preview(rows, sha, pages, cache):
    current = json.loads((ROOT / "characters.json").read_text())
    old = {x["id"]: x for x in current}
    ids = {x["id"] for x in rows}
    require(len(old) == len(current) and len(ids) == len(rows), "衣装ID重複")
    require(old.keys() <= ids, f"既存IDの欠落 {old.keys() - ids}")
    changes = {}
    for x in rows:
        i = x["id"]
        if i not in old:
            changes[i] = {"added": x["name"], "groupId": x["groupId"]}
            continue
        prev = old[i]
        require(prev["name"] == x["name"], f"改名またはID再利用 {i}")
        require(prev.keys() == x.keys(), f"フィールド構成の変更 {i}")
        x["icon"] = prev["icon"]
        diff = {k: [prev[k], v] for k, v in x.items() if prev[k] != v}
        if diff:
            changes[i] = diff
    report = dict(sha256=sha, count=len(rows), changes=changes,
                  articles={ARTICLE + n: (cache / n).stat().st_mtime for n in pages})
    out = Path(tempfile.mkdtemp(prefix="review-", dir=cache))
    for file, data in [("characters.json", rows), ("report.json", report)]:
        (out / file).write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n",
                                encoding="utf-8")
    print(f"{len(rows)}衣装、差分{len(changes)}件  {out}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path.home() / ".cache/priconne-master")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--offline", action="store_true", help="保存済み資料のみ使用")
    mode.add_argument("--refresh", action="store_true", help="記事も再取得")
    args = parser.parse_args()
    require((ROOT / "characters.json").is_file(), "リポジトリ直下で実行してください")
    db, sha, pages = fetch(args.cache, args.offline, args.refresh)
    extracted = extract(db)
    reconcile(pages, *extracted)
    preview(extracted[0], sha, pages, args.cache)


if __name__ == "__main__":
    main()
