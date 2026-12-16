import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import brandCopy from "../scripts/check-brand-copy.cjs";

const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const SITE_URL = "https://zerobertoo.github.io/EZ-Downloader/";

function metaContent(attribute, name) {
  const pattern = new RegExp(`<meta\\s+${attribute}="${name}"\\s+content="([^"]*)"`, "s");
  return html.match(pattern)?.[1];
}

assert.equal(metaContent("name", "twitter:card"), "summary_large_image");

for (const [attribute, name] of [
  ["property", "og:image"],
  ["name", "twitter:image"],
]) {
  const url = metaContent(attribute, name);
  assert.ok(url?.startsWith(SITE_URL), `${name} deve ser uma URL absoluta do site, veio ${url}`);
  const file = url.slice(SITE_URL.length);
  assert.ok(existsSync(new URL(`./${file}`, import.meta.url)), `${file} precisa existir em site/`);
}

const title = html.match(/<title>([^<]*)<\/title>/)?.[1];
assert.equal(metaContent("property", "og:title"), title, "og:title igual ao <title>");
assert.equal(
  metaContent("property", "og:description"),
  metaContent("name", "description"),
  "og:description igual à description",
);

assert.deepEqual(brandCopy.findBannedPhrases(html), [], "o site não pode usar expressões banidas");
const visibleText = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
assert.match(visibleText, /Cole o link\. A fita sai pronta\./, "o título usa a frase central do guia");
assert.match(
  visibleText,
  /YouTube, TikTok, Instagram e mais de 1000 sites\. Sem anúncio, sem cadastro, sem instalar mais nada\./,
  "a sublinha usa o texto do guia",
);
