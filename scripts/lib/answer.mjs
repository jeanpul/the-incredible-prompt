// Turns a No-Tools answer into an app.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

// The answer should be a bare HTML document. A single fenced ```html block
// is accepted too, but flagged, since the prompt did not get the format right.
export function extractHtml(answer) {
  const trimmed = answer.trim();
  if (/^(<!doctype html|<html)/i.test(trimmed)) return { html: trimmed + "\n" };

  const fenced = [...trimmed.matchAll(/```html\s*\n([\s\S]*?)\n```/gi)];
  if (fenced.length === 1) {
    return {
      html: fenced[0][1].trim() + "\n",
      warning: "the HTML was wrapped in a code fence or surrounded by text; it was extracted",
    };
  }
  return { html: null, warning: "no single HTML document found in the answer; see answer.md" };
}

// Writes answer.md and, when the answer holds an HTML document, app/index.html.
export function saveAnswer(answer, outDir) {
  writeFileSync(path.join(outDir, "answer.md"), answer);
  const { html, warning } = extractHtml(answer);
  if (html) {
    mkdirSync(path.join(outDir, "app"), { recursive: true });
    writeFileSync(path.join(outDir, "app", "index.html"), html);
  }
  return { app: html ? "app/index.html" : null, warnings: warning ? [warning] : [] };
}
