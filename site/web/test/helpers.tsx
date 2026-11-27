import { render } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { vi } from "vitest";
import { App } from "../src/App.tsx";
import type { Facets, PromptDetail, PromptItem } from "../src/api.ts";

export const GROOVEBOX: PromptItem = {
  slug: "pocket-groovebox",
  title: "Pocket Groovebox",
  author: "your-handle",
  category: "TIP No-Tools 1K",
  mode: "no-tools",
  size: "1K",
  promptBytes: 947,
  tool: "claude-code",
  model: "claude-opus-5-5",
  hasApp: true,
  screenshotUrl: "/screenshots/pocket-groovebox.png",
  demoUrl: "http://localhost:3001/pocket-groovebox/",
};

export const TODO: PromptItem = {
  ...GROOVEBOX,
  slug: "todo-agent",
  title: "Todo Agent",
  category: "TIP Agentic 1K",
  mode: "agentic",
  promptBytes: 100,
  hasApp: false,
  screenshotUrl: null,
  demoUrl: null,
};

export const GROOVEBOX_DETAIL: PromptDetail = {
  ...GROOVEBOX,
  effort: null,
  extraTools: [],
  promptText: "Build a groovebox.\n  Keep   the spaces.\n",
  promptSha256: "f".repeat(64),
  description: "# Pocket Groovebox\n\nA **drum machine**.\n\n<script>window.__injected = true</script>\n\n<img src=x onerror=\"window.__injected = true\">\n\nAfter the HTML.",
  run: { tool: "claude-code", model: "claude-opus-5-5", claudeCodeVersion: "2.1.332", startedAt: "2026-11-27T10:33:00.431Z", durationSeconds: 242, costUsd: 0.551742 },
};

export const FACETS: Facets = {
  mode: [
    { value: "no-tools", count: 1, label: "No-Tools" },
    { value: "agentic", count: 1, label: "Agentic" },
  ],
  size: [{ value: "1K", count: 2 }],
  tool: [{ value: "claude-code", count: 2 }],
  model: [{ value: "claude-opus-5-5", count: 2 }],
};

type Reply = unknown | ((url: URL) => unknown) | { status: number; body: unknown };

// Stubs fetch with replies keyed by URL path. A reply can depend on the
// query, or be an error status. Unknown paths fail like a network error.
export function mockApi(routes: Record<string, Reply>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input), "http://localhost");
    if (!(url.pathname in routes)) throw new TypeError("Failed to fetch");
    let reply = routes[url.pathname];
    if (typeof reply === "function") reply = (reply as (url: URL) => unknown)(url);
    if (reply && typeof reply === "object" && "status" in reply && "body" in reply) {
      const { status, body } = reply as { status: number; body: unknown };
      return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
    }
    return new Response(JSON.stringify(reply), { status: 200, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname + location.search}</output>;
}

export function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <LocationProbe />
    </MemoryRouter>,
  );
}
