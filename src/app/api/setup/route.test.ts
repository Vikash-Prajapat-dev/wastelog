import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = {
  hospital: { count: vi.fn(), create: vi.fn() },
  user: { count: vi.fn(), create: vi.fn().mockResolvedValue({ id: "admin" }) },
  category: { upsert: vi.fn() },
  auditLog: { create: vi.fn() },
  $transaction: vi.fn(),
};
db.$transaction.mockImplementation(async (run: (tx: typeof db) => unknown) => run(db));
vi.mock("@/lib/db", () => ({ db }));
vi.mock("@/lib/session", () => ({ getCurrentUser: vi.fn() }));

const { POST } = await import("./route");

const body = {
  hospitalName: "Test Clinic",
  address: "1 Road",
  beds: "10",
  adminName: "Admin",
  phone: "+91 98765 43210",
  password: "long-enough",
};
const request = () =>
  new Request("http://test/api/setup", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

describe("POST /api/setup", () => {
  beforeEach(() => {
    db.hospital.count.mockResolvedValue(0);
    db.user.count.mockResolvedValue(0);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    db.user.create.mockClear();
  });

  it("creates the hospital, the five categories and an admin", async () => {
    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(db.category.upsert).toHaveBeenCalledTimes(5);
    const admin = db.user.create.mock.calls[0]?.[0].data;
    expect(admin).toMatchObject({ role: "ADMIN", phone: "9876543210" });
    expect(admin.passwordHash).not.toContain("long-enough");
  });

  it("is closed once a user exists", async () => {
    db.user.count.mockResolvedValue(1);

    const response = await POST(request());

    expect(response.status).toBe(409);
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it("is closed on the public demo", async () => {
    vi.stubEnv("DEMO_MODE", "true");

    expect((await POST(request())).status).toBe(409);
  });
});
