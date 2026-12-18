import { describe, expect, it } from "vitest";

import en from "../../messages/en.json";
import hi from "../../messages/hi.json";

import { MAX_FAILURES, clearFailures, isBlocked, recordFailure } from "./rate-limit";
import { safeNext } from "./safe-next";
import { passwordSchema, phoneSchema } from "./validation";

const keys = (value: object, prefix = ""): string[] =>
  Object.entries(value).flatMap(([key, child]) =>
    typeof child === "object" ? keys(child, `${prefix}${key}.`) : [`${prefix}${key}`],
  );

describe("translations", () => {
  it("has the same keys in English and Hindi", () => {
    expect(keys(hi).sort()).toEqual(keys(en).sort());
  });
});

describe("phone and password rules", () => {
  it.each(["9876543210", "+91 98765-43210", "09876543210", "919876543210"])("accepts %s", (value) => {
    expect(phoneSchema.parse(value)).toBe("9876543210");
  });

  it("rejects numbers that are not Indian mobiles", () => {
    expect(phoneSchema.safeParse("1234567890").success).toBe(false);
  });

  it("refuses passwords bcrypt would cut short", () => {
    expect(passwordSchema.safeParse("क".repeat(25)).success).toBe(false);
    expect(passwordSchema.safeParse("short").success).toBe(false);
  });
});

describe("login rate limit", () => {
  it("blocks after repeated failures and opens again after the window", () => {
    for (let i = 0; i < MAX_FAILURES; i++) recordFailure("9000000001", 0);
    expect(isBlocked("9000000001", 1)).toBe(true);
    expect(isBlocked("9000000001", 16 * 60_000)).toBe(false);
    clearFailures("9000000001");
  });
});

describe("safeNext", () => {
  it("allows paths on this site only", () => {
    expect(safeNext("/q/abc_-1")).toBe("/q/abc_-1");
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", undefined]) {
      expect(safeNext(bad)).toBe("/home");
    }
  });
});
