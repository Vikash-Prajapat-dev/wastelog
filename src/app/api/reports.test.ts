import { beforeEach, describe, expect, it, vi } from "vitest";

const getCurrentUser = vi.fn();
vi.mock("@/lib/session", () => ({ getCurrentUser }));

const many = () => ({ findMany: vi.fn().mockResolvedValue([]) });
const db = {
  category: many(),
  ward: many(),
  user: many(),
  pickup: many(),
  training: many(),
  incident: many(),
  wasteEntry: { findMany: vi.fn().mockResolvedValue([]), aggregate: vi.fn() },
  hospital: { findFirst: vi.fn() },
  annualReportData: { findMany: vi.fn().mockResolvedValue([]), upsert: vi.fn() },
  auditLog: { findMany: vi.fn().mockResolvedValue([]), create: vi.fn() },
  $transaction: vi.fn(),
};
vi.mock("@/lib/db", () => ({ db }));

const monthly = await import("./reports/monthly/route");
const annual = await import("./reports/annual/route");
const wasteFile = await import("./export/waste.csv/route");
const annualFile = await import("./export/annual.csv/route");
const auditLog = await import("./admin/audit/route");

const signedInAs = (role: string | null) =>
  getCurrentUser.mockResolvedValue(role && { id: "me", name: "Test", role, wardId: null });
const context = { params: Promise.resolve({}) };
const get = (query = "") => new Request(`http://test/api${query}`);
const post = (body: unknown, query = "?year=2026") =>
  new Request(`http://test/api${query}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

beforeEach(() => {
  vi.clearAllMocks();
  db.$transaction.mockImplementation(async (run: (tx: typeof db) => unknown) => run(db));
  db.wasteEntry.aggregate.mockResolvedValue({ _min: { at: null } });
  db.hospital.findFirst.mockResolvedValue({ name: "H", address: "A", beds: 10 });
  db.annualReportData.upsert.mockResolvedValue({ id: "r1" });
});

const ROUTES = [
  ["GET /reports/monthly", () => monthly.GET(get(), context), ["OFFICER", "ADMIN"]],
  ["GET /reports/annual", () => annual.GET(get(), context), ["OFFICER", "ADMIN"]],
  ["POST /reports/annual", () => annual.POST(post({}), context), ["OFFICER", "ADMIN"]],
  ["GET /export/waste.csv", () => wasteFile.GET(get(), context), ["OFFICER", "ADMIN"]],
  ["GET /export/annual.csv", () => annualFile.GET(get(), context), ["OFFICER", "ADMIN"]],
  ["GET /admin/audit", () => auditLog.GET(get(), context), ["ADMIN"]],
] as const;

describe.each(ROUTES)("%s", (_name, call, allowed) => {
  it("returns 401 without a session", async () => {
    signedInAs(null);
    expect((await call()).status).toBe(401);
  });

  it.each(["ADMIN", "OFFICER", "WARD", "COLLECTOR"])("applies the role %s", async (role) => {
    signedInAs(role);
    const status = (await call()).status;
    expect(status).toBe((allowed as readonly string[]).includes(role) ? 200 : 403);
  });
});

describe("reports", () => {
  beforeEach(() => signedInAs("OFFICER"));

  it("saves only known fields for the year asked", async () => {
    await annual.POST(post({ email: "a@b.in", eq2Units: "1", junk: "x" }), context);
    const { where, create } = db.annualReportData.upsert.mock.calls[0]?.[0];
    expect(where).toEqual({ year: 2026 });
    expect(create.treatmentJson.eq2Units).toBe("1");
    expect(create.otherJson.email).toBe("a@b.in");
    expect(JSON.stringify(create)).not.toContain("junk");
  });

  it("sends a named CSV file and notes the export", async () => {
    const response = await wasteFile.GET(get("?from=2026-01-01&to=2026-01-31"), context);
    expect(response.headers.get("content-type")).toContain("text/csv");
    expect(response.headers.get("content-disposition")).toContain("waste-2026-01-01-to-2026-01-31.csv");
    expect(db.auditLog.create.mock.calls[0]?.[0].data.action).toBe("EXPORT");
  });

  it.each(["?from=2026-02-01&to=2026-01-01", "?from=yesterday"])("refuses the range %s", async (query) => {
    expect((await wasteFile.GET(get(query), context)).status).toBe(400);
  });

  it("refuses a silly year", async () => {
    expect((await annual.GET(get("?year=abc"), context)).status).toBe(400);
  });
});
