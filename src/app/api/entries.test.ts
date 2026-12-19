import { beforeEach, describe, expect, it, vi } from "vitest";

const getCurrentUser = vi.fn();
vi.mock("@/lib/session", () => ({ getCurrentUser }));

const db = {
  ward: { findUnique: vi.fn() },
  category: { findUnique: vi.fn(), findMany: vi.fn() },
  wasteEntry: { findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn() },
  shiftSignOff: { create: vi.fn() },
  storageSnapshot: { findMany: vi.fn(), createMany: vi.fn() },
  hospital: { findFirst: vi.fn() },
  auditLog: { create: vi.fn() },
  $transaction: vi.fn(),
};
vi.mock("@/lib/db", () => ({ db }));

const entries = await import("./waste-entries/route");
const correct = await import("./waste-entries/[id]/correct/route");
const signOffs = await import("./sign-offs/route");
const storage = await import("./storage/route");

const signedInAs = (role: string | null, wardId: string | null = role === "WARD" ? "mine" : null) =>
  getCurrentUser.mockResolvedValue(role && { id: "me", name: "Test", role, wardId });

const context = { params: Promise.resolve({ id: "e1" }) };
const get = (query = "") => new Request(`http://test/api${query}`);
const post = (body: unknown) =>
  new Request("http://test/api", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

const newEntry = { categoryId: "yellow", grams: "1500", bags: "1" };
const fix = { categoryId: "yellow", grams: "0", bags: "0", reason: "Entered twice" };

beforeEach(() => {
  vi.clearAllMocks();
  db.$transaction.mockImplementation(async (run: (tx: typeof db) => unknown) => run(db));
  db.ward.findUnique.mockResolvedValue({ id: "mine", active: true });
  db.category.findUnique.mockResolvedValue({ id: "yellow", active: true });
  db.category.findMany.mockResolvedValue([{ id: "yellow", code: "YELLOW" }, { id: "red", code: "RED" }]);
  db.wasteEntry.findMany.mockResolvedValue([]);
  db.wasteEntry.findUnique.mockResolvedValue({ id: "e1", wardId: "w", categoryId: "yellow", at: new Date("2026-03-10T04:00:00Z"), correctedBy: null });
  db.wasteEntry.create.mockResolvedValue({ id: "new" });
  db.shiftSignOff.create.mockResolvedValue({ id: "s1" });
  db.storageSnapshot.findMany.mockResolvedValue([]);
});

const ROUTES = [
  ["GET /waste-entries", () => entries.GET(get(), context), ["WARD", "OFFICER", "ADMIN"]],
  ["POST /waste-entries", () => entries.POST(post({ ...newEntry, wardId: "mine" }), context), ["WARD", "OFFICER", "ADMIN"]],
  ["POST /waste-entries/:id/correct", () => correct.POST(post(fix), context), ["OFFICER"]],
  ["POST /sign-offs", () => signOffs.POST(post({ wardId: "mine", date: "2026-03-10", shift: "MORNING" }), context), ["WARD", "OFFICER", "ADMIN"]],
  ["GET /storage", () => storage.GET(get(), context), ["OFFICER", "ADMIN"]],
  ["POST /storage", () => storage.POST(post({ date: "2026-03-10", YELLOW: "100" }), context), ["OFFICER", "ADMIN"]],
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

describe("ward isolation", () => {
  beforeEach(() => signedInAs("WARD"));

  it("lists only the ward's own entries", async () => {
    await entries.GET(get("?date=2026-03-10"), context);
    expect(db.wasteEntry.findMany.mock.calls[0]?.[0].where.wardId).toBe("mine");
  });

  it("refuses another ward's history, entries and sign-off", async () => {
    expect((await entries.GET(get("?wardId=other"), context)).status).toBe(403);
    expect((await entries.POST(post({ ...newEntry, wardId: "other" }), context)).status).toBe(403);
    const signOff = { wardId: "other", date: "2026-03-10", shift: "MORNING" };
    expect((await signOffs.POST(post(signOff), context)).status).toBe(403);
    expect(db.wasteEntry.create).not.toHaveBeenCalled();
    expect(db.shiftSignOff.create).not.toHaveBeenCalled();
  });

  it("fills in their ward when none is sent", async () => {
    await entries.POST(post(newEntry), context);
    expect(db.wasteEntry.create.mock.calls[0]?.[0].data).toMatchObject({ wardId: "mine", grams: 1500, enteredById: "me" });
  });

  it("gives nothing to ward staff with no ward", async () => {
    signedInAs("WARD", null);
    expect((await entries.GET(get(), context)).status).toBe(403);
  });
});

describe("entry rules", () => {
  beforeEach(() => signedInAs("OFFICER"));

  it.each([{ grams: "0" }, { grams: "" }, { grams: "1.5" }, { grams: -5 }, { grams: 600000 }, { bags: "0" }])(
    "refuses %j",
    async (change) => {
      const response = await entries.POST(post({ ...newEntry, wardId: "mine", ...change }), context);
      expect(response.status).toBe(400);
      expect(db.wasteEntry.create).not.toHaveBeenCalled();
    },
  );

  it("refuses a switched-off ward", async () => {
    db.ward.findUnique.mockResolvedValue({ id: "mine", active: false });
    expect((await entries.POST(post({ ...newEntry, wardId: "mine" }), context)).status).toBe(400);
  });

  it("keeps the original's ward and time on a correction", async () => {
    await correct.POST(post(fix), context);
    expect(db.wasteEntry.create.mock.calls[0]?.[0].data).toMatchObject({
      wardId: "w",
      at: new Date("2026-03-10T04:00:00Z"),
      grams: 0,
      correctsEntryId: "e1",
      correctionReason: "Entered twice",
    });
  });

  it("needs a reason", async () => {
    expect((await correct.POST(post({ ...fix, reason: "  " }), context)).status).toBe(400);
  });

  it("corrects an entry only once", async () => {
    db.wasteEntry.findUnique.mockResolvedValue({ id: "e1", correctedBy: { id: "e2" } });
    const response = await correct.POST(post(fix), context);
    expect(response.status).toBe(409);
    expect((await response.json()).error.code).toBe("ALREADY_CORRECTED");
  });

  it("records only the storage weights that were typed", async () => {
    await storage.POST(post({ date: "2026-03-10", YELLOW: "0", RED: "" }), context);
    expect(db.storageSnapshot.createMany.mock.calls[0]?.[0].data).toEqual([
      expect.objectContaining({ categoryId: "yellow", gramsStored: 0 }),
    ]);
  });
});
