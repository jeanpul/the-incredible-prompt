// The demo origin: serves the files of published apps, and nothing else.
// Generated apps are untrusted code, so this server runs on another origin
// than the site and sandboxes every response.
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { readFileSync } from "node:fs";
import path from "node:path";
import { contentType, resolveAppFile, SANDBOX_CSP } from "../../../scripts/lib/static.mjs";
import type { Db } from "./db/index.ts";
import { prompts } from "./db/schema.ts";

export interface DemoOptions {
  db: Db;
  root: string;
}

const APP_PATH = /^\/([a-z0-9]+(?:-[a-z0-9]+)*)(\/.*)?$/;

export function createDemoApp({ db, root }: DemoOptions) {
  const app = new Hono();

  app.use("*", async (c, next) => {
    await next();
    c.res.headers.set("Content-Security-Policy", SANDBOX_CSP);
    c.res.headers.set("X-Content-Type-Options", "nosniff");
    c.res.headers.set("Referrer-Policy", "no-referrer");
    c.res.headers.delete("Set-Cookie");
  });

  app.all("*", (c) => {
    if (c.req.method !== "GET" && c.req.method !== "HEAD") {
      return c.text("Method Not Allowed", 405, { Allow: "GET, HEAD" });
    }
    const match = new URL(c.req.url).pathname.match(APP_PATH);
    if (!match) return c.text("Not Found", 404);
    const [, slug, rest] = match;

    const row = db.select({ hasApp: prompts.hasApp }).from(prompts).where(eq(prompts.slug, slug)).get();
    if (!row?.hasApp) return c.text("Not Found", 404);
    // Relative URLs inside the app need the trailing slash.
    if (rest === undefined) return c.redirect(`/${slug}/`, 301);

    const file = resolveAppFile(path.join(root, "published", slug, "app"), rest.slice(1));
    if (!file) return c.text("Not Found", 404);
    const body = readFileSync(file);
    const headers = { "Content-Type": contentType(file), "Content-Length": String(body.length) };
    return c.req.method === "HEAD" ? c.body(null, 200, headers) : c.body(new Uint8Array(body), 200, headers);
  });

  return app;
}
