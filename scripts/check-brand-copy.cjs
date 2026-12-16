const fs = require("node:fs");

// mantida em sincronia com a seção "Expressões banidas" de BRAND.md
const BANNED_PHRASES = [
  "moderna",
  "moderno",
  "bonita",
  "bonito",
  "sem complicações",
  "sem complicação",
  "3 passos",
];

// escritas alternativas que contam como a mesma expressão banida
const ALIASES = { "3 passos": ["três passos"] };

function normalize(text) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

/**
 * Procura expressões banidas pelo guia de marca, ignorando maiúsculas e acentos.
 * @param {string} text
 * @returns {string[]} expressões encontradas, na ordem em que aparecem no texto
 */
function findBannedPhrases(text) {
  const normalized = normalize(text);
  const positions = BANNED_PHRASES.map((phrase) => {
    const spellings = [phrase, ...(ALIASES[phrase] ?? [])].map(normalize);
    const found = spellings.map((s) => normalized.indexOf(s)).filter((i) => i !== -1);
    return { phrase, index: found.length ? Math.min(...found) : -1 };
  });
  return positions
    .filter(({ index }) => index !== -1)
    .sort((a, b) => a.index - b.index)
    .map(({ phrase }) => phrase);
}

function main(filePaths) {
  let hasViolation = false;
  for (const filePath of filePaths) {
    const text = fs.readFileSync(filePath, "utf8");
    for (const phrase of findBannedPhrases(text)) {
      console.error(`${filePath}: expressão banida "${phrase}" (ver BRAND.md)`);
      hasViolation = true;
    }
  }
  process.exit(hasViolation ? 1 : 0);
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { BANNED_PHRASES, findBannedPhrases };
