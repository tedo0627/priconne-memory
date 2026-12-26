import { readdirSync, readFileSync } from "node:fs";
import { it, expect } from "vitest";
import { chars } from "./model";
import { iconUrl } from "./icon";

it("到達可能な★のアイコンだけをローカルに収録する", () => {
  const expected = new Set();
  for (const c of chars) {
    if (c.icon) continue;
    const max = c.star6.available ? 6 : 5;
    for (let star = c.initialRarity; star <= max; star++) {
      const url = iconUrl(c.id, star, null);
      const prefix = import.meta.env.BASE_URL + "icons/";
      expect(url.startsWith(prefix)).toBe(true);
      expected.add(url.slice(prefix.length));
    }
  }
  const files = readdirSync("public/icons").filter((file) =>
    file.endsWith(".webp"),
  );
  expect(new Set(files)).toEqual(expected);
  for (const file of files) {
    const bytes = readFileSync("public/icons/" + file);
    expect(bytes.toString("ascii", 0, 4), file).toBe("RIFF");
    expect(bytes.toString("ascii", 8, 12), file).toBe("WEBP");
    expect(bytes.readUInt32LE(4) + 8, file).toBe(bytes.length);
  }
});
