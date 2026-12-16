import assert from "node:assert/strict";
import { faviconSvg, faviconHref } from "./favicon.js";

const ember = faviconSvg("#f97316");
assert.ok(ember.includes('fill="#f97316"') || ember.includes('stroke="#f97316"'), "usa a cor do tema");

const azure = faviconSvg("#38bdf8");
assert.ok(azure.includes("#38bdf8"), "troca a cor com o tema");
assert.ok(!azure.includes("#f97316"), "não sobra a cor do tema anterior");
assert.ok(azure.includes("#f4efe3"), "a fita continua creme em qualquer tema");

const href = faviconHref("#34d399");
assert.ok(href.startsWith("data:image/svg+xml,"), "favicon é um data URI de SVG");
assert.ok(decodeURIComponent(href).includes("#34d399"), "o data URI carrega a cor do tema");
