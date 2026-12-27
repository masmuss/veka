import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const pages = [
  { name: "home", path: "/" },
  { name: "note", path: "/wiki/notes/markdown-kitchen-sink/" },
  { name: "category", path: "/wiki/architecture/" },
  { name: "changelog", path: "/changelog/" },
  { name: "tags", path: "/tags/" },
  { name: "all notes", path: "/all/" },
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

test("shortcuts dialog has no axe violations", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("?");
  await expect(
    page.getByRole("heading", { name: "Keyboard shortcuts" }),
  ).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();

  expect(results.violations).toEqual([]);
});

test("search dialog has no axe violations", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("ControlOrMeta+k");
  await page.locator("[data-search-input]").fill("security");
  await expect(page.locator("[data-search-result]").first()).toBeVisible({
    timeout: 10_000,
  });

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
