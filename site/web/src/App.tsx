import { Link, Route, Routes } from "react-router";
import { Home } from "./pages/Home.tsx";
import { NotFound } from "./pages/NotFound.tsx";
import { PromptPage } from "./pages/PromptPage.tsx";

export function App() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      <header className="border-b border-stone-200 dark:border-stone-800">
        <div className="mx-auto flex max-w-6xl flex-wrap items-baseline gap-x-4 px-4 py-4">
          <Link to="/" className="text-xl font-bold">
            The Incredible Prompt
          </Link>
          <span className="text-sm text-stone-500">One file. One prompt. One app.</span>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/p/:slug" element={<PromptPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </div>
  );
}
