import { createTable } from "@tanstack/react-table";
import { expect, it, vi } from "vitest";
import { chars, edit, rows } from "./model";
import { initial } from "./store";
import { tableOptions } from "./table";

it("★変更後の行更新でテーブル内部のページ更新を発生させない", async () => {
  const { characters } = initial();
  const c = chars[0];
  const onStateChange = vi.fn();
  const table = createTable({
    ...tableOptions(rows(characters), ["rarity"]),
    state: {},
    renderFallbackValue: null,
    onStateChange,
  });
  table.getRowModel();
  await Promise.resolve();

  characters[c.id] = edit(c, characters[c.id], "current", { rarity: 5 });
  table.setOptions((prev) => ({ ...prev, data: rows(characters) }));
  expect(table.getRow(c.id).original.e.current.rarity).toBe(5);
  await Promise.resolve();
  expect(onStateChange).not.toHaveBeenCalled();
});
