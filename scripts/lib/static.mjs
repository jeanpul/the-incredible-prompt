// Rules for serving a published app, shared by the publish command (for its
// screenshot) and the site's demo server. Generated apps are untrusted code.
import { realpathSync, statSync } from "node:fs";
import path from "node:path";

// Every response that carries app code runs it in an opaque origin, even when
// the app is opened alone in a tab: no cookies, no storage, no access to the
// site's origin.
export const SANDBOX_CSP =
  "sandbox allow-scripts allow-forms allow-modals allow-popups allow-pointer-lock allow-downloads";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".htm": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".wasm": "application/wasm",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
};

export function contentType(file) {
  return TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream";
}

function isInside(root, target) {
  const relative = path.relative(root, target);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

// Resolves a URL path (still percent-encoded, relative to the app root) to a
// file inside appDir, or returns null. A folder resolves to its index.html.
// Paths that leave appDir, by "..", by encoding or by a symbolic link, are
// rejected.
export function resolveAppFile(appDir, urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  if (decoded.includes("\0") || decoded.includes("\\")) return null;
  if (decoded.split("/").some((segment) => segment === "..")) return null;

  let root;
  try {
    root = realpathSync(appDir);
  } catch {
    return null;
  }
  let target = path.resolve(root, `.${path.posix.sep}${decoded}`);
  if (!isInside(root, target)) return null;
  try {
    if (statSync(target).isDirectory()) target = path.join(target, "index.html");
    const real = realpathSync(target);
    if (!isInside(root, real) || !statSync(real).isFile()) return null;
    return real;
  } catch {
    return null;
  }
}
