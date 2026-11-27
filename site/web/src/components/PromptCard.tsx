import { Link } from "react-router";
import type { PromptItem } from "../api.ts";

export function NotGenerated({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center bg-stone-100 text-stone-500 dark:bg-stone-800 dark:text-stone-400 ${className}`}>
      Not generated yet
    </div>
  );
}

export function PromptCard({ prompt }: { prompt: PromptItem }) {
  return (
    <li>
      <Link
        to={`/p/${prompt.slug}`}
        className="group block overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm transition hover:shadow-md focus-visible:outline-2 focus-visible:outline-amber-500 dark:border-stone-700 dark:bg-stone-900"
      >
        {prompt.screenshotUrl ? (
          <img src={prompt.screenshotUrl} alt={`Screenshot of ${prompt.title}`} loading="lazy" className="aspect-[8/5] w-full object-cover object-top" />
        ) : (
          <NotGenerated className="aspect-[8/5] w-full" />
        )}
        <div className="space-y-1 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">{prompt.category}</p>
          <h2 className="text-lg font-semibold group-hover:underline">{prompt.title}</h2>
          <p className="text-sm text-stone-600 dark:text-stone-400">by {prompt.author}</p>
          <p className="flex flex-wrap justify-between gap-x-4 text-sm text-stone-600 dark:text-stone-400">
            <span>
              {prompt.tool} · {prompt.model}
            </span>
            <span>{prompt.promptBytes} bytes</span>
          </p>
        </div>
      </Link>
    </li>
  );
}
