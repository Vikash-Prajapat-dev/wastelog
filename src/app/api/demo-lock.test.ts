import { beforeEach, describe, expect, it, vi } from "vitest";

const getCurrentUser = vi.fn();
vi.mock("@/lib/session", () => ({ getCurrentUser }));
const db = { $transaction: vi.fn() };
vi.mock("@/lib/db", () => ({ db }));

const users = await import("./admin/users/route");
const user = await import("./admin/users/[id]/route");
const hospital = await import("./admin/hospital/route");

const context = { params: Promise.resolve({ id: "x" }) };
const send = (method: string) =>
  new Request("http://test/api", { method, headers: { "content-type": "application/json" }, body: "{}" });

beforeEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  vi.stubEnv("DEMO_MODE", "true");
  getCurrentUser.mockResolvedValue({ id: "me", name: "A", role: "ADMIN", wardId: null });
});

describe("in the demo, shared accounts and the hospital cannot be changed", () => {
  it.each([
    ["adding a user", () => users.POST(send("POST"), context)],
    ["changing a user", () => user.PATCH(send("PATCH"), context)],
    ["changing the hospital", () => hospital.PATCH(send("PATCH"), context)],
  ])("refuses %s", async (_what, run) => {
    const response = await run();
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe("DEMO_LOCKED");
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});
