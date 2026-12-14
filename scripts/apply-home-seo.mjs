// Inserts the homepage canonical and JSON-LD into the static export.
// Re-run after a fresh Next.js export of index.html / index.txt. Idempotent.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CANONICAL, homeJsonLd } from "./home-schema.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const START = "<!--kwoter-home-seo-->";
const END = "<!--/kwoter-home-seo-->";

function headBlock() {
  return `${START}<link rel="canonical" href="${CANONICAL}"/><script type="application/ld+json">${homeJsonLd}</script>${END}`;
}

export function patchHead(html) {
  const block = headBlock();
  const marked = new RegExp(`${START}[\\s\\S]*?${END}`);
  if (marked.test(html)) return html.replace(marked, block);
  const needle = "</head>";
  const at = html.indexOf(needle);
  if (at < 0) throw new Error("index.html has no </head>");
  if (html.indexOf(needle, at + needle.length) !== -1) throw new Error("index.html has more than one </head>");
  return html.slice(0, at) + block + html.slice(at);
}

function flightNodes() {
  return [
    ["$", "link", "canonical", { rel: "canonical", href: CANONICAL }],
    [
      "$",
      "script",
      "ldjson",
      { type: "application/ld+json", dangerouslySetInnerHTML: { __html: homeJsonLd } },
    ],
  ];
}

function patchMetadata(obj) {
  if (!obj || !Array.isArray(obj.metadata)) throw new Error("metadata flight has no metadata array");
  obj.metadata = obj.metadata.filter((el) => {
    const props = Array.isArray(el) ? el[3] : null;
    if (!props) return true;
    if (props.rel === "canonical") return false;
    if (props.type === "application/ld+json") return false;
    return true;
  });
  obj.metadata.push(...flightNodes());
  return obj;
}

function decodeJsString(src, quoteAt) {
  if (src[quoteAt] !== '"') throw new Error("expected a JS string");
  let out = "";
  for (let i = quoteAt + 1; i < src.length; i++) {
    const c = src[i];
    if (c === "\\") {
      const n = src[i + 1];
      if (n === "n") out += "\n";
      else if (n === "r") out += "\r";
      else if (n === "t") out += "\t";
      else if (n === "\\" || n === '"') out += n;
      else if (n === "u") {
        out += String.fromCharCode(Number.parseInt(src.slice(i + 2, i + 6), 16));
        i += 4;
      } else throw new Error(`unsupported escape \\${n}`);
      i += 1;
      continue;
    }
    if (c === '"') return { value: out, end: i };
    out += c;
  }
  throw new Error("unterminated JS string");
}

function encodeJsString(value) {
  const body = value
    .replaceAll("\\", "\\\\")
    .replaceAll('"', '\\"')
    .replaceAll("\r", "\\r")
    .replaceAll("\n", "\\n");
  return `"${body}"`;
}

function rewriteRecord(record) {
  const nl = record.endsWith("\n");
  const obj = JSON.parse(record.slice(2).replace(/\n$/, ""));
  patchMetadata(obj);
  return `c:${JSON.stringify(obj)}${nl ? "\n" : ""}`;
}

export function patchIndexHtml(html) {
  html = patchHead(html);
  const marker = 'self.__next_f.push([1,"c:';
  const at = html.indexOf(marker);
  if (at < 0) throw new Error("homepage metadata flight not found in index.html");
  const quoteAt = html.indexOf('"', at + "self.__next_f.push([1,".length);
  const decoded = decodeJsString(html, quoteAt);
  if (!decoded.value.startsWith("c:")) throw new Error("flight record is not the metadata record");
  const next = rewriteRecord(decoded.value);
  return html.slice(0, quoteAt) + encodeJsString(next) + html.slice(decoded.end + 1);
}

export function patchIndexTxt(txt) {
  const at = txt.indexOf('c:{"metadata"');
  if (at < 0) throw new Error("metadata record not found in index.txt");
  const lineEnd = txt.indexOf("\n", at);
  const end = lineEnd === -1 ? txt.length : lineEnd;
  const next = rewriteRecord(txt.slice(at, end));
  return txt.slice(0, at) + next.replace(/\n$/, "") + txt.slice(end);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const htmlPath = join(ROOT, "index.html");
  const txtPath = join(ROOT, "index.txt");
  writeFileSync(htmlPath, patchIndexHtml(readFileSync(htmlPath, "utf8")));
  writeFileSync(txtPath, patchIndexTxt(readFileSync(txtPath, "utf8")));
  console.log("Applied homepage canonical and JSON-LD.");
}
