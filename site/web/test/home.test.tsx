import { fireEvent, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { FACETS, GROOVEBOX, mockApi, renderAt, TODO } from "./helpers.tsx";

const byMode = (url: URL) => [GROOVEBOX, TODO].filter((p) => !url.searchParams.get("mode") || p.mode === url.searchParams.get("mode"));

test("a published prompt card shows its screenshot and details and links to its page", async () => {
  mockApi({ "/api/facets": FACETS, "/api/prompts": [GROOVEBOX] });
  renderAt("/");
  const link = await screen.findByRole("link", { name: /Pocket Groovebox/ });
  expect(link.getAttribute("href")).toBe("/p/pocket-groovebox");

  const card = within(link);
  expect(card.getByRole("img").getAttribute("src")).toBe("/screenshots/pocket-groovebox.png");
  expect(card.getByText("your-handle", { exact: false })).toBeTruthy();
  expect(card.getByText("TIP No-Tools 1K")).toBeTruthy();
  expect(card.getByText("claude-code · claude-opus-5-5")).toBeTruthy();
  expect(card.getByText("947 bytes")).toBeTruthy();

  fireEvent.click(link);
  expect(screen.getByTestId("location").textContent).toBe("/p/pocket-groovebox");
});

test("a prompt without app shows a placeholder instead of a screenshot", async () => {
  mockApi({ "/api/facets": FACETS, "/api/prompts": [TODO] });
  renderAt("/");
  const link = await screen.findByRole("link", { name: /Todo Agent/ });
  expect(within(link).queryByRole("img")).toBeNull();
  expect(within(link).getByText("Not generated yet")).toBeTruthy();
});

test("selecting a mode filters the mosaic and puts the filter in the URL", async () => {
  const fetchMock = mockApi({ "/api/facets": FACETS, "/api/prompts": byMode });
  renderAt("/");
  await screen.findByRole("link", { name: /Todo Agent/ });

  fireEvent.click(screen.getByRole("button", { name: /No-Tools/ }));
  expect(screen.getByTestId("location").textContent).toBe("/?mode=no-tools");
  await screen.findByRole("link", { name: /Pocket Groovebox/ });
  expect(screen.queryByRole("link", { name: /Todo Agent/ })).toBeNull();
  expect(fetchMock.mock.calls.map(([url]) => String(url))).toContain("/api/prompts?mode=no-tools");
});

test("filters in the URL are preselected", async () => {
  const fetchMock = mockApi({ "/api/facets": FACETS, "/api/prompts": byMode });
  renderAt("/?mode=no-tools&size=1K");
  await screen.findByRole("link", { name: /Pocket Groovebox/ });

  expect(screen.getByRole("button", { name: /No-Tools/ }).getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByRole("button", { name: /^1K/ }).getAttribute("aria-pressed")).toBe("true");
  expect(fetchMock.mock.calls.map(([url]) => String(url))).toContain("/api/prompts?mode=no-tools&size=1K");
});

test("no match says so and offers to clear the filters", async () => {
  mockApi({ "/api/facets": FACETS, "/api/prompts": (url: URL) => (url.search ? [] : [GROOVEBOX]) });
  renderAt("/?mode=agentic");
  await screen.findByText("No prompt matches these filters.");

  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  expect(screen.getByTestId("location").textContent).toBe("/");
  await screen.findByRole("link", { name: /Pocket Groovebox/ });
});

test("an API failure shows an error with a Retry button, not an empty mosaic", async () => {
  let up = false;
  const fetchMock = mockApi({});
  fetchMock.mockImplementation(async (input) => {
    if (!up) throw new TypeError("Failed to fetch");
    return Response.json(String(input).startsWith("/api/facets") ? FACETS : [GROOVEBOX]);
  });
  renderAt("/");
  await screen.findByText("The catalog could not be loaded.");
  expect(screen.queryByTestId("mosaic")).toBeNull();

  up = true;
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await screen.findByRole("link", { name: /Pocket Groovebox/ });
});

test("the mosaic uses one column on phones and more on wider screens", async () => {
  mockApi({ "/api/facets": FACETS, "/api/prompts": [GROOVEBOX, TODO] });
  renderAt("/");
  await screen.findByRole("link", { name: /Todo Agent/ });
  const classes = screen.getByTestId("mosaic").className.split(" ");
  expect(classes).toEqual(expect.arrayContaining(["grid-cols-1", "sm:grid-cols-2", "lg:grid-cols-3"]));
});
