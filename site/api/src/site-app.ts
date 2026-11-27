// The site's origin: the read-only catalog API, the screenshots and, when it
// is built, the web front end. It never serves app files.
import { and, asc, count, desc, eq, type SQL } from "drizzle-orm";
import { Hono } from "hono";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { MODE_LABELS, MODES, SIZES } from "../../../scripts/lib/entry.mjs";
import { contentType, resolveAppFile } from "../../../scripts/lib/static.mjs";
import type { Db } from "./db/index.ts";
import { prompts, type PromptRow } from "./db/schema.ts";

export interface SiteOptions {
  db: Db;
  root: string;
  demoOrigin: string;
  webDist?: string;
}

const SIZE_NAMES = SIZES.map((s) => s.name);
const FILTERS = ["mode", "size", "tool", "model"] as const;
type Filter = (typeof FILTERS)[number];

function listItem(row: PromptRow, demoOrigin: string) {
  return {
    slug: row.slug,
    title: row.title,
    author: row.author,
    category: row.category,
    mode: row.mode,
    size: row.size,
    promptBytes: row.promptBytes,
    tool: row.tool,
    model: row.model,
    hasApp: row.hasApp,
    screenshotUrl: row.hasApp ? `/screenshots/${row.slug}.png` : null,
    demoUrl: row.hasApp ? `${demoOrigin}/${row.slug}/` : null,
  };
}

function detail(row: PromptRow, demoOrigin: string) {
  return {
    ...listItem(row, demoOrigin),
    effort: row.effort,
    extraTools: row.extraTools,
    promptText: row.promptText,
    promptSha256: row.promptSha256,
    description: row.description,
    run: row.hasApp
      ? {
          tool: row.runTool,
          model: row.runModel,
          claudeCodeVersion: row.runClaudeCodeVersion,
          startedAt: row.runStartedAt,
          durationSeconds: row.runDurationSeconds,
          costUsd: row.runCostUsd,
        }
      : null,
  };
}

export function createSiteApp({ db, root, demoOrigin, webDist }: SiteOptions) {
  const app = new Hono();

  app.get("/api/prompts", (c) => {
    const query = Object.fromEntries(FILTERS.map((name) => [name, c.req.query(name)])) as Record<Filter, string | undefined>;
    if (query.mode !== undefined && !MODES.includes(query.mode)) {
      return c.json({ error: `unknown mode "${query.mode}": valid modes are ${MODES.join(", ")}` }, 400);
    }
    if (query.size !== undefined && !SIZE_NAMES.includes(query.size)) {
      return c.json({ error: `unknown size "${query.size}": valid sizes are ${SIZE_NAMES.join(", ")}` }, 400);
    }
    const where: SQL[] = [];
    for (const name of FILTERS) {
      const value = query[name];
      if (value !== undefined) where.push(eq(prompts[name], value));
    }
    const rows = db
      .select()
      .from(prompts)
      .where(and(...where))
      .orderBy(asc(prompts.title), asc(prompts.slug))
      .all();
    return c.json(rows.map((row) => listItem(row, demoOrigin)));
  });

  app.get("/api/prompts/:slug", (c) => {
    const row = db.select().from(prompts).where(eq(prompts.slug, c.req.param("slug"))).get();
    if (!row) return c.json({ error: `no prompt "${c.req.param("slug")}"` }, 404);
    return c.json(detail(row, demoOrigin));
  });

  app.get("/api/facets", (c) => {
    const values = (name: Filter, order?: readonly string[]) => {
      const rows = db
        .select({ value: prompts[name], count: count() })
        .from(prompts)
        .groupBy(prompts[name])
        .orderBy(desc(count()), asc(prompts[name]))
        .all();
      return order ? rows.sort((a, b) => order.indexOf(a.value) - order.indexOf(b.value)) : rows;
    };
    return c.json({
      mode: values("mode", MODES).map((m) => ({ ...m, label: MODE_LABELS[m.value as keyof typeof MODE_LABELS] })),
      size: values("size", SIZE_NAMES),
      tool: values("tool"),
      model: values("model"),
    });
  });

  app.all("/api/*", (c) => c.json({ error: "not found" }, 404));

  app.get("/screenshots/:file", (c) => {
    const slug = c.req.param("file").match(/^([a-z0-9]+(?:-[a-z0-9]+)*)\.png$/)?.[1];
    const row = slug ? db.select({ hasApp: prompts.hasApp }).from(prompts).where(eq(prompts.slug, slug)).get() : undefined;
    const file = slug && path.join(root, "published", slug, "screenshot.png");
    if (!row?.hasApp || !file || !existsSync(file)) return c.json({ error: "no screenshot" }, 404);
    return c.body(new Uint8Array(readFileSync(file)), 200, { "Content-Type": "image/png" });
  });

  // The built front end: its files, and its index.html for every other page
  // URL, so that /p/<slug> can be opened directly.
  if (webDist && existsSync(path.join(webDist, "index.html"))) {
    const index = path.join(webDist, "index.html");
    app.get("*", (c) => {
      if (c.req.path.startsWith("/screenshots/")) return c.json({ error: "no screenshot" }, 404);
      const file =resolveAppFile(webDist, new URL(c.req.url).pathname.slice(1)) ?? index;
      return c.body(new Uint8Array(readFileSync(file)), 200, { "Content-Type": contentType(file) });
    });
  }

  return app;
}
