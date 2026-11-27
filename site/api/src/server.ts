// npm run site:start
// Runs the site (API, screenshots, built front end) on PORT and the demo
// server for published apps on DEMO_PORT, which is another origin.
import { serve } from "@hono/node-server";
import path from "node:path";
import { openDb } from "./db/index.ts";
import { createDemoApp } from "./demo-app.ts";
import { REPO_ROOT, WEB_DIST } from "./paths.ts";
import { createSiteApp } from "./site-app.ts";

const port = Number(process.env.PORT ?? 3000);
const demoPort = Number(process.env.DEMO_PORT ?? 3001);
const demoOrigin = (process.env.DEMO_ORIGIN ?? `http://localhost:${demoPort}`).replace(/\/$/, "");
const root = path.resolve(process.env.TIP_ROOT ?? REPO_ROOT);

const db = openDb();
const site = createSiteApp({ db, root, demoOrigin, webDist: WEB_DIST });
const demo = createDemoApp({ db, root });

serve({ fetch: site.fetch, port }, () => console.log(`TIP site on http://localhost:${port}`));
serve({ fetch: demo.fetch, port: demoPort }, () => console.log(`TIP demos on http://localhost:${demoPort} (public origin ${demoOrigin})`));
