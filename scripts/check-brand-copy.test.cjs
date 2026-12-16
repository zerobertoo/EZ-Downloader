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

test("texto da frase central não tem expressões banidas", () => {
  assert.deepEqual(findBannedPhrases("Cole o link. A fita sai pronta."), []);
});
