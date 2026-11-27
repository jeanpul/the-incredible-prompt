import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";

const FIXTURES = path.resolve(import.meta.dirname, "../fixtures/repo");
const cards = (page: import("@playwright/test").Page) => page.getByRole("list").filter({ has: page.getByRole("link") }).getByRole("link");

test("the mosaic shows every prompt with its screenshot or a placeholder", async ({ page }) => {
  await page.goto("/");
  await expect(cards(page)).toHaveCount(3);

  const counter = page.getByRole("link", { name: /Tiny Counter/ });
  await expect(counter).toContainText("TIP No-Tools 1K");
  await expect(counter).toContainText("claude-api · claude-opus-5-5");
  await expect(counter).toContainText("119 bytes");
  const shot = counter.getByRole("img");
  await expect(shot).toHaveAttribute("src", "/screenshots/tiny-counter.png");
  await expect.poll(() => shot.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1280);

  await expect(page.getByRole("link", { name: /Todo Agent/ })).toContainText("Not generated yet");
});

test("filters narrow the mosaic, live in the URL and follow the back button", async ({ page }) => {
  await page.goto("/");
  await expect(cards(page)).toHaveCount(3);

  await page.getByRole("button", { name: /No-Tools/ }).click();
  await expect(page).toHaveURL(/\/\?mode=no-tools$/);
  await expect(cards(page)).toHaveCount(2);

  await page.getByRole("button", { name: /^1K/ }).click();
  await expect(page).toHaveURL(/\?mode=no-tools&size=1K$/);
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page)).toContainText("Tiny Counter");

  await page.goBack();
  await expect(page).toHaveURL(/\/\?mode=no-tools$/);
  await expect(cards(page)).toHaveCount(2);

  await page.goto("/?mode=no-tools&size=1K");
  await expect(page.getByRole("button", { name: /No-Tools/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: /^1K/ })).toHaveAttribute("aria-pressed", "true");
  await expect(cards(page)).toHaveCount(1);
});

test("a filtered view without match offers to clear the filters", async ({ page }) => {
  await page.goto("/?mode=agentic&size=4K");
  await expect(page.getByText("No prompt matches these filters.")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(cards(page)).toHaveCount(3);
});

test("the prompt page shows the exact prompt, its entry and its run", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Tiny Counter/ }).click();
  await expect(page).toHaveURL(/\/p\/tiny-counter$/);

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tiny Counter");
  const text = readFileSync(path.join(FIXTURES, "prompts/tiny-counter/PROMPT.md"), "utf8");
  expect(await page.getByTestId("prompt-text").textContent()).toBe(text);
  await expect(page.getByText("119 bytes")).toBeVisible();
  await expect(page.getByTestId("description")).toContainText("A test entry with a published app.");
  await expect(page.getByText("42 s")).toBeVisible();
});

test("the copy button copies the exact prompt text", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/p/tiny-counter");
  await page.getByRole("button", { name: "Copy prompt" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  const text = readFileSync(path.join(FIXTURES, "prompts/tiny-counter/PROMPT.md"), "utf8");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(text);
});

test("an unknown prompt shows a not-found page", async ({ page }) => {
  await page.goto("/p/does-not-exist");
  await expect(page.getByRole("heading", { name: "Prompt not found" })).toBeVisible();
  await page.getByRole("link", { name: "Back to all prompts" }).click();
  await expect(cards(page)).toHaveCount(3);
});

test("an unreachable API shows an error and Retry recovers", async ({ page }) => {
  await page.route("**/api/**", (route) => route.abort());
  await page.goto("/");
  await expect(page.getByText("The catalog could not be loaded.")).toBeVisible();
  await expect(page.getByTestId("mosaic")).toHaveCount(0);

  await page.unroute("**/api/**");
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(cards(page)).toHaveCount(3);
});
