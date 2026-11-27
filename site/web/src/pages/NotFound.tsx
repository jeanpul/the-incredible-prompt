import { Link } from "react-router";

export function NotFound({ what = "Page" }: { what?: string }) {
  return (
    <div className="py-16 text-center">
      <h1 className="text-2xl font-semibold">{what} not found</h1>
      <Link to="/" className="mt-4 inline-block text-amber-700 underline dark:text-amber-400">
        Back to all prompts
      </Link>
    </div>
  );
}
