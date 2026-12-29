import {
  chars,
  empty,
  edit,
  maximum,
  fields,
  get,
  methods,
  options,
  type Entry,
  type Row,
  type Side,
} from "./model";
export const key = "priconne.memory.jp.v1";
export const cols: Record<string, string> = {
  memorySources: "メモピ取得方法",
  pureMemorySources: "ピュア取得方法",
  rarity: "才能開花",
  equipment1LevelCap: "専用1",
  equipment1Sp: "SP",
  equipment2Rank: "専用2",
  limitBreak: "限界突破",
  memoryPiece: "メモピ所持",
  memory: "必要",
  gap: "不足",
  pureMemoryPiece: "ピュア所持",
  pure: "個別必要",
  groupGap: "グループ不足",
};
export const sorts: Record<string, string> = {
  id: "ID",
  name: "キャラ名",
  nameId: "キャラ名（衣装違いはID順）",
  ...cols,
  memory: "メモピ必要",
  gap: "メモピ不足",
  pure: "ピュア必要",
  groupGap: "ピュア不足",
};
export const sizes = [25, 50, 100, 200, 0];
export const categories: Record<string, string> = {
  permanent: "恒常",
  limited: "限定",
  event: "配布",
  extra: "エクストラ",
};
export const flags: Record<string, (r: Row) => boolean> = {
  メモピ不足のみ: (r) => (r.gap ?? 0) > 0,
  ピュア不足のみ: (r) => (r.groupGap ?? 0) > 0,
  育成完了を隠す: (r) => !r.done,
  限界突破未実施: (r) => r.c.limitBreakCost != null && !r.e.current.limitBreak,
};
export const checks: Record<string, (r: Row) => boolean> = {
  所持: (r) => r.e.current.owned,
  "★6": (r) => r.c.star6.available,
  専用1: (r) => r.c.equipment1.available,
  SP: (r) => r.c.equipment1.spAvailable,
  専用2: (r) => r.c.equipment2.available,
};
export const sourceKeys = ["memorySources", "pureMemorySources"] as const;
export const ids = methods.map((m) => m.id);
export function initial(theme = "light", fresh = true) {
  return {
    version: 1,
    defaultsApplied: true,
    characters: Object.fromEntries(
      chars.map((c) => {
        const e = empty(c);
        return [c.id, fresh ? edit(c, e, "target", maximum("target")) : e];
      }),
    ),
    settings: {
      sort: { key: "id", direction: "asc" },
      filters: {} as Record<string, string[]>,
      search: "",
      myLists: [] as { name: string; members: string[] }[],
      activeList: "",
      hiddenColumns: [] as string[],
      sourceOrder: ids,
      pageSize: 50,
      theme,
    },
  };
}
export type State = ReturnType<typeof initial>;
type Settings = State["settings"];
function assert(ok: unknown): asserts ok {
  if (!ok) throw Error("データの形式・ID・値を確認してください");
}
function object(x: unknown) {
  assert(x && typeof x === "object" && !Array.isArray(x));
}
function subset(x: string[], list: string[]) {
  assert(
    Array.isArray(x) &&
      new Set(x).size === x.length &&
      x.every((k) => list.includes(k)),
  );
}
export function parse(raw: string, backup = false) {
  const data = JSON.parse(raw) as State & { exportedAt: string };
  assert(data.version === 1);
  if (backup)
    assert(
      typeof data.exportedAt === "string" &&
        Number.isFinite(Date.parse(data.exportedAt)),
    );
  object(data.characters);
  const result = initial("light", false);
  for (const [id, e] of Object.entries(data.characters)) {
    const c = chars.find((c) => c.id === id);
    assert(c);
    const base = empty(c);
    object(e);
    for (const s of ["current", "target"] as Side[]) {
      object(e[s]);
      assert(Object.keys(e[s]).length === Object.keys(base[s]).length);
      for (const k of fields)
        if (Object.hasOwn(base[s], k)) {
          const v = get(e, s, k);
          assert(
            Object.hasOwn(e[s], k) &&
              (v === get(base, s, k) || options(c, k, s).includes(v)),
          );
        }
    }
    object(e.inventory);
    for (const n of [e.inventory.memoryPiece, e.inventory.pureMemoryPiece])
      assert(Number.isSafeInteger(n) && n >= 0);
    result.characters[id] = e;
  }
  const s = data.settings;
  object(s);
  object(s.sort);
  object(s.filters);
  assert(
    typeof s.search === "string" &&
      sizes.includes(s.pageSize) &&
      ["light", "dark"].includes(s.theme) &&
      typeof s.sort.key === "string" &&
      Object.hasOwn(sorts, s.sort.key) &&
      ["asc", "desc"].includes(s.sort.direction),
  );
  const { myLists = [], activeList = "" } = s;
  assert(Array.isArray(myLists));
  const names = new Set<string>();
  const characterIds = Object.keys(result.characters);
  for (const list of myLists) {
    object(list);
    assert(
      typeof list.name === "string" &&
        list.name.trim() &&
        !names.has(list.name),
    );
    subset(list.members, characterIds);
    names.add(list.name);
  }
  assert(activeList === "" || names.has(activeList));
  subset(s.hiddenColumns, Object.keys(cols));
  subset(s.sourceOrder, ids);
  for (const [k, v] of Object.entries(s.filters)) {
    if (sourceKeys.some((x) => x === k)) subset(v, ids);
    else {
      assert(v.length <= 1);
      if (k === "区分") subset(v, Object.keys(categories));
      else if (Object.hasOwn(flags, k)) subset(v, ["yes"]);
      else {
        assert(Object.hasOwn(checks, k));
        subset(v, ["yes", "no"]);
      }
    }
  }
  result.settings = {
    ...s,
    myLists,
    activeList,
    sourceOrder: [
      ...s.sourceOrder,
      ...ids.filter((i) => !s.sourceOrder.includes(i)),
    ],
  };
  // 旧版で全目標が空の場合のみ、既存の衣装に一度だけ適用する。
  if (
    !backup &&
    !Object.hasOwn(data, "defaultsApplied") &&
    Object.values(data.characters).every((e) =>
      Object.values(e.target).every((v) => v === null),
    )
  ) {
    for (const c of chars) {
      const e = data.characters[c.id];
      if (e) result.characters[c.id] = edit(c, e, "target", maximum("target"));
    }
  }
  return result;
}
export function matches(r: Row, s: Settings) {
  const f = s.filters;
  return (
    (!s.activeList ||
      s.myLists
        .find((list) => list.name === s.activeList)
        ?.members.includes(r.c.id) === true) &&
    r.c.name.toLowerCase().includes(s.search.trim().toLowerCase()) &&
    sourceKeys.every(
      (k) => !f[k]?.length || f[k].some((x) => r.c[k].includes(x)),
    ) &&
    (!f.区分?.length || f.区分.includes(r.c.category)) &&
    Object.entries(flags).every(([k, test]) => !f[k]?.length || test(r)) &&
    Object.entries(checks).every(
      ([k, test]) => !f[k]?.length || test(r) === (f[k][0] === "yes"),
    )
  );
}
export function compare(s: Settings) {
  const direction = s.sort.direction === "asc" ? 1 : -1;
  function value(r: Row) {
    const k = s.sort.key;
    switch (k) {
      case "name":
        return r.c.name;
      case "nameId":
        return r.c.name.split("（", 1)[0];
      case "id":
        return Number(r.c.id);
      case "memorySources":
      case "pureMemorySources": {
        const rank = s.sourceOrder.findIndex((id) => r.c[k].includes(id));
        return rank < 0 ? null : rank;
      }
      case "memoryPiece":
        return r.e.inventory.memoryPiece;
      case "pureMemoryPiece":
        return r.c.hasPurePiece ? r.H : null;
      case "memory":
      case "pure":
      case "gap":
      case "groupGap":
        return r[k];
      default:
        return options(r.c, k as keyof Entry["current"], "current").length
          ? Number(r.e.current[k as keyof Entry["current"]])
          : null;
    }
  }
  return (a: Row, b: Row) => {
    const x = value(a),
      y = value(b);
    const order =
      x === null
        ? Number(y !== null)
        : y === null
          ? -1
          : direction *
            (typeof x === "string"
              ? x.localeCompare(String(y), "ja")
              : x - Number(y));
    if (order) return order;
    const idOrder = Number(a.c.id) - Number(b.c.id);
    return s.sort.key === "nameId" ? direction * idOrder : idOrder;
  };
}

export function filterRows(all: Row[], s: Settings, lockedRows: Row[] | null) {
  if (!lockedRows) return all.filter((r) => matches(r, s)).sort(compare(s));
  // 固定時の値で絞り込み、表示と編集には最新の行を使う。
  const byId = new Map(all.map((r) => [r.c.id, r]));
  return lockedRows.filter((r) => matches(r, s)).map((r) => byId.get(r.c.id)!);
}
