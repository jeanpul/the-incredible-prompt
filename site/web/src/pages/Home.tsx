import { useSearchParams } from "react-router";
import { FACETS, useApi, type FacetName, type Facets, type PromptItem } from "../api.ts";
import { ErrorMessage } from "../components/ErrorMessage.tsx";
import { Filters } from "../components/Filters.tsx";
import { PromptCard } from "../components/PromptCard.tsx";

export function Home() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = new URLSearchParams();
  for (const name of FACETS) {
    const value = searchParams.get(name);
    if (value) filters.set(name, value);
  }
  const query = filters.toString();
  const facets = useApi<Facets>("/api/facets");
  const list = useApi<PromptItem[]>(`/api/prompts${query ? `?${query}` : ""}`);

  const change = (name: FacetName, value: string | null) => {
    const next = new URLSearchParams(filters);
    if (value) next.set(name, value);
    else next.delete(name);
    setSearchParams(next);
  };

  if (facets.error || list.error) {
    return (
      <ErrorMessage
        message="The catalog could not be loaded."
        onRetry={() => {
          facets.retry();
          list.retry();
        }}
      />
    );
  }

  return (
    <div className="space-y-8">
      {facets.data && <Filters facets={facets.data} selected={filters} onChange={change} />}
      {list.loading && <p className="text-stone-500">Loading…</p>}
      {list.data && list.data.length === 0 && (
        <div className="rounded-lg border border-dashed border-stone-300 p-8 text-center dark:border-stone-700">
          {query ? (
            <>
              <p>No prompt matches these filters.</p>
              <button type="button" onClick={() => setSearchParams({})} className="mt-4 rounded-md bg-amber-600 px-4 py-2 font-medium text-white hover:bg-amber-700">
                Clear filters
              </button>
            </>
          ) : (
            <p>No prompt in the catalog yet.</p>
          )}
        </div>
      )}
      {list.data && list.data.length > 0 && (
        <ul data-testid="mosaic" className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {list.data.map((prompt) => (
            <PromptCard key={prompt.slug} prompt={prompt} />
          ))}
        </ul>
      )}
    </div>
  );
}
