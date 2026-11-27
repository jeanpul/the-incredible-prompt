import { fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { GROOVEBOX_DETAIL, mockApi, renderAt } from "./helpers.tsx";

test("shows the entry, the exact prompt text with its size, and the run details", async () => {
  mockApi({ "/api/prompts/pocket-groovebox": GROOVEBOX_DETAIL });
  renderAt("/p/pocket-groovebox");
  await screen.findByRole("heading", { level: 1, name: "Pocket Groovebox" });

  expect(screen.getByTestId("prompt-text").textContent).toBe(GROOVEBOX_DETAIL.promptText);
  expect(screen.getByText("947 bytes")).toBeTruthy();
  expect(screen.getByText("TIP No-Tools 1K")).toBeTruthy();
  expect(screen.getByText("default")).toBeTruthy();
  expect(screen.getByText("none")).toBeTruthy();
  expect(screen.getByText("2.1.332")).toBeTruthy();
  expect(screen.getByText("242 s")).toBeTruthy();
  expect(screen.getByText("$0.55")).toBeTruthy();
  expect(screen.getByText("drum machine").tagName).toBe("STRONG");
});

test("the copy button puts the exact prompt text in the clipboard", async () => {
  const writeText = vi.fn(async () => {});
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
  mockApi({ "/api/prompts/pocket-groovebox": GROOVEBOX_DETAIL });
  renderAt("/p/pocket-groovebox");

  fireEvent.click(await screen.findByRole("button", { name: "Copy prompt" }));
  await screen.findByRole("button", { name: "Copied" });
  expect(writeText).toHaveBeenCalledWith(GROOVEBOX_DETAIL.promptText);
});

test("HTML in the description is never rendered as markup", async () => {
  mockApi({ "/api/prompts/pocket-groovebox": GROOVEBOX_DETAIL });
  renderAt("/p/pocket-groovebox");
  const description = await screen.findByTestId("description");

  expect(description.querySelector("script")).toBeNull();
  expect(description.querySelector("img")).toBeNull();
  expect(description.textContent).toContain("After the HTML.");
  expect((window as { __injected?: boolean }).__injected).toBeUndefined();
});

test("the app runs in a sandboxed iframe from the demo origin, with a new-tab link", async () => {
  mockApi({ "/api/prompts/pocket-groovebox": GROOVEBOX_DETAIL });
  renderAt("/p/pocket-groovebox");
  const frame = await screen.findByTitle("Pocket Groovebox app");

  expect(frame.getAttribute("src")).toBe("http://localhost:3001/pocket-groovebox/");
  const sandbox = frame.getAttribute("sandbox")!.split(" ");
  expect(sandbox).toContain("allow-scripts");
  expect(sandbox).not.toContain("allow-same-origin");

  const link = screen.getByRole("link", { name: "Open in a new tab" });
  expect(link.getAttribute("href")).toBe("http://localhost:3001/pocket-groovebox/");
  expect(link.getAttribute("target")).toBe("_blank");
  expect(link.getAttribute("rel")).toContain("noopener");
});

test("a prompt without app says it is not generated yet", async () => {
  mockApi({ "/api/prompts/todo-agent": { ...GROOVEBOX_DETAIL, slug: "todo-agent", hasApp: false, demoUrl: null, screenshotUrl: null, run: null } });
  renderAt("/p/todo-agent");
  await screen.findByText("Not generated yet");
  expect(document.querySelector("iframe")).toBeNull();
  expect(screen.queryByRole("link", { name: "Open in a new tab" })).toBeNull();
});

test("an unknown prompt shows a not-found page that links home", async () => {
  mockApi({ "/api/prompts/does-not-exist": { status: 404, body: { error: 'no prompt "does-not-exist"' } } });
  renderAt("/p/does-not-exist");
  await screen.findByRole("heading", { name: "Prompt not found" });
  fireEvent.click(screen.getByRole("link", { name: "Back to all prompts" }));
  await waitFor(() => expect(screen.getByTestId("location").textContent).toBe("/"));
});

test("a server error offers to retry", async () => {
  mockApi({ "/api/prompts/pocket-groovebox": { status: 500, body: { error: "boom" } } });
  renderAt("/p/pocket-groovebox");
  await screen.findByText("This prompt could not be loaded.");
  expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
});
