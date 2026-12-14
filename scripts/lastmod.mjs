// Sitemap lastmod from git history. A dirty working tree uses today's UTC date,
// because that file is about to be published with this change.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

export const ORIGIN = "https://www.kwoter.ai";

export function fileForUrl(url) {
  if (!url.startsWith(ORIGIN)) throw new Error(`Off-site URL: ${url}`);
  const path = url.slice(ORIGIN.length);
  if (path === "/" || path === "") return "index.html";
  const rel = path.replace(/^\//, "").replace(/\/$/, "");
  return `${rel}/index.html`;
}

function git(dir, args) {
  return execFileSync("git", args, {
    cwd: dir,
    encoding: "utf8",
    env: { ...process.env, TZ: "UTC" },
  });
}

export function lastmodFor(dir, url) {
  const rel = fileForUrl(url);
  const abs = join(dir, rel);
  const today = new Date().toISOString().slice(0, 10);
  if (!existsSync(abs)) return today;
  let dirty = true;
  try {
    dirty = git(dir, ["status", "--porcelain", "--", rel]).trim().length > 0;
  } catch {
    dirty = true;
  }
  if (dirty) return today;
  try {
    const date = git(dir, ["log", "-1", "--format=%cs", "--", rel]).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  } catch {
    /* uncommitted file */
  }
  return today;
}

export function sitemapXml(urls, dir) {
  const body = urls
    .map((url) => `  <url><loc>${url}</loc><lastmod>${lastmodFor(dir, url)}</lastmod></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}
