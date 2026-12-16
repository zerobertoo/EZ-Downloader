const test = require("node:test");
const assert = require("node:assert/strict");
const { findBannedPhrases } = require("./check-brand-copy.cjs");

test("detecta adjetivos vazios banidos", () => {
  assert.deepEqual(findBannedPhrases("Interface moderna e bonita"), ["moderna", "bonita"]);
});

test("ignora maiúsculas e minúsculas", () => {
  assert.deepEqual(findBannedPhrases("SEM COMPLICAÇÃO"), ["sem complicação"]);
});

test("detecta a antiga chamada de 3 passos", () => {
  assert.deepEqual(findBannedPhrases("em 3 passos simples"), ["3 passos"]);
});

test("ignora acentos e a forma decomposta do Unicode", () => {
  assert.deepEqual(findBannedPhrases("sem complicacao"), ["sem complicação"]);
  assert.deepEqual(findBannedPhrases("sem complicação".normalize("NFD")), ["sem complicação"]);
});

test("detecta as variações no masculino e por extenso", () => {
  assert.deepEqual(findBannedPhrases("um app moderno e bonito"), ["moderno", "bonito"]);
  assert.deepEqual(findBannedPhrases("em três passos"), ["3 passos"]);
});

test("texto da frase central não tem expressões banidas", () => {
  assert.deepEqual(findBannedPhrases("Cole o link. A fita sai pronta."), []);
});
