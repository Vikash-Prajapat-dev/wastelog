import { beforeEach, describe, expect, it, vi } from "vitest";

const getCurrentUser = vi.fn();
vi.mock("@/lib/session", () => ({ getCurrentUser }));

const model = () => ({
  findFirst: vi.fn().mockResolvedValue({ id: "row" }),
  findMany: vi.fn().mockResolvedValue([]),
  findUnique: vi.fn(),
  count: vi.fn(),
  create: vi.fn().mockResolvedValue({ id: "row" }),
  update: vi.fn().mockResolvedValue({ id: "row" }),
});
const db = {
  hospital: model(),
  ward: model(),
  category: model(),
  user: model(),
  auditLog: model(),
  $transaction: vi.fn(),
};
db.$transaction.mockImplementation(async (run: (tx: typeof db) => unknown) => run(db));
vi.mock("@/lib/db", () => ({ db }));

const hospital = await import("./hospital/route");
const wards = await import("./wards/route");
const ward = await import("./wards/[id]/route");
const categories = await import("./categories/route");
const category = await import("./categories/[id]/route");
const users = await import("./users/route");
const user = await import("./users/[id]/route");

const ROUTES = [
  ["GET /hospital", hospital.GET],
  ["PATCH /hospital", hospital.PATCH],
  ["GET /wards", wards.GET],
  ["POST /wards", wards.POST],
  ["PATCH /wards/:id", ward.PATCH],
  ["GET /categories", categories.GET],
  ["PATCH /categories/:id", category.PATCH],
  ["GET /users", users.GET],
  ["POST /users", users.POST],
  ["PATCH /users/:id", user.PATCH],
] as const;

const signedInAs = (role: string | null) =>
  getCurrentUser.mockResolvedValue(role && { id: "me", name: "Test", role, wardId: null });

const send = (body?: unknown, type = "application/json") =>
  new Request("http://test/api", {
    method: body === undefined ? "GET" : "POST",
    headers: { "content-type": type },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const context = { params: Promise.resolve({ id: "row" }) };

beforeEach(() => getCurrentUser.mockReset());

describe.each(ROUTES)("%s", (name, handler) => {
  it("returns 401 without a session", async () => {
    signedInAs(null);
    const response = await handler(send(name.startsWith("GET") ? undefined : {}), context);
    expect(response.status).toBe(401);
  });

  it.each(["OFFICER", "WARD", "COLLECTOR"])("returns 403 for %s", async (role) => {
    signedInAs(role);
    const response = await handler(send(name.startsWith("GET") ? undefined : {}), context);
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe("FORBIDDEN");
  });

  it("lets an admin through", async () => {
    signedInAs("ADMIN");
    const response = await handler(send(name.startsWith("GET") ? undefined : {}), context);
    // Writes with an empty body get as far as validation.
    expect(response.status).toBe(name.startsWith("GET") ? 200 : 400);
  });
});

describe("validation and safety", () => {
  beforeEach(() => signedInAs("ADMIN"));

  it("refuses a body that is not sent as JSON", async () => {
    const response = await wards.POST(send({ name: "X", kind: "WARD" }, "text/plain"), context);
    expect(response.status).toBe(400);
  });

  it("requires a ward for ward staff", async () => {
    const body = { name: "A", phone: "9876543210", role: "WARD", wardId: "", password: "long-enough" };
    const response = await users.POST(send(body), context);
    expect(response.status).toBe(400);
    expect((await response.json()).error.fields).toEqual(["wardId"]);
  });

  it("keeps the last active admin", async () => {
    db.user.findUnique.mockResolvedValue({ id: "row", role: "ADMIN", active: true });
    db.user.count.mockResolvedValue(0);
    const body = { name: "A", phone: "9876543210", role: "ADMIN", wardId: "", active: false };
    const response = await user.PATCH(send(body), context);
    expect(response.status).toBe(409);
    expect((await response.json()).error.code).toBe("LAST_ADMIN");
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("signs a user out when their password is reset", async () => {
    db.user.findUnique.mockResolvedValue({ id: "row", role: "OFFICER", active: true });
    const body = { name: "A", phone: "9876543210", role: "OFFICER", wardId: "", active: true, password: "new-password" };
    const response = await user.PATCH(send(body), context);
    expect(response.status).toBe(200);
    expect(db.user.update.mock.calls[0]?.[0].data.sessionVersion).toEqual({ increment: 1 });
  });
});
