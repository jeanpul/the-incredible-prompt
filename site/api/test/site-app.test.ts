import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { createSiteApp } from "../src/site-app.ts";
import { catalogOf, DEMO_ORIGIN, FIXTURE_REPO } from "./helpers.ts";

function siteApp(webDist?: string) {
  const { db } = catalogOf(FIXTURE_REPO);
  return createSiteApp({ db, root: FIXTURE_REPO, demoOrigin: DEMO_ORIGIN, webDist });
}

async function json(app: ReturnType<typeof siteApp>, url: string) {
  const res = await app.request(url);
  return { status: res.status, body: (await res.json()) as any };
}

describe("GET /api/prompts", () => {
  test("lists every prompt sorted by title, with app URLs when published", async () => {
    const { status, body } = await json(siteApp(), "/api/prompts");
    expect(status).toBe(200);
    expect(body.map((p: { title: string }) => p.title)).toEqual(["Markdown Trap", "Tiny Counter", "Todo Agent"]);
    expect(body[1]).toEqual({
      slug: "tiny-counter",
      title: "Tiny Counter",
      author: "fixture-author",
      category: "TIP No-Tools 1K",
      mode: "no-tools",
      size: "1K",
      promptBytes: 119,
      tool: "claude-api",
      model: "claude-opus-5-5",
      hasApp: true,
      screenshotUrl: "/screenshots/tiny-counter.png",
      demoUrl: "http://demo.test/tiny-counter/",
    });
  });

  test("a prompt without app has no screenshot or demo URL", async () => {
    const { body } = await json(siteApp(), "/api/prompts");
    expect(body[2]).toMatchObject({ slug: "todo-agent", hasApp: false, screenshotUrl: null, demoUrl: null });
  });

  test("filters by mode and size together", async () => {
    const { body } = await json(siteApp(), "/api/prompts?mode=no-tools&size=1K");
    expect(body.map((p: { slug: string }) => p.slug)).toEqual(["tiny-counter"]);
    const agentic = await json(siteApp(), "/api/prompts?mode=agentic");
    expect(agentic.body.map((p: { slug: string }) => p.slug)).toEqual(["todo-agent"]);
  });

  test("filters by tool and model", async () => {
    const { body } = await json(siteApp(), "/api/prompts?tool=claude-code&model=claude-opus-5-5");
    expect(body.map((p: { slug: string }) => p.slug)).toEqual(["markdown-trap"]);
  });

  test("an unknown mode or size is a 400 listing the valid values", async () => {
    const mode = await json(siteApp(), "/api/prompts?mode=turbo");
    expect(mode.status).toBe(400);
    expect(mode.body.error).toMatch(/no-tools, agentic, agentic\+/);
    const size = await json(siteApp(), "/api/prompts?size=2K");
    expect(size.status).toBe(400);
    expect(size.body.error).toMatch(/1K, 4K, 16K, Open/);
  });

  test("a model nobody uses gives an empty list", async () => {
    expect(await json(siteApp(), "/api/prompts?model=unknown-model")).toEqual({ status: 200, body: [] });
  });
});

describe("GET /api/prompts/<slug>", () => {
  test("returns the full prompt, its description and run details", async () => {
    const { status, body } = await json(siteApp(), "/api/prompts/tiny-counter");
    expect(status).toBe(200);
    expect(body).toMatchObject({
      slug: "tiny-counter",
      effort: null,
      extraTools: [],
      promptText: expect.stringContaining("big counter"),
      promptSha256: expect.stringMatching(/^[0-9a-f]{64}$/),
      description: expect.stringMatching(/^# Tiny Counter/),
      run: { tool: "claude-api", model: "claude-opus-5-5", claudeCodeVersion: null, startedAt: "2026-11-27T09:00:00.000Z", durationSeconds: 42, costUsd: 0.0123 },
    });
  });

  test("an unpublished prompt has no run", async () => {
    const { body } = await json(siteApp(), "/api/prompts/todo-agent");
    expect(body).toMatchObject({ effort: "high", run: null });
  });

  test("an unknown slug is a 404 with an error message", async () => {
    const { status, body } = await json(siteApp(), "/api/prompts/does-not-exist");
    expect(status).toBe(404);
    expect(body.error).toMatch(/does-not-exist/);
  });
});

describe("GET /api/facets", () => {
  test("counts the values in use, modes and sizes in rule order", async () => {
    const { body } = await json(siteApp(), "/api/facets");
    expect(body.tool).toEqual([
      { value: "claude-code", count: 2 },
      { value: "claude-api", count: 1 },
    ]);
    expect(body.mode).toEqual([
      { value: "no-tools", count: 2, label: "No-Tools" },
      { value: "agentic", count: 1, label: "Agentic" },
    ]);
    expect(body.size.map((s: { value: string }) => s.value)).toEqual(["1K", "4K"]);
    expect(body.model).toEqual([
      { value: "claude-opus-5-5", count: 2 },
      { value: "claude-sonnet-5-5", count: 1 },
    ]);
  });
});

describe("screenshots and front end", () => {
  test("serves the screenshot of a published app", async () => {
    const res = await siteApp().request("/screenshots/tiny-counter.png");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(new Uint8Array(await res.arrayBuffer()).slice(1, 4)).toEqual(new TextEncoder().encode("PNG"));
  });

  test("a prompt without screenshot is a 404", async () => {
    expect((await siteApp().request("/screenshots/todo-agent.png")).status).toBe(404);
    expect((await siteApp().request("/screenshots/..%2Fetc.png")).status).toBe(404);
  });

  test("page URLs return the built index.html", async () => {
    const dist = mkdtempSync(path.join(tmpdir(), "tip-dist-"));
    mkdirSync(path.join(dist, "assets"));
    writeFileSync(path.join(dist, "index.html"), "<!doctype html><div id=root></div>");
    writeFileSync(path.join(dist, "assets/app.js"), "console.log(1)");
    const app = siteApp(dist);

    const page = await app.request("/p/pocket-groovebox");
    expect(page.status).toBe(200);
    expect(await page.text()).toContain("<div id=root>");
    const asset = await app.request("/assets/app.js");
    expect(asset.headers.get("content-type")).toMatch(/javascript/);
    expect((await app.request("/api/nothing")).status).toBe(404);
    expect((await app.request("/screenshots/a/b")).status).toBe(404);
    expect((await app.request("/screenshots/missing.png")).status).toBe(404);
  });

  test("the site's origin never serves app files", async () => {
    expect((await siteApp().request("/tiny-counter/app.js")).status).toBe(404);
    expect((await siteApp().request("/published/tiny-counter/app/app.js")).status).toBe(404);

    const dist = mkdtempSync(path.join(tmpdir(), "tip-dist-"));
    writeFileSync(path.join(dist, "index.html"), "<!doctype html><div id=root></div>");
    const res = await siteApp(dist).request("/tiny-counter/app.js");
    expect(await res.text()).not.toContain("count");
  });
});
