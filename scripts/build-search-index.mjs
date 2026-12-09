// Rebuilds assets/search-index.json — the list the site search looks through.
// Run it whenever a page or letter is added or changed:   node scripts/build-search-index.mjs
// It reads every page in the site, so there is nothing to list by hand.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SKIP = new Set(["404.html", "search.html"]);

const decode = (s) =>
  s.replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&")
   .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ")
   .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));

const strip = (html) =>
  decode(html.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

function pagesIn(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return d.name === "letters" ? pagesIn(p) : [];
    return d.name.endsWith(".html") && !SKIP.has(d.name) && !d.name.startsWith("google") ? [p] : [];
  });
}

const entries = [];
for (const file of pagesIn(root)) {
  const html = fs.readFileSync(file, "utf8");
  const rel = path.relative(root, file).split(path.sep).join("/");
  const url = "/" + rel.replace(/\.html$/, "").replace(/^index$/, "");
  const h1 = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1];
  const titleTag = (html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || "";
  const title = strip(h1 || titleTag.split("|")[0]).replace(/\s+/g, " ");
  const description = decode(((html.match(/<meta name="description" content="([^"]*)"/i) || [])[1]) || "");
  const when = strip((html.match(/<p class="when">([\s\S]*?)<\/p>/i) || [])[1] || "");

  // Body text: everything except the header, footer, sign-up form and scripts.
  const body = strip(
    (html.match(/<body[^>]*>([\s\S]*)<\/body>/i) || [, ""])[1]
      .replace(/<header[\s\S]*?<\/header>/gi, " ")
      .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
      .replace(/<section class="subscribe"[\s\S]*?<\/section>/gi, " ")
  );

  let type = "Page";
  if (rel.startsWith("letters/")) type = "Letter";
  else if (rel === "index.html") type = "Home";
  else if (rel === "letters.html") type = "Letters";
  else if (rel === "the-ben.html") type = "Product";
  else if (rel === "listen.html") type = "Listen";
  else if (/^(the-|things-)/.test(rel)) type = "Room";

  entries.push({ type, title, url: url || "/", description, when, text: body });
}

const order = { Home: 0, Room: 1, Product: 2, Letters: 3, Listen: 4, Letter: 5, Page: 6 };
entries.sort((a, b) => (order[a.type] - order[b.type]) || a.title.localeCompare(b.title));
fs.writeFileSync(path.join(root, "assets/search-index.json"), JSON.stringify(entries));
console.log(`Search index: ${entries.length} pages, ${(fs.statSync(path.join(root, "assets/search-index.json")).size / 1024).toFixed(0)} KB`);
