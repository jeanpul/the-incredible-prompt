import { FACETS, type FacetName, type Facets } from "../api.ts";

const TITLES: Record<FacetName, string> = { mode: "Mode", size: "Size", tool: "Tool", model: "Model" };

interface Props {
  facets: Facets;
  selected: URLSearchParams;
  onChange: (name: FacetName, value: string | null) => void;
}

function Chip({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-sm transition ${
        pressed
          ? "border-amber-600 bg-amber-600 text-white"
          : "border-stone-300 bg-white text-stone-700 hover:border-amber-500 dark:border-stone-600 dark:bg-stone-900 dark:text-stone-200"
      }`}
    >
      {children}
    </button>
  );
}

export function Filters({ facets, selected, onChange }: Props) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {FACETS.map((name) => {
        const current = selected.get(name);
        return (
          <fieldset key={name} className="min-w-0">
            <legend className="mb-2 text-sm font-semibold text-stone-700 dark:text-stone-300">{TITLES[name]}</legend>
            <div className="flex flex-wrap gap-2">
              <Chip pressed={!current} onClick={() => onChange(name, null)}>
                All
              </Chip>
              {facets[name].map((facet) => (
                <Chip key={facet.value} pressed={current === facet.value} onClick={() => onChange(name, facet.value)}>
                  {facet.label ?? facet.value} <span className="opacity-70">{facet.count}</span>
                </Chip>
              ))}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
