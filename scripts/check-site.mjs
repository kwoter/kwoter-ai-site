// Offline checks for the GitHub Pages site: live URLs, lastmod, homepage SEO, robots, llms.txt, IndexNow key.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { lastmodFor, ORIGIN } from "./lastmod.mjs";
import { findKey, sitemapUrls } from "./indexnow.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const fail = (msg) => errors.push(msg);

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    if (name === ".git" || name === "_next" || name === "node_modules") continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, acc);
    else if (name === "index.html") acc.push(path);
  }
  return acc;
}

function urlFor(file) {
  const rel = relative(ROOT, file).split("\\").join("/");
  if (rel === "index.html") return `${ORIGIN}/`;
  return `${ORIGIN}/${rel.slice(0, -"index.html".length)}`;
}

const live = walk(ROOT)
  .filter((file) => !relative(ROOT, file).startsWith("404/") && relative(ROOT, file) !== "404.html")
  .map(urlFor)
  .sort();

const held = ["ai-claims", "ai-compliance", "ai-finance-admin"];
for (const slug of held) {
  if (live.some((url) => url.includes(`/${slug}/`))) fail(`Held page is live: ${slug}`);
}

let urls = [];
try {
  urls = sitemapUrls(ROOT);
} catch (err) {
  fail(err.message);
}

const xml = readFileSync(join(ROOT, "sitemap.xml"), "utf8");
if (!xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')) fail("sitemap.xml is missing the XML declaration");
const lastmods = [...xml.matchAll(/<lastmod>([^<]*)<\/lastmod>/g)].map((m) => m[1]);
if (urls.length && lastmods.length !== urls.length) fail("Every sitemap URL needs a lastmod");
for (const date of lastmods) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) fail(`Bad lastmod: ${date}`);
}

const missing = live.filter((url) => !urls.includes(url));
const extra = urls.filter((url) => !live.includes(url));
if (missing.length) fail(`Sitemap is missing live pages: ${missing.join(", ")}`);
if (extra.length) fail(`Sitemap lists pages that are not live: ${extra.join(", ")}`);
for (const url of urls) {
  const expected = lastmodFor(ROOT, url);
  const got = xml.match(new RegExp(`<loc>${url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</loc><lastmod>([^<]+)</lastmod>`));
  if (!got) fail(`Could not read lastmod for ${url}`);
  else if (got[1] !== expected) fail(`${url} lastmod is ${got[1]}, expected ${expected}`);
}

const html = readFileSync(join(ROOT, "index.html"), "utf8");
const head = html.slice(0, html.indexOf("</head>"));
const canonicals = [...head.matchAll(/<link rel="canonical" href="([^"]+)"\s*\/?>/g)].map((m) => m[1]);
if (canonicals.length !== 1 || canonicals[0] !== `${ORIGIN}/`) fail(`Homepage canonical is ${JSON.stringify(canonicals)}`);
const ld = [...head.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g)].map((m) => m[1]);
if (ld.length !== 1) fail(`Homepage head has ${ld.length} JSON-LD blocks`);
else {
  const graph = JSON.parse(ld[0]);
  const types = graph["@graph"].map((node) => node["@type"]);
  for (const type of ["Organization", "WebSite", "SoftwareApplication"]) {
    if (!types.includes(type)) fail(`Homepage JSON-LD is missing ${type}`);
  }
  const org = graph["@graph"].find((node) => node["@type"] === "Organization");
  if (org["@id"] !== `${ORIGIN}/#org`) fail("Organization @id does not match subpages");
  if (org.logo !== `${ORIGIN}/media/kwoter-mark.png`) fail("Organization logo does not match subpages");
  if (org.url !== `${ORIGIN}/`) fail("Organization url does not match subpages");
  if (org.name !== "Kwoter AI") fail("Organization name does not match subpages");
  const blob = JSON.stringify(graph);
  if (/payroll|£|fourteen|14 AI/i.test(blob)) fail("Homepage JSON-LD includes a payroll figure or an agent count");
  if (!blob.includes("1039951")) fail("Homepage JSON-LD is missing the FCA firm reference number");
}

const txt = readFileSync(join(ROOT, "index.txt"), "utf8");
if (!txt.includes('"rel":"canonical"') || !txt.includes("application/ld+json")) {
  fail("index.txt metadata flight is missing the canonical or JSON-LD");
}
if (!html.includes('\\"rel\\":\\"canonical\\"') || !html.includes("application/ld+json")) {
  fail("index.html metadata flight is missing the canonical or JSON-LD");
}

const robots = readFileSync(join(ROOT, "robots.txt"), "utf8");
for (const agent of ["Bingbot", "OAI-SearchBot", "GPTBot", "ChatGPT-User", "PerplexityBot", "ClaudeBot", "Claude-SearchBot", "Google-Extended", "Applebot-Extended"]) {
  if (!robots.includes(`User-agent: ${agent}`)) fail(`robots.txt does not name ${agent}`);
}
if (!robots.includes("Sitemap: https://www.kwoter.ai/sitemap.xml")) fail("robots.txt is missing the sitemap line");
if (/^\s*Disallow:/im.test(robots)) fail("robots.txt disallows something");

const llms = readFileSync(join(ROOT, "llms.txt"), "utf8");
if (/payroll|£|fourteen|14 AI/i.test(llms)) fail("llms.txt includes a payroll figure or an agent count");
for (const fact of ["1039951", "u2us@kwoter.co.uk", "Acturis", "Pricing is to be announced"]) {
  if (!llms.includes(fact)) fail(`llms.txt is missing ${fact}`);
}
for (const url of live) {
  if (!llms.includes(url)) fail(`llms.txt does not link ${url}`);
}

try {
  const { key, file } = findKey(ROOT);
  if (key.length !== 32) fail(`IndexNow key length is ${key.length}`);
  if (readFileSync(join(ROOT, file), "utf8") !== key) fail("IndexNow key file contents do not match the filename");
} catch (err) {
  fail(err.message);
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`Site checks passed (${live.length} live URLs).`);
