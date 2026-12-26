import { expect, it } from "vitest";
import { chars, methods, levels } from "./model";
import { categories, initial, parse } from "./store";

it("日本版の衣装ID、実装段階、取得方法とピュアの共有先が整合する", () => {
  const ids = new Set(chars.map((c) => c.id));
  const sources = new Set(methods.map((m) => m.id));
  const groups = new Set(
    chars.filter((c) => c.hasPurePiece).map((c) => c.groupId),
  );
  expect(ids.size).toBe(chars.length);
  for (const c of chars) {
    expect(c.id).toMatch(/^\d{6}$/);
    expect(ids.has(c.groupId)).toBe(true);
    expect(Object.hasOwn(categories, c.category)).toBe(true);
    if (c.equipment1.available) expect(levels).toContain(c.equipment1.maxLevel);
    if (c.equipment1.spAvailable) expect(c.equipment1.available).toBe(true);
    if (c.star6.available || c.pureMemorySources.length)
      expect(c.hasPurePiece).toBe(true);
    if (c.equipment2.available) expect(groups.has(c.groupId)).toBe(true);
    for (const list of [c.memorySources, c.pureMemorySources]) {
      expect(new Set(list).size).toBe(list.length);
      expect(list.every((id) => sources.has(id))).toBe(true);
    }
  }
});
it("リンとリン（デレマス）は別グループ、キャルと水着キャルは同じグループ", () => {
  const group = (name: string) => chars.find((c) => c.name === name)!.groupId;
  expect(group("リン")).not.toBe(group("リン（デレマス）"));
  expect(group("キャル")).toBe(group("キャル（サマー）"));
});
it("全衣装の初期目標を復元できる", () => {
  const state = initial();
  expect(parse(JSON.stringify(state))).toEqual(state);
});
