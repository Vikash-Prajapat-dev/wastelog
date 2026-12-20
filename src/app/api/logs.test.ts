import { beforeEach, describe, expect, it, vi } from "vitest";

const getCurrentUser = vi.fn();
vi.mock("@/lib/session", () => ({ getCurrentUser }));

const table = () => ({ findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn() });
const db = {
  ward: { findUnique: vi.fn() },
  category: { findMany: vi.fn() },
  wasteEntry: { findMany: vi.fn() },
  pickup: table(),
  incident: table(),
  training: table(),
  auditLog: { create: vi.fn() },
  $transaction: vi.fn(),
};
vi.mock("@/lib/db", () => ({ db }));

const pickups = await import("./pickups/route");
const incidents = await import("./incidents/route");
const trainings = await import("./trainings/route");

const signedInAs = (role: string | null) =>
  getCurrentUser.mockResolvedValue(
    role && { id: "me", name: "Test", role, wardId: role === "WARD" ? "mine" : null },
  );

const context = { params: Promise.resolve({}) };
const get = () => new Request("http://test/api");
const post = (body: unknown) =>
  new Request("http://test/api", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

const manifest = {
  at: "2026-03-10T12:00",
  vehicleNo: "mh 12  ab 1234",
  driverName: "Ravi",
  collectorName: "Sunil",
  notes: "",
  YELLOW: "2500",
  RED: "",
};
const incident = {
  at: "2026-03-10T09:30",
  wardId: "mine",
  kind: "NEEDLE_STICK",
  staffRef: "EMP-014",
  description: "Needle stick while recapping.",
  actionTaken: "Washed and reported.",
};
const training = { date: "2026-03-10", topic: "Segregation", trainer: "Asha", attendeesCount: "12" };

beforeEach(() => {
  vi.clearAllMocks();
  db.$transaction.mockImplementation(async (run: (tx: typeof db) => unknown) => run(db));
  db.ward.findUnique.mockResolvedValue({ id: "mine", active: true });
  db.category.findMany.mockResolvedValue([{ id: "yellow", code: "YELLOW" }, { id: "red", code: "RED" }]);
  db.wasteEntry.findMany.mockResolvedValue([]);
  for (const model of [db.pickup, db.incident, db.training]) {
    model.findMany.mockResolvedValue([]);
    model.findUnique.mockResolvedValue({ id: "old", correctedBy: null });
    model.create.mockResolvedValue({ id: "new" });
  }
});

const ROUTES = [
  ["GET /pickups", () => pickups.GET(get(), context), ["OFFICER"]],
  ["POST /pickups", () => pickups.POST(post(manifest), context), ["OFFICER"]],
  ["GET /incidents", () => incidents.GET(get(), context), ["OFFICER", "WARD"]],
  ["POST /incidents", () => incidents.POST(post(incident), context), ["OFFICER", "WARD"]],
  ["GET /trainings", () => trainings.GET(get(), context), ["OFFICER"]],
  ["POST /trainings", () => trainings.POST(post(training), context), ["OFFICER"]],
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

describe("manifests", () => {
  beforeEach(() => signedInAs("OFFICER"));

  it("stores Indian time, a tidy vehicle number and only the weighed categories", async () => {
    await pickups.POST(post(manifest), context);
    const { data } = db.pickup.create.mock.calls[0]?.[0];
    expect(data.dateTime.toISOString()).toBe("2026-03-10T06:30:00.000Z");
    expect(data.vehicleNo).toBe("MH 12 AB 1234");
    expect(data.signedById).toBe("me");
    expect(data.lines.create).toEqual([{ categoryId: "yellow", gramsCollected: 2500 }]);
  });

  it.each([
    ["no weight at all", { YELLOW: "" }],
    ["a date that does not exist", { at: "2026-02-31T10:00" }],
    ["a time with a zone", { at: "2026-03-10T12:00Z" }],
    ["no vehicle number", { vehicleNo: " " }],
    ["a negative weight", { YELLOW: "-5" }],
  ])("refuses %s", async (_what, change) => {
    const response = await pickups.POST(post({ ...manifest, ...change }), context);
    expect(response.status).toBe(400);
    expect(db.pickup.create).not.toHaveBeenCalled();
  });

  it("refuses a time in the future", async () => {
    const response = await pickups.POST(post({ ...manifest, at: "2999-01-01T10:00" }), context);
    expect((await response.json()).error.code).toBe("IN_FUTURE");
  });
});

describe("corrections", () => {
  beforeEach(() => signedInAs("OFFICER"));

  const CASES = [
    ["pickup", pickups.POST, manifest, db.pickup],
    ["incident", incidents.POST, incident, db.incident],
    ["training", trainings.POST, training, db.training],
  ] as const;

  it.each(CASES)("adds a new %s that points at the old one", async (_name, route, body, model) => {
    const change = { ...body, correctsId: "old", reason: "Typed wrongly", cancelled: true };
    expect((await route(post(change), context)).status).toBe(200);
    expect(model.create.mock.calls[0]?.[0].data).toMatchObject({
      correctsId: "old",
      correctionReason: "Typed wrongly",
      cancelled: true,
    });
  });

  it.each(CASES)("needs a reason and corrects a %s only once", async (_name, route, body, model) => {
    expect((await route(post({ ...body, correctsId: "old" }), context)).status).toBe(400);
    expect((await route(post({ ...body, cancelled: true }), context)).status).toBe(400);
    model.findUnique.mockResolvedValue({ id: "old", correctedBy: { id: "newer" } });
    const again = await route(post({ ...body, correctsId: "old", reason: "Again" }), context);
    expect(again.status).toBe(409);
    expect(model.create).not.toHaveBeenCalled();
  });
});

describe("incidents for ward staff", () => {
  beforeEach(() => signedInAs("WARD"));

  it("lists only their ward's incidents", async () => {
    await incidents.GET(get(), context);
    expect(db.incident.findMany.mock.calls[0]?.[0].where).toEqual({ wardId: "mine" });
  });

  it("fills in their ward and refuses another", async () => {
    await incidents.POST(post({ ...incident, wardId: "" }), context);
    expect(db.incident.create.mock.calls[0]?.[0].data.wardId).toBe("mine");
    expect((await incidents.POST(post({ ...incident, wardId: "other" }), context)).status).toBe(403);
  });

  it("does not let them correct a record", async () => {
    const change = { ...incident, correctsId: "old", reason: "Wrong" };
    expect((await incidents.POST(post(change), context)).status).toBe(403);
    expect(db.incident.create).not.toHaveBeenCalled();
  });

  it("accepts a staff ID but not a name", async () => {
    const response = await incidents.POST(post({ ...incident, staffRef: "Asha Kumari" }), context);
    expect(response.status).toBe(400);
  });
});
