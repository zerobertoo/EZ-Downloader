const test = require("node:test");
const assert = require("node:assert/strict");
const { compareTauriVersions } = require("./check-tauri-versions.cjs");

function packageLock(apiVersion) {
  return JSON.stringify({
    packages: { "node_modules/@tauri-apps/api": { version: apiVersion } },
  });
}

function cargoLock(tauriVersion, lineBreak = "\n") {
  return [
    "[[package]]",
    'name = "tauri-utils"',
    'version = "2.11.0"',
    "",
    "[[package]]",
    'name = "tauri"',
    `version = "${tauriVersion}"`,
    "",
  ].join(lineBreak);
}

test("aceita patches diferentes na mesma minor", () => {
  const result = compareTauriVersions(packageLock("2.12.5"), cargoLock("2.12.7"));
  assert.equal(result.matches, true);
  assert.equal(result.npm, "2.12.5");
  assert.equal(result.cargo, "2.12.7");
});

test("recusa minors diferentes", () => {
  const result = compareTauriVersions(packageLock("2.13.0"), cargoLock("2.12.7"));
  assert.equal(result.matches, false);
});

test("lê o Cargo.lock com quebras de linha do Windows", () => {
  const result = compareTauriVersions(packageLock("2.12.5"), cargoLock("2.12.7", "\r\n"));
  assert.equal(result.matches, true);
});

test("não confunde tauri com outros crates de nome parecido", () => {
  const result = compareTauriVersions(packageLock("2.12.5"), cargoLock("2.12.7"));
  assert.equal(result.cargo, "2.12.7");
});

test("falha com mensagem clara quando falta um dos pacotes", () => {
  assert.throws(() => compareTauriVersions("{}", cargoLock("2.12.7")), /@tauri-apps\/api/);
  assert.throws(() => compareTauriVersions(packageLock("2.12.5"), ""), /crate tauri/);
});
