import assert from "node:assert/strict";
import { THEMES, findTheme, resolveInitialTheme } from "./theme-choice.js";

assert.deepEqual(
  THEMES.map((theme) => theme.id),
  ["ember", "azure", "verdant", "violet", "rose"],
  "os ids continuam os do data-theme do CSS",
);
assert.deepEqual(
  THEMES.map((theme) => theme.label),
  ["Brasa", "Azul", "Verde", "Violeta", "Rosa"],
  "rótulos em português, como no BRAND.md",
);

assert.equal(resolveInitialTheme(null).id, "ember", "primeira visita abre em Brasa");
assert.equal(resolveInitialTheme("").id, "ember");
assert.equal(resolveInitialTheme("tema-inexistente").id, "ember", "valor salvo inválido cai em Brasa");
assert.equal(resolveInitialTheme("violet").id, "violet", "a escolha salva é respeitada");

assert.equal(findTheme("rose").accent, "#fb7185");
assert.equal(findTheme("nao-existe"), null);

console.log("theme-choice: todos os casos passaram");
