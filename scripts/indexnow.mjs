// Submit every sitemap URL to IndexNow. The key file is the 32-hex .txt at the repo root.
// Usage: node scripts/indexnow.mjs [--dry-run]
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const HOST = "www.kwoter.ai";
const ORIGIN = `https://${HOST}`;
const dryRun = process.argv.includes("--dry-run");

export function findKey(root = ROOT) {
  const names = readdirSync(root).filter((name) => /^[a-f0-9]{32}\.txt$/.test(name));
  if (names.length !== 1) {
    throw new Error(`Expected one 32-hex IndexNow key file at the repo root, found ${names.length}: ${names.join(", ") || "(none)"}`);
  }
  const file = names[0];
  const key = file.slice(0, -4);
  const body = readFileSync(join(root, file), "utf8");
  if (body !== key) throw new Error(`${file} must contain the key and nothing else`);
  return { key, file };
}

export function sitemapUrls(root = ROOT) {
  const xml = readFileSync(join(root, "sitemap.xml"), "utf8");
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1].trim());
  if (!urls.length) throw new Error("sitemap.xml has no URLs");
  for (const url of urls) {
    if (!url.startsWith(`${ORIGIN}/`) && url !== `${ORIGIN}/`) throw new Error(`Sitemap URL is not on ${HOST}: ${url}`);
  }
  return urls;
}

async function waitForKey(key) {
  const url = `${ORIGIN}/${key}.txt`;
  const deadline = Date.now() + 20 * 60 * 1000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { redirect: "follow" });
      const text = (await res.text()).trim();
      if (res.ok && text === key) return url;
      console.log(`IndexNow key not live yet (${res.status}) at ${url}`);
    } catch (err) {
      console.log(`IndexNow key fetch failed: ${err.message}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 20000));
  }
  throw new Error(`IndexNow key file was not reachable at ${url}`);
}

async function liveUrls(urls) {
  const ok = [];
  for (const url of urls) {
    const res = await fetch(url, { redirect: "manual" });
    if (res.status === 200) ok.push(url);
    else console.warn(`Skipping ${url} (HTTP ${res.status})`);
  }
  return ok;
}

async function main() {
  const { key } = findKey();
  const urls = sitemapUrls();
  const keyLocation = `${ORIGIN}/${key}.txt`;
  if (dryRun) {
    console.log(JSON.stringify({ host: HOST, keyLocation, urlList: urls }, null, 2));
    return;
  }
  await waitForKey(key);
  const urlList = await liveUrls(urls);
  if (!urlList.length) throw new Error("No sitemap URLs returned HTTP 200");
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: HOST, key, keyLocation, urlList }),
  });
  const text = await res.text();
  console.log(`IndexNow ${res.status} ${text} (${urlList.length} URLs)`);
  if (res.status !== 200 && res.status !== 202) process.exitCode = 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
}
