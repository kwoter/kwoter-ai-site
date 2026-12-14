# kwoter.ai

Static site for [www.kwoter.ai](https://www.kwoter.ai/), served by GitHub Pages from the repository root (`.nojekyll`, `CNAME`).

## Homepage search tags

`index.html` is a Next.js export. The canonical URL and Organization, WebSite and SoftwareApplication JSON-LD are inserted by:

```bash
node scripts/apply-home-seo.mjs
```

Run that again after replacing `index.html` and `index.txt` with a new export. It does not change visible copy.

## Pages and sitemap

```bash
node build-pages.mjs       # solution pages, solutions hub, pages-urls.txt
node build-resources.mjs   # resources hub, articles, combined sitemap
```

`sitemap.xml` lists every live page. `lastmod` is the date of the commit that last changed that page, or today's UTC date when the file has uncommitted edits. Pages still held back (`ai-claims`, `ai-compliance`, `ai-finance-admin`) are not published and are not in the sitemap.

## IndexNow

The key file is `4fd2cc5db83e0535c392485c7138653b.txt` at the site root. The file contains the key and nothing else. After a push to `main`, `.github/workflows/indexnow.yml` waits until `https://www.kwoter.ai/4fd2cc5db83e0535c392485c7138653b.txt` is live, then POSTs the sitemap URLs to `https://api.indexnow.org/indexnow`.

To submit manually once that file is deployed:

```bash
node scripts/indexnow.mjs
```

`--dry-run` prints the payload and does not call the API. The same POST, written out:

```bash
node --input-type=module -e "import { findKey, sitemapUrls } from './scripts/indexnow.mjs'; const { key } = findKey(); console.log(JSON.stringify({ host: 'www.kwoter.ai', key, keyLocation: 'https://www.kwoter.ai/' + key + '.txt', urlList: sitemapUrls() }))" > /tmp/indexnow.json
curl -sS -X POST https://api.indexnow.org/indexnow -H 'Content-Type: application/json; charset=utf-8' --data-binary @/tmp/indexnow.json
```
