const fs = require("node:fs");
const path = require("node:path");

function minorOf(version) {
  return version.split(".").slice(0, 2).join(".");
}

function npmApiVersion(packageLockText) {
  const lock = JSON.parse(packageLockText);
  const version = lock.packages?.["node_modules/@tauri-apps/api"]?.version;
  if (!version) throw new Error("@tauri-apps/api não encontrado no package-lock.json");
  return version;
}

function cargoTauriVersion(cargoLockText) {
  const match = cargoLockText.match(/name = "tauri"\r?\nversion = "([^"]+)"/);
  if (!match) throw new Error("crate tauri não encontrado no Cargo.lock");
  return match[1];
}

// O `tauri build` recusa o build quando a minor do crate difere da do pacote
// npm, mas o CI não roda esse comando: sem esta checagem o erro só aparece no
// release.
function compareTauriVersions(packageLockText, cargoLockText) {
  const npm = npmApiVersion(packageLockText);
  const cargo = cargoTauriVersion(cargoLockText);
  return { npm, cargo, matches: minorOf(npm) === minorOf(cargo) };
}

function main() {
  const root = path.join(__dirname, "..");
  const result = compareTauriVersions(
    fs.readFileSync(path.join(root, "package-lock.json"), "utf8"),
    fs.readFileSync(path.join(root, "src-tauri", "Cargo.lock"), "utf8")
  );
  if (!result.matches) {
    console.error(
      `Versões do Tauri divergentes: @tauri-apps/api ${result.npm} (npm) e tauri ${result.cargo} (Cargo) precisam estar na mesma minor.`
    );
    process.exit(1);
  }
  console.log(`Tauri alinhado: @tauri-apps/api ${result.npm} e tauri ${result.cargo}.`);
}

if (require.main === module) main();

module.exports = { compareTauriVersions };
