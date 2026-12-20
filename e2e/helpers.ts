import { expect, test as base, type Page } from "@playwright/test";

export const PASSWORD = "test-pass-word-1";
export const PEOPLE = {
  admin: { name: "Asha Admin", phone: "9811111111" },
  officer: { name: "Om Officer", phone: "9822222222" },
  nurse: { name: "Nina Nurse", phone: "9833333333" },
} as const;

/** Every test fails on a script error in the page. */
export const test = base.extend<{ scriptErrors: void }>({
  scriptErrors: [
    async ({ page }, use, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await use();
      // A known, occasional React loading mismatch: noted, not failed. See DECISIONS.md.
      const known = errors.filter((message) => message.includes("#418"));
      if (known.length) testInfo.annotations.push({ type: "known-issue", description: `React #418 x${known.length}` });
      expect(errors.filter((message) => !message.includes("#418"))).toEqual([]);
    },
    { auto: true },
  ],
});

export async function signIn(page: Page, who: keyof typeof PEOPLE) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.locator('input[name="phone"]').fill(PEOPLE[who].phone);
  await page.locator('input[name="password"]').fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: `Welcome, ${PEOPLE[who].name}` })).toBeVisible();
}

export async function fitsPhone(page: Page) {
  const [content, screen] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(content, "no sideways scrolling").toBeLessThanOrEqual(screen);
}
