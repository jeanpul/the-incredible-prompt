import { expect, test, type Page } from "@playwright/test";

async function noHorizontalScroll(page: Page) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
}

async function cardColumns(page: Page) {
  const cards = page.getByTestId("mosaic").getByRole("link");
  await expect(cards).toHaveCount(3);
  const lefts = await cards.evaluateAll((links) => links.map((link) => Math.round(link.getBoundingClientRect().left)));
  return new Set(lefts).size;
}

test.describe("on a 375-pixel-wide phone", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test("the mosaic has one column and no horizontal scroll", async ({ page }) => {
    await page.goto("/");
    expect(await cardColumns(page)).toBe(1);
    await noHorizontalScroll(page);
  });

  test("prompt pages have no horizontal scroll", async ({ page }) => {
    for (const slug of ["tiny-counter", "markdown-trap", "todo-agent"]) {
      await page.goto(`/p/${slug}`);
      await expect(page.getByTestId("prompt-text")).toBeVisible();
      await noHorizontalScroll(page);
    }
  });
});

test("wider screens show several columns", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  expect(await cardColumns(page)).toBe(3);
});
