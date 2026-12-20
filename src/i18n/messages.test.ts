import { describe, expect, it } from "vitest";

import en from "../../messages/en.json";
import hi from "../../messages/hi.json";

function flatten(node: object, prefix = ""): Array<[string, string]> {
  return Object.entries(node).flatMap(([key, value]) =>
    typeof value === "string" ? [[prefix + key, value] as [string, string]] : flatten(value, `${prefix}${key}.`),
  );
}

const english = new Map(flatten(en));
const hindi = new Map(flatten(hi));
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)/g)].map((match) => match[1]).sort();

describe("Hindi translations", () => {
  it("has every English message, and no extra ones", () => {
    expect([...hindi.keys()].sort()).toEqual([...english.keys()].sort());
  });

  it("is written in Devanagari", () => {
    // Names, numbers and pure placeholders stay as they are.
    const latinOnly = [...hindi].filter(([, text]) => !/[\u0900-\u097F]/.test(text)).map(([key]) => key);
    expect(latinOnly.filter((key) => !/(^app\.name|^audit\.system)$/.test(key))).toEqual([]);
  });

  it("keeps the same placeholders", () => {
    for (const [key, text] of english) {
      expect(placeholders(hindi.get(key) ?? ""), key).toEqual(expect.arrayContaining(placeholders(text)));
    }
  });
});
