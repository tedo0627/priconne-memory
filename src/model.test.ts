import { it, expect } from "vitest";
import {
  chars,
  empty,
  edit,
  calculate,
  rows,
  editMany,
  type Character,
} from "./model";
import { initial, parse, matches, compare, filterRows } from "./store";
const c: Character = {
  id: "1",
  name: "テスト",
  groupId: "a",
  initialRarity: 3,
  category: "permanent",
  icon: null,
  unlockCost: 145,
  hasPurePiece: true,
  star6: { available: true, memoryCost: 50, pureCost: 50 },
  equipment1: { available: true, maxLevel: 370, spAvailable: true },
  equipment2: { available: true },
  limitBreakCost: 120,
  memorySources: ["hard", "arena"],
  pureMemorySources: [],
};
it("全目標を未設定にした場合", () => {
  const e = empty(c);
  e.inventory.memoryPiece = 50;
  expect(rows({ "1": e }, [c])[0]).toMatchObject({
    memory: null,
    pure: null,
    groupGap: null,
    gap: null,
    done: false,
  });
});
it("仕様書の例", () => {
  const e = empty(c);
  Object.assign(e.current, {
    owned: true,
    rarity: 5,
    equipment1LevelCap: 230,
    equipment2Rank: 2,
  });
  e.inventory = { memoryPiece: 120, pureMemoryPiece: 30 };
  const next = edit(c, e, "target", {
    rarity: 6,
    equipment1Sp: true,
    equipment2Rank: 5,
    limitBreak: "ring",
  });
  expect(rows({ "1": next }, [c])[0]).toMatchObject({
    memory: 420,
    gap: 300,
    pure: 125,
    groupGap: 95,
  });
});
it.each([
  [true, false, 0, 50],
  [false, true, 50, 0],
] as const)("独立セット %s %s", (m, p, memory, pure) => {
  const e = edit(c, empty(c), "current", {
    rarity: 5,
    equipment1LevelCap: 30,
    star6MemorySet: m,
    star6PureSet: p,
  });
  expect(calculate(c, edit(c, e, "target", { rarity: 6 }))).toMatchObject({
    memory,
    pure,
    done: false,
  });
});
it.each([
  [-1, 150],
  [0, 100],
  [2, 75],
])("専用2の段階 %i", (equipment2Rank, pure) => {
  const e = edit(c, empty(c), "current", { equipment2Rank });
  expect(calculate(c, edit(c, e, "target", { equipment2Rank: 5 })).pure).toBe(
    pure,
  );
});
it("共有分は絞り込み前に全衣装で計算", () => {
  const list = [0, 1, 2].map((i) => ({
    ...c,
    id: String(i),
    hasPurePiece: i !== 2,
  }));
  const data = list.map((x, i) => {
    const e = edit(x, empty(x), "target", { equipment2Rank: [5, 0, 0][i] });
    if (i === 1) {
      e.current.equipment2Rank = 0;
      e.target.equipment2Rank = 5;
    }
    e.inventory.pureMemoryPiece = [100, 30, 999][i];
    return e;
  });
  expect(
    rows(Object.fromEntries(data.entries()), list).map((x) => x.groupGap),
  ).toEqual([170, 170, 170]);
});
it("★6の不足は他衣装で満たせない", () => {
  const e = edit(c, empty(c), "target", { rarity: 6 });
  const other = empty(c);
  other.inventory.pureMemoryPiece = 80;
  expect(
    rows({ "1": e, "2": other }, [c, { ...c, id: "2" }]).map((x) => x.groupGap),
  ).toEqual([50, 50]);
});
it.each([
  [200, 100],
  [300, 0],
  [350, -50],
])("所持 %i", (memoryPiece, gap) => {
  const e = edit(c, empty(c), "current", {
    rarity: 5,
    equipment1LevelCap: 370,
  });
  e.inventory.memoryPiece = memoryPiece;
  expect(calculate(c, edit(c, e, "target", { equipment1Sp: true })).gap).toBe(
    gap,
  );
});
it("前提と解放を重複加算しない", () => {
  const e = edit(c, empty(c), "target", {
    equipment1Sp: true,
    rarity: 6,
    unlock: true,
    limitBreak: "piece",
  });
  expect(calculate(c, e).memory).toBe(145 + 120 + 150 + 50 + 320 + 300 + 120);
  expect(
    edit(c, e, "target", { equipment1LevelCap: null }).target
      .equipment1LevelCap,
  ).toBe(370);
});
it("現在と目標のSPを済にすると専用1はキャラの最大上限になる", () => {
  const unit = { ...c, equipment1: { ...c.equipment1, maxLevel: 360 } };
  for (const side of ["current", "target"] as const) {
    const e = edit(unit, empty(unit), side, {
      equipment1LevelCap: 30,
      equipment1Sp: true,
    });
    expect(e[side].equipment1LevelCap).toBe(360);
  }
});
it("未実装SPの最大指定は後から有効にならない", () => {
  const old = { ...c, equipment1: { ...c.equipment1, spAvailable: false } };
  const e = edit(old, empty(old), "target", {
    equipment1LevelCap: "max",
    equipment1Sp: true,
  });
  expect(e.target.equipment1Sp).toBeNull();
  expect(calculate(c, e).memory).toBe(320);
});
it("現在が目標を超えた場合と低い指定", () => {
  const e = edit(c, edit(c, empty(c), "target", { rarity: 4 }), "current", {
    rarity: 5,
  });
  expect(calculate(c, e).done).toBe(true);
  expect(edit(c, e, "target", { rarity: 3 }).target.rarity).toBe(4);
});
it("復元と異常入力", () => {
  const s = initial("dark");
  s.settings.search = "夏";
  s.characters[chars[0].id].inventory.memoryPiece = 20;
  expect(
    parse(JSON.stringify({ ...s, exportedAt: new Date().toISOString() }), true),
  ).toEqual(s);
  for (const bad of [
    "{",
    "{}",
    JSON.stringify({ ...s, version: 2 }),
    JSON.stringify({ ...s, characters: { bad: {} } }),
  ])
    expect(() => parse(bad)).toThrow();
  s.characters[chars[0].id].inventory.memoryPiece = -1;
  expect(() => parse(JSON.stringify(s))).toThrow();
});
it("衣装名を除いたキャラ名で並べ、同名ならIDの数値順にする", () => {
  const s = initial().settings;
  const list = [
    { ...c, id: "10", name: "ユイ（アストラル）" },
    { ...c, id: "2", name: "ユイ（サマー）" },
    { ...c, id: "3", name: "ヒヨリ" },
  ];
  const all = rows(Object.fromEntries(list.map((x) => [x.id, empty(x)])), list);
  const ids = () => all.sort(compare(s)).map((r) => r.c.id);
  s.sort.key = "name";
  expect(ids()).toEqual(["3", "10", "2"]);
  s.sort.key = "nameId";
  expect(ids()).toEqual(["3", "2", "10"]);
  s.sort.direction = "desc";
  expect(ids()).toEqual(["10", "2", "3"]);
});
it("取得方法はORかつ区分とAND、最優先でソート", () => {
  const s = initial().settings;
  s.filters = { memorySources: ["hard", "arena"], 区分: ["permanent"] };
  s.sort.key = "memorySources";
  const list = [
    c,
    { ...c, id: "2", memorySources: ["arena"] },
    { ...c, id: "3", category: "limited" },
  ];
  const all = rows(Object.fromEntries(list.map((x) => [x.id, empty(x)])), list);
  expect(
    all
      .filter((r) => matches(r, s))
      .sort(compare(s))
      .map((r) => r.c.id),
  ).toEqual(["1", "2"]);
});
it("25件のページをまたいで該当分だけ一括更新し、所持数を維持", () => {
  const list = Array.from({ length: 28 }, (_, i) => ({
    ...c,
    id: String(i),
    name: i === 2 ? "対象外" : "該当",
  }));
  const data = Object.fromEntries(
    list.map((x) => [
      x.id,
      { ...empty(x), inventory: { memoryPiece: 20, pureMemoryPiece: 30 } },
    ]),
  );
  const s = { ...initial().settings, search: "該当", pageSize: 25 };
  const ids = rows(data, list)
    .filter((r) => matches(r, s))
    .map((r) => r.c.id);
  const updated = editMany(data, ids, "target", { rarity: "max" }, list);
  expect(updated["27"].target.rarity).toBe(6);
  expect(updated["2"].target.rarity).toBeNull();
  for (const entry of Object.values(updated))
    expect(entry.inventory).toEqual({ memoryPiece: 20, pureMemoryPiece: 30 });
});

