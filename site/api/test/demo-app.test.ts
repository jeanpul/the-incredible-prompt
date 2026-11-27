import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { createDemoApp } from "../src/demo-app.ts";
import { catalogOf, FIXTURE_REPO } from "./helpers.ts";

function demoApp() {
  const { db } = catalogOf(FIXTURE_REPO);
  return createDemoApp({ db, root: FIXTURE_REPO });
}

const APP = path.join(FIXTURE_REPO, "published/tiny-counter/app");

test("serves an app's index.html and its other files", async () => {
  const res = await demoApp().request("/tiny-counter/");
  expect(res.status).toBe(200);
  expect(res.headers.get("content-type")).toBe("text/html; charset=utf-8");
  expect(await res.text()).toBe(readFileSync(path.join(APP, "index.html"), "utf8"));

  const js = await demoApp().request("/tiny-counter/app.js");
  expect(js.headers.get("content-type")).toMatch(/^text\/javascript/);
  expect(await js.text()).toBe(readFileSync(path.join(APP, "app.js"), "utf8"));
});

test("redirects the app URL without trailing slash", async () => {
  const res = await demoApp().request("/tiny-counter");
  expect(res.status).toBe(301);
  expect(res.headers.get("location")).toBe("/tiny-counter/");
});

test("HEAD is answered without body", async () => {
  const res = await demoApp().request("/tiny-counter/app.js", { method: "HEAD" });
  expect(res.status).toBe(200);
  expect(await res.text()).toBe("");
});

test("unknown slugs, unpublished prompts and missing files are 404", async () => {
  for (const url of ["/does-not-exist/", "/todo-agent/", "/tiny-counter/missing.js", "/", "/Tiny-Counter/"]) {
    expect((await demoApp().request(url)).status, url).toBe(404);
  }
});

test("write requests are refused with 405", async () => {
  for (const method of ["POST", "PUT", "DELETE", "PATCH"]) {
    const res = await demoApp().request("/tiny-counter/", { method });
    expect(res.status, method).toBe(405);
    expect(res.headers.get("allow")).toBe("GET, HEAD");
  }
});

test("paths that leave the app folder are 404, however they are encoded", async () => {
  const attempts = [
    "/tiny-counter/../../run.json",
    "/tiny-counter/..%2f..%2frun.json",
    "/tiny-counter/%2e%2e/%2e%2e/run.json",
    "/tiny-counter/%2e%2e%2f%2e%2e%2frun.json",
    "/tiny-counter/%252e%252e%252f%252e%252e%252frun.json",
    "/tiny-counter/..%5c..%5crun.json",
    "/tiny-counter/%2e%2e%2f%2e%2e%2f..%2f..%2fprompts%2ftiny-counter%2fPROMPT.md",
    "/tiny-counter/app.js%00.html",
    "/tiny-counter/%E0%A4%A",
  ];
  for (const url of attempts) {
    const res = await demoApp().request(url);
    expect(res.status, url).toBe(404);
    expect(await res.text(), url).not.toContain("promptSha256");
  }
});

test("every response is sandboxed and none sets a cookie", async () => {
  for (const [url, method] of [["/tiny-counter/", "GET"], ["/tiny-counter/app.js", "GET"], ["/nope/", "GET"], ["/tiny-counter/", "POST"]]) {
    const res = await demoApp().request(url, { method });
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp, url).toMatch(/^sandbox /);
    expect(csp).toContain("allow-scripts");
    expect(csp).not.toContain("allow-same-origin");
    expect(res.headers.get("set-cookie")).toBeNull();
  }
});
