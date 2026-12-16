import assert from "node:assert/strict";
import { chooseDownloadView, fetchWithTimeout, VIEW_COPY } from "./download-state.js";

const release = { version: "v2.6.0", assets: [] };

assert.deepEqual(chooseDownloadView(release, "win"), { view: "direct", key: "win" });
assert.deepEqual(chooseDownloadView(release, "mac-arm"), { view: "direct", key: "mac-arm" });
assert.deepEqual(chooseDownloadView(release, null), { view: "undetected" });
assert.deepEqual(chooseDownloadView(release, "mobile"), { view: "mobile" });
assert.deepEqual(chooseDownloadView(null, "win"), { view: "api-failed" }, "API fora, mesmo com SO detectado");
assert.deepEqual(chooseDownloadView(null, null), { view: "api-failed" }, "API fora vale mais que não detectar");
assert.deepEqual(chooseDownloadView(null, "mobile"), { view: "mobile" }, "no celular a API nem importa");

assert.notEqual(
  VIEW_COPY["api-failed"].note,
  VIEW_COPY.undetected.note,
  "falha da API e SO não detectado não podem ter o mesmo diagnóstico",
);
assert.ok(!VIEW_COPY["api-failed"].note.includes("identificamos"), "a falha da API não culpa a detecção");
assert.match(VIEW_COPY.mobile.note, /computador/);

const neverResolves = (_url, { signal }) =>
  new Promise((_resolve, reject) => {
    signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
  });
await assert.rejects(fetchWithTimeout("x", 20, neverResolves), /tempo/i, "estoura o tempo em vez de travar");

const quick = async () => ({ ok: true, json: async () => ({ tag_name: "v1" }) });
const response = await fetchWithTimeout("x", 500, quick);
assert.equal((await response.json()).tag_name, "v1", "resposta rápida passa direto");

console.log("download-state: todos os casos passaram");
