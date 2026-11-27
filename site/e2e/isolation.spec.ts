import { expect, test } from "@playwright/test";
import { DEMO } from "./playwright.config.ts";

test("the app runs in a sandboxed iframe loaded from the demo origin", async ({ page }) => {
  await page.goto("/p/tiny-counter");
  const frame = page.locator("iframe");
  await expect(frame).toHaveAttribute("src", `${DEMO}/tiny-counter/`);
  const sandbox = (await frame.getAttribute("sandbox"))!.split(" ");
  expect(sandbox).toContain("allow-scripts");
  expect(sandbox).not.toContain("allow-same-origin");

  const app = page.frameLocator("iframe");
  await app.getByRole("button", { name: "+" }).click();
  await expect(app.locator("#count")).toHaveText("1");
});

test("Open in a new tab opens the app alone at its demo URL", async ({ page, context }) => {
  await page.goto("/p/tiny-counter");
  const [tab] = await Promise.all([context.waitForEvent("page"), page.getByRole("link", { name: "Open in a new tab" }).click()]);
  await tab.waitForLoadState();
  expect(tab.url()).toBe(`${DEMO}/tiny-counter/`);
  await expect(tab.getByRole("button", { name: "+" })).toBeVisible();
});

test("demo responses carry the sandbox header", async ({ request }) => {
  for (const url of [`${DEMO}/tiny-counter/`, `${DEMO}/tiny-counter/app.js`, `${DEMO}/does-not-exist/`]) {
    const res = await request.get(url);
    const csp = res.headers()["content-security-policy"];
    expect(csp, url).toMatch(/^sandbox /);
    expect(csp).toContain("allow-scripts");
    expect(csp).not.toContain("allow-same-origin");
    expect(res.headers()["set-cookie"]).toBeUndefined();
  }
});

test("an app opened alone runs in an opaque origin", async ({ page }) => {
  await page.goto(`${DEMO}/tiny-counter/`);
  await page.getByRole("button", { name: "+" }).click();
  await expect(page.locator("#count")).toHaveText("1");

  const access = await page.evaluate(() => {
    const attempt = (read: () => unknown) => {
      try {
        read();
        return "allowed";
      } catch (error) {
        return (error as Error).name;
      }
    };
    return { origin: window.origin, cookie: attempt(() => document.cookie), storage: attempt(() => window.localStorage) };
  });
  expect(access).toEqual({ origin: "null", cookie: "SecurityError", storage: "SecurityError" });
});

test("the site's origin does not serve app files", async ({ request }) => {
  const res = await request.get("/tiny-counter/app.js");
  expect(await res.text()).not.toContain("getElementById");
});

test("HTML in an entry description runs no script and creates no image", async ({ page }) => {
  const dialogs: string[] = [];
  page.on("dialog", (dialog) => {
    dialogs.push(dialog.message());
    void dialog.dismiss();
  });
  await page.goto("/p/markdown-trap");
  const description = page.getByTestId("description");
  await expect(description).toContainText("The text after the HTML is still shown.");

  await expect(description.locator("script, img")).toHaveCount(0);
  await expect(page.locator('img[src="x"]')).toHaveCount(0);
  expect(await page.evaluate(() => (window as { __injected?: boolean }).__injected)).toBeUndefined();
  expect(dialogs).toEqual([]);
});
