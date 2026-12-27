import { expect, test } from "@playwright/test";

const NOTE_PATH = "/wiki/notes/markdown-kitchen-sink/";

test.describe("site smoke", () => {
  test("home page renders without runtime errors", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await page.goto("/");
    await expect(
      page.getByRole("heading", { level: 1, name: "Veka" }),
    ).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test("search finds notes through Pagefind", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Search notes/ }).click();

    const input = page.locator("[data-search-input]");
    await expect(input).toBeFocused();
    await input.fill("authentication");

    const firstResult = page.locator("[data-search-result]").first();
    await expect(firstResult).toBeVisible({ timeout: 10_000 });
    await expect(firstResult).toContainText("Authentication Flow");
    await expect(firstResult).toHaveAttribute(
      "href",
      "/wiki/architecture/auth-flow/",
    );

    await firstResult.click();
    await expect(page).toHaveURL(/\/wiki\/architecture\/auth-flow\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Authentication Flow",
    );
  });

  test("search opens after client-side navigation via click and shortcut", async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate(() => {
      (window as Window & { searchNavMarker?: boolean }).searchNavMarker = true;
    });

    await page.locator('main a[href^="/wiki/"]').first().click();
    await expect(page).toHaveURL(/\/wiki\/.+/);
    const markerSurvived = await page.evaluate(
      () =>
        (window as Window & { searchNavMarker?: boolean }).searchNavMarker ===
        true,
    );
    expect(markerSurvived).toBe(true);

    const dialogContent = page.locator('[data-slot="dialog-content"]');
    const input = page.locator("[data-search-input]");
    const searchButton = page.getByRole("button", { name: /Search notes/ });

    await searchButton.click();
    await expect(dialogContent).toBeVisible();
    await expect(input).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialogContent).toBeHidden();

    await page.keyboard.press("ControlOrMeta+k");
    await expect(dialogContent).toBeVisible();
    await expect(input).toBeFocused();

    await input.fill("authentication");
    const firstResult = page.locator("[data-search-result]").first();
    await expect(firstResult).toBeVisible({ timeout: 10_000 });
    await expect(firstResult).toHaveAttribute(
      "href",
      "/wiki/architecture/auth-flow/",
    );
  });

  test("sidebar filter narrows notes and clears", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(NOTE_PATH);

    const filter = page.locator("aside [data-nav-filter]");
    await expect(filter).toBeVisible();

    await filter.fill("security");
    const visibleNotes = page.locator("aside [data-nav-note]:visible");
    await expect(visibleNotes).toHaveCount(1);
    await expect(visibleNotes).toContainText("Security Best Practices");

    await page.locator("aside [data-nav-filter-clear]").click();
    await expect(
      page.locator("aside [data-nav-note]", { hasText: "Authentication Flow" }),
    ).toBeVisible();
  });

  test("diagram controls zoom, reveal source, and open dialog", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(NOTE_PATH);

    const diagram = page.locator("[data-pele-diagram]").first();
    const svg = diagram.locator("svg").first();
    const viewport = diagram.locator("[data-pele-viewport]");
    const zoomLabel = diagram.locator("[data-pele-zoom-level]");
    await expect(zoomLabel).toHaveText("100%");

    const initialWidth = await svg.evaluate(
      (element) => element.getBoundingClientRect().width,
    );
    const viewportBefore = await viewport.boundingBox();
    await diagram.locator('[data-pele-action="zoom-in"]').click();
    await expect(zoomLabel).toHaveText("125%");
    const zoomedWidth = await svg.evaluate(
      (element) => element.getBoundingClientRect().width,
    );
    expect(zoomedWidth).toBeGreaterThan(initialWidth);
    const viewportAfter = await viewport.boundingBox();
    if (!viewportBefore || !viewportAfter) {
      throw new Error("Diagram viewport is not measurable");
    }
    expect(Math.abs(viewportAfter.height - viewportBefore.height)).toBeLessThan(
      1,
    );

    await diagram.locator('[data-pele-action="zoom-reset"]').click();
    await expect(zoomLabel).toHaveText("100%");

    const sourceButton = diagram.locator('[data-pele-action="toggle-source"]');
    await expect(sourceButton).toHaveAttribute("aria-expanded", "false");
    await sourceButton.click();
    await expect(sourceButton).toHaveAttribute("aria-expanded", "true");
    const source = diagram.locator(".pele-mermaid-source");
    await expect(source).toBeVisible();
    await expect(source).toContainText("flowchart LR");

    await diagram.locator('[data-pele-action="open-dialog"]').click();
    const dialog = page.locator("dialog[data-pele-dialog]");
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole("heading", { name: "Diagram preview" }),
    ).toBeVisible();
    await expect(dialog.locator("svg")).toBeVisible();
    const dialogBefore = await dialog.boundingBox();
    await dialog.locator('[data-pele-action="dialog-zoom-in"]').click();
    await expect(
      dialog.locator('[data-pele-action="dialog-zoom-level"]'),
    ).toHaveText("125%");
    const dialogAfter = await dialog.boundingBox();
    if (!dialogBefore || !dialogAfter) {
      throw new Error("Diagram dialog is not measurable");
    }
    expect(Math.abs(dialogAfter.height - dialogBefore.height)).toBeLessThan(1);
    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
  });

  test("theme toggle switches and persists", async ({ page }) => {
    await page.goto("/");
    const html = page.locator("html");
    const toggle = page.locator("#theme-toggle");

    await expect(html).not.toHaveClass(/\bdark\b/);
    await toggle.click();
    await expect(html).toHaveClass(/\bdark\b/);
    await expect(toggle).toHaveAttribute("aria-pressed", "true");

    await page.reload();
    await expect(html).toHaveClass(/\bdark\b/);
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
  });

  test("copy code copies the block content", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto(NOTE_PATH);

    const block = page.locator("[data-code-copy]").first();
    const button = block.locator(".code-copy-button");
    await expect(button).toHaveText("Copy");
    await button.click();
    await expect(button).toHaveText("Copied");
    await expect(button).toHaveAttribute("data-copied", "true");

    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboard.length).toBeGreaterThan(0);
  });

  test("mobile drawer opens, traps focus, and closes with Escape", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(NOTE_PATH);

    const toggle = page.locator("#nav-toggle");
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("html")).toHaveAttribute(
      "data-mobile-nav",
      "true",
    );
    await expect
      .poll(() =>
        page
          .locator("#mobile-nav")
          .evaluate((element) =>
            element instanceof HTMLElement ? element.inert : true,
          ),
      )
      .toBe(false);
    await expect
      .poll(() =>
        page
          .locator("#mobile-nav-panel")
          .evaluate((element) => element.contains(document.activeElement)),
      )
      .toBe(true);

    await page.keyboard.press("Escape");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(toggle).toBeFocused();
  });

  test("TOC links navigate to headings on desktop and mobile", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(NOTE_PATH);

    const desktopTocLink = page.locator('[data-toc="headings"]');
    await expect(desktopTocLink).toBeVisible();
    await desktopTocLink.click();
    await expect(page).toHaveURL(/#headings$/);
    await expect(page.locator("article h2#headings")).toBeInViewport();

    await page.setViewportSize({ width: 390, height: 844 });
    const mobileToc = page.locator("details").filter({
      has: page.locator("summary", { hasText: "Contents" }),
    });
    await expect(mobileToc).toBeVisible();
    await mobileToc.locator("summary").click();
    await mobileToc.locator('a[href="#diagrams"]').click();
    await expect(page).toHaveURL(/#diagrams$/);
    await expect(page.locator("article h2#diagrams")).toBeInViewport();
  });
});
