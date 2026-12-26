import { expect, it } from "vitest";
import { iconUrl } from "./icon";

it.each([11, 11, 31, 31, 31, 61].map((suffix, i) => [i + 1, suffix]))(
  "現在★%iのヒヨリのアイコンを選ぶ",
  (rarity, suffix) => {
    expect(iconUrl("100101", rarity, null)).toBe(
      `${import.meta.env.BASE_URL}icons/1001${suffix}.webp`,
    );
  },
);

it("指定されたローカルアイコンを優先する", () => {
  expect(iconUrl("100101", 6, "icons/a.png")).toBe(
    import.meta.env.BASE_URL + "icons/a.png",
  );
});
