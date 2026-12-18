import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.fn();
const findUnique = vi.fn();
vi.mock("@/lib/auth", () => ({ auth }));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique } } }));

const { getCurrentUser } = await import("./session");

const stored = { id: "u1", name: "N", role: "WARD", wardId: "w1", active: true, sessionVersion: 2, passwordHash: "x" };

describe("getCurrentUser", () => {
  beforeEach(() => {
    auth.mockResolvedValue({ uid: "u1", sv: 2 });
    findUnique.mockResolvedValue(stored);
  });

  it("returns the user without the password hash", async () => {
    expect(await getCurrentUser()).toEqual({ id: "u1", name: "N", role: "WARD", wardId: "w1" });
  });

  it("rejects a deactivated user", async () => {
    findUnique.mockResolvedValue({ ...stored, active: false });
    expect(await getCurrentUser()).toBeNull();
  });

  it("rejects a session from before a password reset", async () => {
    findUnique.mockResolvedValue({ ...stored, sessionVersion: 3 });
    expect(await getCurrentUser()).toBeNull();
  });

  it("returns null when signed out", async () => {
    auth.mockResolvedValue(null);
    expect(await getCurrentUser()).toBeNull();
  });
});
