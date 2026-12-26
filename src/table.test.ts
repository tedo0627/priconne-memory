import { storeReactivityBindings } from "@tanstack/table-core/store-reactivity-bindings";
import { constructTable } from "@tanstack/react-table";
import { expect, it, vi } from "vitest";
import { chars, edit, rows } from "./model";
import { initial } from "./store";
import { tableOptions } from "./table";

it("★変更後の行更新でテーブル内部のページ更新を発生させない", async () => {
  const { characters } = initial();
  const c = chars[0];
  const onStateChange = vi.fn();
  const options = tableOptions(rows(characters), ["rarity"]);
  const table = constructTable({
    ...options,
    features: {
      ...options.features,
      coreReactivityFeature: storeReactivityBindings(),
    },
  });
  table.store.subscribe(onStateChange);
  expect(
    table
      .getRow(c.id)
      .getAllCells()
      .map((cell) => cell.column.id),
  ).toEqual(["rarity"]);
  await Promise.resolve();

  characters[c.id] = edit(c, characters[c.id], "current", { rarity: 5 });
  table.setOptions((prev) => ({ ...prev, data: rows(characters) }));
  expect(table.getRow(c.id).original.e.current.rarity).toBe(5);
  await Promise.resolve();
  expect(onStateChange).not.toHaveBeenCalled();
});