it("初回は未所持から実装済みの最大段階まで計算する", () => {
  const data = initial().characters;
  expect(data["100101"].current.owned).toBe(false);
  expect(calculate(chars[0], data["100101"])).toMatchObject({
    memory: 15 + 400 + 50 + 320 + 300 + 120,
    pure: 50,
  });
  expect(data["142101"].target).toMatchObject({
    rarity: 5,
    equipment1Sp: null,
    equipment1LevelCap: null,
  });
});
it("旧版の全目標未設定は一度だけ移行し、バックアップと新衣装は除外する", () => {
  const e = empty(chars[0]);
  e.current.owned = true;
  e.inventory.memoryPiece = 45;
  const raw = JSON.stringify({
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: initial().settings,
    characters: { "100101": e },
  });
  const state = parse(raw);
  expect(state.characters["100101"]).toMatchObject({
    current: e.current,
    inventory: e.inventory,
    target: { rarity: 6 },
  });
  expect(state.characters["100201"].target.rarity).toBeNull();
  expect(parse(raw, true).characters["100101"]).toEqual(e);
  state.characters["100101"] = e;
  expect(parse(JSON.stringify(state))).toEqual(state);
});

it("固定中はメモピ不足が解消しても最新値の行を残し、解除時に除外する", () => {
  const { characters, settings } = initial();
  settings.filters = { メモピ不足のみ: ["yes"] };
  const locked = rows(characters).sort(compare(settings));
  const row = locked.find((r) => matches(r, settings))!;
  const updated = structuredClone(characters);
  updated[row.c.id].inventory.memoryPiece = row.memory!;
  const all = rows(updated);
  const visible = filterRows(all, settings, locked);
  expect(visible[0].c.id).toBe(row.c.id);
  expect(visible[0].gap).toBe(0);
  expect(filterRows(all, settings, null)).not.toContain(visible[0]);
  settings.search = "該当なし";
  expect(filterRows(all, settings, locked)).toEqual([]);
});

