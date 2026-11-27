import { useState } from "react";
import Markdown from "react-markdown";
import { useParams } from "react-router";
import { ApiError, useApi, type PromptDetail, type RunDetails } from "../api.ts";
import { ErrorMessage } from "../components/ErrorMessage.tsx";
import { NotGenerated } from "../components/PromptCard.tsx";
import { NotFound } from "./NotFound.tsx";

// Generated apps are untrusted: never add allow-same-origin here.
export const IFRAME_SANDBOX = "allow-scripts allow-forms allow-modals allow-popups allow-pointer-lock";

// The page has its own h1: headings of the description move one level down.
const DEMOTED_HEADINGS = { h1: "h2", h2: "h3", h3: "h4", h4: "h5", h5: "h6" } as const;

function Field({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold uppercase tracking-wide text-stone-500">{name}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  };
  return (
    <button type="button" onClick={copy} className="rounded-md border border-stone-300 px-3 py-1 text-sm hover:border-amber-500 dark:border-stone-600">
      {state === "copied" ? "Copied" : state === "failed" ? "Copy failed" : "Copy prompt"}
    </button>
  );
}

function Run({ run }: { run: RunDetails }) {
  return (
    <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
      <Field name="Generated with">
        {run.tool} · {run.model}
      </Field>
      {run.claudeCodeVersion && <Field name="Claude Code">{run.claudeCodeVersion}</Field>}
      {run.startedAt && <Field name="Date">{run.startedAt.slice(0, 10)}</Field>}
      {run.durationSeconds !== null && <Field name="Duration">{run.durationSeconds} s</Field>}
      {run.costUsd !== null && <Field name="Cost">${run.costUsd.toFixed(2)}</Field>}
    </dl>
  );
}

export function PromptPage() {
  const { slug = "" } = useParams();
  const { data: prompt, error, loading, retry } = useApi<PromptDetail>(`/api/prompts/${encodeURIComponent(slug)}`);

  if (error instanceof ApiError && error.status === 404) return <NotFound what="Prompt" />;
  if (error) return <ErrorMessage message="This prompt could not be loaded." onRetry={retry} />;
  if (loading || !prompt) return <p className="text-stone-500">Loading…</p>;

  return (
    <article className="space-y-10">
      <header className="space-y-4">
        <p className="text-sm font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">{prompt.category}</p>
        <h1 className="text-3xl font-bold">{prompt.title}</h1>
        <p className="text-stone-600 dark:text-stone-400">by {prompt.author}</p>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Field name="Tool">{prompt.tool}</Field>
          <Field name="Model">{prompt.model}</Field>
          <Field name="Effort">{prompt.effort ?? "default"}</Field>
          <Field name="Extra tools">{prompt.extraTools.length ? prompt.extraTools.join(", ") : "none"}</Field>
        </dl>
      </header>

      <section className="space-y-3" aria-labelledby="app-title">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="app-title" className="text-xl font-semibold">
            The app
          </h2>
          {prompt.demoUrl && (
            <a href={prompt.demoUrl} target="_blank" rel="noopener noreferrer" className="text-amber-700 underline dark:text-amber-400">
              Open in a new tab
            </a>
          )}
        </div>
        {prompt.demoUrl ? (
          <iframe
            src={prompt.demoUrl}
            sandbox={IFRAME_SANDBOX}
            title={`${prompt.title} app`}
            loading="lazy"
            className="aspect-[8/5] w-full rounded-xl border border-stone-200 bg-white dark:border-stone-700"
          />
        ) : (
          <NotGenerated className="aspect-[8/5] w-full rounded-xl" />
        )}
        {prompt.run && <Run run={prompt.run} />}
      </section>

      <section className="space-y-3" aria-labelledby="prompt-title">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="prompt-title" className="text-xl font-semibold">
            Prompt <span className="text-base font-normal text-stone-500">{prompt.promptBytes} bytes</span>
          </h2>
          <CopyButton text={prompt.promptText} />
        </div>
        <pre data-testid="prompt-text" className="whitespace-pre-wrap break-words rounded-xl bg-stone-900 p-4 text-sm text-stone-100">
          {prompt.promptText}
        </pre>
      </section>

      <section className="markdown" data-testid="description">
        <Markdown components={DEMOTED_HEADINGS}>{prompt.description}</Markdown>
      </section>
    </article>
  );
}
