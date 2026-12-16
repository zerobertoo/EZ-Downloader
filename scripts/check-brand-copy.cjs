const fs = require("node:fs");

// mantida em sincronia com a seção "Expressões banidas" de docs/MARCA.md
const BANNED_PHRASES = ["moderna", "bonita", "sem complicações", "sem complicação", "3 passos"];

/**
 * Procura expressões banidas pelo guia de marca, ignorando maiúsculas.
 * @param {string} text
 * @returns {string[]} expressões encontradas, na ordem em que aparecem no texto
 */
function findBannedPhrases(text) {
  const lowered = text.toLowerCase();
  return BANNED_PHRASES.filter((phrase) => lowered.includes(phrase)).sort(
    (a, b) => lowered.indexOf(a) - lowered.indexOf(b),
  );
}

function main(filePaths) {
  let hasViolation = false;
  for (const filePath of filePaths) {
    const text = fs.readFileSync(filePath, "utf8");
    for (const phrase of findBannedPhrases(text)) {
      console.error(`${filePath}: expressão banida "${phrase}" (ver docs/MARCA.md)`);
      hasViolation = true;
    }
  }
  process.exit(hasViolation ? 1 : 0);
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { BANNED_PHRASES, findBannedPhrases };