it("マイリストは重複所属でき、固定中も検索と併用できる", () => {
  const { characters, settings } = initial();
  const all = rows(characters);
  const [a, b] = all;
  settings.myLists = [
    { name: "ハード", members: [a.c.id, b.c.id] },
    { name: "優先", members: [a.c.id] },
  ];
  settings.activeList = "ハード";
  expect(filterRows(all, settings, null)).toHaveLength(2);
  settings.search = b.c.name;
  expect(filterRows(all, settings, all)).toEqual([b]);
  settings.activeList = "優先";
  expect(filterRows(all, settings, all)).toEqual([]);
  settings.search = "";
  expect(filterRows(all, settings, all)).toEqual([a]);
});

it("マイリストをバックアップから復元し、旧形式と不正な登録も判別する", () => {
  const state = initial();
  const raw = () =>
    JSON.stringify({ ...state, exportedAt: new Date().toISOString() });
  const old = JSON.parse(raw());
  delete old.settings.myLists;
  delete old.settings.activeList;
  expect(parse(JSON.stringify(old), true)).toEqual(state);
  state.settings.myLists = [{ name: "ハード", members: [chars[0].id] }];
  state.settings.activeList = "ハード";
  expect(parse(raw(), true)).toEqual(state);
  state.settings.myLists[0].members.push("unknown");
  expect(() => parse(raw(), true)).toThrow();
});
