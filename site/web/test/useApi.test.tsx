import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { ApiError, useApi } from "../src/api.ts";

test("returns the data once loaded", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ok: 1 })));
  const { result } = renderHook(() => useApi<{ ok: number }>("/api/x"));
  expect(result.current.loading).toBe(true);
  await waitFor(() => expect(result.current.data).toEqual({ ok: 1 }));
  expect(result.current.loading).toBe(false);
  expect(result.current.error).toBeUndefined();
});

test("reports HTTP errors with their status and message", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: "no prompt" }, { status: 404 })));
  const { result } = renderHook(() => useApi("/api/x"));
  await waitFor(() => expect(result.current.error).toBeInstanceOf(ApiError));
  expect((result.current.error as ApiError).status).toBe(404);
  expect(result.current.error?.message).toBe("no prompt");
});

test("retry fetches again after a network failure", async () => {
  const fetchMock = vi
    .fn()
    .mockRejectedValueOnce(new TypeError("Failed to fetch"))
    .mockResolvedValueOnce(Response.json([1, 2]));
  vi.stubGlobal("fetch", fetchMock);
  const { result } = renderHook(() => useApi<number[]>("/api/x"));
  await waitFor(() => expect(result.current.error?.message).toBe("Failed to fetch"));

  act(() => result.current.retry());
  await waitFor(() => expect(result.current.data).toEqual([1, 2]));
  expect(result.current.error).toBeUndefined();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});
