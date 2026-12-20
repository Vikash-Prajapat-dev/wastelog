import { readFileSync } from "node:fs";

import { beforeEach, describe, expect, it, vi } from "vitest";

const tx = {
  hospital: { findFirst: vi.fn() },
  user: { count: vi.fn() },
  $executeRawUnsafe: vi.fn(),
};
const db = { $transaction: vi.fn((run: (client: typeof tx) => unknown) => run(tx)) };
vi.mock("@/lib/db", () => ({ db }));
vi.mock("@/lib/session", () => ({ getCurrentUser: vi.fn() }));
vi.mock("../../../../../prisma/seed-demo", () => ({
  DEMO_HOSPITAL: { name: "Sunrise Demo Hospital", authorisationNo: "DEMO-BMW-0001" },
  seedDemo: vi.fn(async () => ({ entries: 1, pickups: 1 })),
}));

const { GET } = await import("./route");
const { DEMO_TABLES } = await import("@/lib/demo-reset");

const SECRET = "test-cron-secret-0123456789";
const call = (authorization = `Bearer ${SECRET}`) =>
  GET(new Request("http://test/api/demo/reset", { headers: { authorization } }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  vi.stubEnv("DEMO_MODE", "true");
  vi.stubEnv("CRON_SECRET", SECRET);
  tx.hospital.findFirst.mockResolvedValue({ name: "Sunrise Demo Hospital", authorisationNo: "DEMO-BMW-0001" });
});

describe("nightly demo reset", () => {
  it("empties and refills the demo", async () => {
    const response = await call();
    expect(response.status).toBe(200);
    expect(tx.$executeRawUnsafe).toHaveBeenCalledOnce();
  });

  it("does not exist outside the demo", async () => {
    vi.stubEnv("DEMO_MODE", "false");
    expect((await call()).status).toBe(404);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it.each(["", "Bearer wrong", `Bearer ${SECRET}x`])("refuses the header %j", async (header) => {
    expect((await call(header)).status).toBe(401);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("refuses everyone while no secret is set", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect((await call("Bearer ")).status).toBe(401);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("leaves a real hospital's database alone, even with DEMO_MODE on", async () => {
    tx.hospital.findFirst.mockResolvedValue({ name: "City Hospital", authorisationNo: "BMW-77" });
    expect((await call()).status).toBe(403);
    expect(tx.$executeRawUnsafe).not.toHaveBeenCalled();
  });

  it("covers every table in the schema", () => {
    const schema = readFileSync("prisma/schema.prisma", "utf8");
    const tables = [...schema.matchAll(/@@map\("([a-z_]+)"\)/g)].map((match) => match[1]);
    expect([...DEMO_TABLES].sort()).toEqual(tables.sort());
  });
});
