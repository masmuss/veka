import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const pages = [
  { name: "home", path: "/" },
  { name: "note", path: "/wiki/notes/markdown-kitchen-sink/" },
  { name: "category", path: "/wiki/architecture/" },
  { name: "changelog", path: "/changelog/" },
  { name: "tags", path: "/tags/" },
  { name: "404", path: "/404.html" },
];

for (const target of pages) {
  test(`${target.name} page has no axe violations`, async ({ page }) => {
    await page.goto(target.path);

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();

    expect(results.violations).toEqual([]);
  });
}

test("note page has no axe violations in dark mode", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/wiki/notes/markdown-kitchen-sink/");
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();

  expect(results.violations).toEqual([]);
});

test("diagram dialog has no axe violations", async ({ page }) => {
  await page.goto("/wiki/notes/markdown-kitchen-sink/");
  await page
    .locator("[data-pele-diagram]")
    .first()
    .locator('[data-pele-action="open-dialog"]')
    .click();
  await expect(page.locator("dialog[data-pele-dialog]")).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();

  expect(results.violations).toEqual([]);
});
