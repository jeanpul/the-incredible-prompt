import { useCallback, useEffect, useState } from "react";

export interface PromptItem {
  slug: string;
  title: string;
  author: string;
  category: string;
  mode: string;
  size: string;
  promptBytes: number;
  tool: string;
  model: string;
  hasApp: boolean;
  screenshotUrl: string | null;
  demoUrl: string | null;
}

export interface RunDetails {
  tool: string | null;
  model: string | null;
  claudeCodeVersion: string | null;
  startedAt: string | null;
  durationSeconds: number | null;
  costUsd: number | null;
}

export interface PromptDetail extends PromptItem {
  effort: string | null;
  extraTools: string[];
  promptText: string;
  promptSha256: string;
  description: string;
  run: RunDetails | null;
}

export interface FacetValue {
  value: string;
  count: number;
  label?: string;
}

export type FacetName = "mode" | "size" | "tool" | "model";
export type Facets = Record<FacetName, FacetValue[]>;
export const FACETS: FacetName[] = ["mode", "size", "tool", "model"];

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface ApiState<T> {
  data: T | undefined;
  error: ApiError | Error | undefined;
  loading: boolean;
  retry: () => void;
}

// Fetches a JSON URL of the API, with loading, error and retry states.
export function useApi<T>(url: string): ApiState<T> {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<Omit<ApiState<T>, "retry">>({ data: undefined, error: undefined, loading: true });

  useEffect(() => {
    const controller = new AbortController();
    setState({ data: undefined, error: undefined, loading: true });
    fetch(url, { signal: controller.signal, headers: { Accept: "application/json" } })
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new ApiError(res.status, body.error ?? res.statusText);
        }
        return res.json() as Promise<T>;
      })
      .then((data) => setState({ data, error: undefined, loading: false }))
      .catch((error: Error) => {
        if (!controller.signal.aborted) setState({ data: undefined, error, loading: false });
      });
    return () => controller.abort();
  }, [url, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, retry };
}
