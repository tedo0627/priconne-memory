import rawCharacters from "./characters.json";
import cost from "./costs.json";
import sources from "./sources.json";
export type Character = Omit<
  (typeof rawCharacters)[number],
  "memorySources" | "pureMemorySources"
> & { memorySources: string[]; pureMemorySources: string[] };
export const chars: Character[] = rawCharacters;
export const methods = sources
  .filter((s) => s.name !== "女神の秘石")
  .sort((a, b) => a.priority - b.priority);
export const empty = (c: Character) => ({
  current: {
    owned: false,
    rarity: c.initialRarity,
    star6MemorySet: false,
    star6PureSet: false,
    equipment1LevelCap: 0,
    equipment1Sp: false,
    equipment2Rank: -1,
    limitBreak: false,
  },
  target: {
    unlock: null as boolean | null,
    rarity: null as number | null,
    equipment1LevelCap: null as number | null,
    equipment1Sp: null as boolean | null,
    equipment2Rank: null as number | null,
    limitBreak: null as "ring" | "piece" | null,
  },
  inventory: { memoryPiece: 0, pureMemoryPiece: 0 },
});
export type Entry = ReturnType<typeof empty>;
export type Side = "current" | "target";
export type Value = boolean | string | number | null;
export const labels = {
  owned: "所持状態",
  unlock: "ピース解放",
  rarity: "才能開花",
  star6MemorySet: "★6 メモピセット",
  star6PureSet: "★6 ピュアセット",
  equipment1LevelCap: "専用1",
  equipment1Sp: "SP",
  equipment2Rank: "専用2",
  limitBreak: "限界突破",
};
export type Field = keyof typeof labels;
export const fields = Object.keys(labels) as Field[];
export const levels = Object.keys(cost.caps).map(Number);
export function options(c: Character, key: Field, side: Side): Value[] {
  const yn = [false, true];
  switch (key) {
    case "owned":
      return side === "current" ? yn : [];
    case "unlock":
      return side === "target" && c.unlockCost != null ? [true] : [];
    case "rarity":
      return [1, 2, 3, 4, 5, 6].filter(
        (n) => n >= c.initialRarity && (n < 6 || c.star6.available),
      );
    case "star6MemorySet":
    case "star6PureSet":
      return c.star6.available && side === "current" ? yn : [];
    case "equipment1LevelCap":
      return c.equipment1.available
        ? [0, ...levels.filter((l) => l <= c.equipment1.maxLevel)]
        : [];
    case "equipment1Sp":
      return c.equipment1.available && c.equipment1.spAvailable
        ? side === "current"
          ? yn
          : [true]
        : [];
    case "equipment2Rank":
      return c.equipment2.available ? [-1, 0, 1, 2, 3, 4, 5] : [];
    case "limitBreak":
      return c.limitBreakCost == null
        ? []
        : side === "current"
          ? yn
          : ["ring", "piece"];
  }
}
export function get(e: Entry, s: Side, k: Field): Value {
  return (e[s] as Partial<Record<Field, Value>>)[k] ?? null;
}
export type Patch = Partial<Record<Field, Value>>;
export function edit(c: Character, e: Entry, s: Side, patch: Patch) {
  const next = structuredClone(e);
  const { current: a, target: t } = next;
  let changed = false;
  for (const k of fields) {
    let v = patch[k];
    const allowed = options(c, k, s);
    if (!allowed.length || v === undefined) continue;
    if (v === "max") v = allowed.at(-1)!;
    if (v === "initial") v = c.initialRarity;
    if (!allowed.includes(v) && !(s === "target" && v === null)) continue;
    if (
      s === "target" &&
      typeof v === "number" &&
      v < Number(get(e, "current", k))
    )
      continue;
    Object.assign(next[s], { [k]: v });
    changed = true;
  }
  if (changed && next[s].equipment1Sp && c.equipment1.spAvailable)
    next[s].equipment1LevelCap = c.equipment1.maxLevel;
  if (s === "current") {
    if (patch.owned === false) next.current = empty(c).current;
    else if (
      a.rarity > c.initialRarity ||
      a.equipment1LevelCap ||
      a.equipment1Sp ||
      a.equipment2Rank >= 0 ||
      a.limitBreak ||
      a.star6MemorySet ||
      a.star6PureSet
    )
      a.owned = true;
  } else if (changed) {
    if (t.equipment1Sp && a.rarity < 5) t.rarity = Math.max(5, t.rarity ?? 0);
    const min = t.rarity === 6 ? 30 : 0;
    if (c.equipment1.available && a.equipment1LevelCap < min)
      t.equipment1LevelCap = Math.max(min, t.equipment1LevelCap ?? 0);
  }
  return next;
}
function sum(costs: number[], from: number, to: number) {
  return costs.slice(from + 1, to + 1).reduce((a, b) => a + b, 0);
}
export function calculate(c: Character, e: Entry) {
  const { current: a, target: t, inventory: i } = e;
  const start = a.owned ? a.rarity : c.initialRarity;
  const six = c.star6.available && t.rarity === 6;
  const pending = six && start < 6;
  const A = pending && !a.star6PureSet ? c.star6.pureCost : 0;
  const second = c.equipment2.available && t.equipment2Rank !== null;
  const B = second
    ? sum(cost.equipment2, a.equipment2Rank, t.equipment2Rank!)
    : 0;
  const H = c.hasPurePiece ? i.pureMemoryPiece : 0;
  const detail: Partial<Record<Field, number | null>> = {
    unlock:
      t.unlock && c.unlockCost != null ? (a.owned ? 0 : c.unlockCost) : null,
    rarity:
      t.rarity === null || (!six && t.rarity === 6)
        ? null
        : sum(cost.rarity, start, Math.min(5, t.rarity)) +
          (pending && !a.star6MemorySet ? c.star6.memoryCost : 0),
    equipment1LevelCap:
      c.equipment1.available && t.equipment1LevelCap !== null
        ? Object.entries(cost.caps).reduce(
            (n, [l, v]) =>
              n +
              (+l > a.equipment1LevelCap && +l <= t.equipment1LevelCap!
                ? v
                : 0),
            0,
          )
        : null,
    equipment1Sp:
      c.equipment1.available && c.equipment1.spAvailable && t.equipment1Sp
        ? a.equipment1Sp
          ? 0
          : cost.sp
        : null,
    limitBreak:
      t.limitBreak && c.limitBreakCost != null
        ? a.limitBreak || t.limitBreak === "ring"
          ? 0
          : c.limitBreakCost
        : null,
  };
  const amounts = Object.values(detail).filter((x): x is number => x != null);
  const memory = amounts.length ? amounts.reduce((a, b) => a + b, 0) : null;
  const pure = six || second ? A + B : null;
  const done =
    (memory !== null || pure !== null) &&
    !memory &&
    !pure &&
    (!t.rarity || start >= t.rarity) &&
    (!t.limitBreak || a.limitBreak);
  return {
    c,
    e,
    A,
    B,
    H,
    detail,
    six,
    second,
    memory,
    pure,
    done,
    gap: memory === null ? null : memory - i.memoryPiece,
  };
}
export function rows(data: Record<string, Entry>, list = chars) {
  const all = list.map((c) => calculate(c, data[c.id]));
  const groups = new Map<
    string,
    { dedicated: number; shared: number; active: boolean }
  >();
  for (const { c, A, B, H, pure } of all) {
    const group = groups.get(c.groupId) ?? {
      dedicated: 0,
      shared: 0,
      active: false,
    };
    group.dedicated += Math.max(0, A - H);
    group.shared += B - Math.max(0, H - A);
    group.active ||= pure !== null;
    groups.set(c.groupId, group);
  }
  return all.map((r) => {
    const { dedicated, shared, active } = groups.get(r.c.groupId)!;
    return {
      ...r,
      groupGap: !active
        ? null
        : dedicated
          ? dedicated + Math.max(0, shared)
          : shared,
    };
  });
}
export type Row = ReturnType<typeof rows>[number];
export function editMany(
  data: Record<string, Entry>,
  list: string[],
  which: Side,
  changes: Patch,
  master = chars,
) {
  const next = { ...data };
  const selected = new Set(list);
  for (const c of master)
    if (selected.has(c.id)) next[c.id] = edit(c, next[c.id], which, changes);
  return next;
}

export function maximum(side: Side): Patch {
  return {
    ...(side === "current" ? { owned: true } : { unlock: true }),
    rarity: "max",
    equipment1LevelCap: "max",
    equipment1Sp: true,
    equipment2Rank: "max",
    limitBreak: side === "current" ? true : "piece",
  };
}
