// One hospital from an empty install to its annual report.
import { expect } from "@playwright/test";

import { fitsPhone, PASSWORD, PEOPLE, signIn, test } from "./helpers";

test.describe.configure({ mode: "serial" });

const year = new Date(Date.now() + 330 * 60_000).getUTCFullYear();
let qrPath = "";
let otherQrPath = "";

/** Adds up the CSV the way an auditor would, in grams. */
async function csvTotals(csv: string) {
  const [header = "", ...lines] = csv.replace("\uFEFF", "").trim().split("\r\n");
  const columns = header.split(",");
  const totals: Record<string, number> = {};
  for (const line of lines) {
    const cells = line.split(",");
    const category = cells[columns.indexOf("category")]!;
    totals[category] = (totals[category] ?? 0) + Number(cells[columns.indexOf("counted_grams")]);
  }
  return totals;
}

test("the first-run screen creates the hospital and its admin", async ({ page }) => {
  await page.goto("/");
  await expect(page, "tests need an empty database").toHaveURL(/\/setup$/);
  await page.locator('[name="hospitalName"]').fill("Test Hospital");
  await page.locator('[name="address"]').fill("1 Test Road");
  await page.locator('[name="beds"]').fill("20");
  await page.locator('[name="adminName"]').fill(PEOPLE.admin.name);
  await page.locator('[name="phone"]').fill(PEOPLE.admin.phone);
  await page.locator('[name="password"]').fill(PASSWORD);
  await page.getByRole("button", { name: "Finish setup" }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test("the admin adds wards and staff", async ({ page }) => {
  await signIn(page, "admin");
  await page.goto("/admin/wards");
  const addWard = page.locator("main > form").last();
  for (const name of ["Ward One", "Ward Two"]) {
    await addWard.locator('[name="name"]').fill(name);
    await addWard.getByRole("button", { name: "Add" }).click();
    await expect(page.locator("summary", { hasText: name })).toBeVisible();
  }

  await page.goto("/admin/users");
  const addUser = page.locator("main > form").last();
  for (const [who, role] of [["officer", "OFFICER"], ["nurse", "WARD"]] as const) {
    await addUser.locator('[name="name"]').fill(PEOPLE[who].name);
    await addUser.locator('[name="phone"]').fill(PEOPLE[who].phone);
    await addUser.locator('[name="role"]').selectOption(role);
    if (role === "WARD") await addUser.locator('[name="wardId"]').selectOption({ label: "Ward One" });
    await addUser.locator('[name="password"]').fill(PASSWORD);
    await addUser.getByRole("button", { name: "Add" }).click();
    await expect(page.locator("summary", { hasText: PEOPLE[who].name })).toBeVisible();
  }

  await page.goto("/admin/wards/qr");
  await expect(page.getByRole("listitem").filter({ hasText: "Ward One" }).locator("svg")).toBeVisible();
  const wards: Array<{ name: string; qrCode: string }> = await (await page.request.get("/api/admin/wards")).json();
  qrPath = `/q/${wards.find((ward) => ward.name === "Ward One")!.qrCode}`;
  otherQrPath = `/q/${wards.find((ward) => ward.name === "Ward Two")!.qrCode}`;
});

test("ward staff scan the QR sticker and log yellow and red in under 15 seconds", async ({ page }) => {
  await signIn(page, "nurse");
  const started = Date.now();
  await page.goto(qrPath);
  await expect(page.getByRole("heading", { name: "Ward One" })).toBeVisible();
  const pad = async (colour: string, keys: string, saved: string) => {
    await page.getByRole("button", { name: colour, exact: true }).click();
    for (const key of keys) await page.getByRole("button", { name: key, exact: true }).click();
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText(saved)).toBeVisible();
  };
  await pad("Yellow", "2.5", "Saved 2.5 kg, Yellow.");
  await pad("Red", ".75", "Saved 0.75 kg, Red.");
  expect(Date.now() - started).toBeLessThan(15_000);
  await fitsPhone(page);

  await page.goto(otherQrPath);
  await expect(page.getByText("This sticker belongs to another ward")).toBeVisible();
  await page.goto("/pickups");
  await expect(page).toHaveURL(/\/forbidden$/);
});

test("the officer records a pick-up and sees the difference", async ({ page }) => {
  await signIn(page, "officer");
  await page.goto("/pickups");
  const form = page.locator("main > form");
  await form.locator('[name="vehicleNo"]').fill("MH 12 AB 1234");
  await form.locator('[name="driverName"]').fill("Ravi");
  await form.locator('[name="collectorName"]').fill("Sunil");
  await form.locator('[name="YELLOW"]').fill("2.2");
  await form.locator('[name="RED"]').fill("0.75");
  await form.getByRole("button", { name: "Sign and save manifest" }).click();

  const yellow = page.getByRole("row", { name: /^Yellow/ });
  await expect(yellow).toContainText("2.2 kg");
  await expect(yellow).toContainText("2.5 kg");
  await expect(yellow).toContainText("-0.3 kg");
  await fitsPhone(page);
});

test("the annual report matches the entries to the gram, before and after a correction", async ({ page }) => {
  await signIn(page, "officer");
  const reportRow = (label: string) => page.locator("article tr", { hasText: label }).first().locator("td").last();
  const check = async (yellowGrams: number, yellowKg: string) => {
    await page.goto(`/report?year=${year}`);
    await expect(reportRow("Yellow Category")).toContainText(yellowKg);
    await expect(reportRow("Red Category")).toContainText("0.8");
    const annual = await (await page.request.get(`/api/reports/monthly?year=${year}`)).json();
    const csv = await (await page.request.get(`/api/export/waste.csv?from=${year}-01-01&to=${year}-12-31`)).text();
    const totals = await csvTotals(csv);
    expect(totals).toEqual({ YELLOW: yellowGrams, RED: 750 });
    expect(annual.totals.YELLOW.grams).toBe(yellowGrams);
    expect(annual.totals.RED.grams).toBe(750);
  };

  await check(2500, "2.5");
  await expect(page.getByText("Check it against your own state")).toBeVisible();

  await page.goto("/today");
  const entry = page.getByRole("listitem").filter({ hasText: "Ward One · Yellow" });
  await entry.getByText("Correct this entry").click();
  await entry.locator('[name="grams"]').fill("2.4");
  await entry.locator('[name="reason"]').fill("Scale read wrongly");
  await entry.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Correction: Scale read wrongly")).toBeVisible();

  await check(2400, "2.4");
});
