// Runs after the journey, on the same hospital.
import { expect } from "@playwright/test";

import { fitsPhone, signIn, test } from "./helpers";

test("visitors see the landing page", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Your annual waste report, ready in one click." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Install free" })).toBeVisible();
  await fitsPhone(page);
});

test("a wrong password is refused", async ({ page }) => {
  await page.goto("/login");
  await page.locator('input[name="phone"]').fill("9844444444");
  await page.locator('input[name="password"]').fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Wrong phone number or password." })).toBeVisible();
});

test("screens work in Hindi on a phone", async ({ page }) => {
  await signIn(page, "officer");
  await page.getByRole("button", { name: "हिन्दी" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  for (const [path, heading] of [
    ["/dashboard", "डैशबोर्ड"],
    ["/report", "वार्षिक रिपोर्ट (फ़ॉर्म IV)"],
    ["/pickups", "कचरा उठाव"],
    ["/incidents", "घटनाएँ और चोटें"],
    ["/trainings", "कर्मचारी प्रशिक्षण"],
    ["/storage", "भंडारण"],
  ]) {
    await page.goto(path!);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(heading!.split(" ")[0]!);
    await fitsPhone(page);
  }
});

test("the audit log is for the admin only", async ({ page }) => {
  await signIn(page, "officer");
  await page.goto("/admin/audit");
  await expect(page).toHaveURL(/\/forbidden$/);
  await signIn(page, "admin");
  await page.goto("/admin/audit");
  await expect(page.getByText("Corrected · waste entry")).toBeVisible();
});
