/**
 * Automated EN / HI / MR translation completeness check.
 * Fails if any key in domain-i18n.ts is missing in Hindi or Marathi.
 */
import fs from "node:fs";
import path from "node:path";

const file = path.resolve("src/lib/domain-i18n.ts");
const content = fs.readFileSync(file, "utf8");

function extractObjectBlocks(mapName) {
  const idx = content.indexOf(`export const ${mapName}`);
  if (idx === -1) throw new Error(`Missing map: ${mapName}`);
  const slice = content.slice(idx);
  const enMatch = slice.match(/\ben:\s*\{([^}]*)\}/);
  const hiMatch = slice.match(/\bhi:\s*\{([^}]*)\}/);
  const mrMatch = slice.match(/\bmr:\s*\{([^}]*)\}/);
  if (!enMatch || !hiMatch || !mrMatch) {
    throw new Error(`Could not parse en/hi/mr blocks in ${mapName}`);
  }
  const getKeys = (block) =>
    [...block.matchAll(/(?:^|[,\n])\s*(?:"([^"]+)"|([a-zA-Z0-9_]+))\s*:/g)].map(
      (m) => m[1] || m[2]
    );
  const enKeys = new Set(getKeys(enMatch[1]));
  const hiKeys = new Set(getKeys(hiMatch[1]));
  const mrKeys = new Set(getKeys(mrMatch[1]));

  const errors = [];
  for (const k of enKeys) {
    if (!hiKeys.has(k)) errors.push(`${mapName}.hi missing key: ${k}`);
    if (!mrKeys.has(k)) errors.push(`${mapName}.mr missing key: ${k}`);
  }
  return { count: enKeys.size, errors };
}

const maps = [
  "DOC_TYPE_LABELS",
  "CONFIDENCE_LABELS",
  "INDICATOR_LABELS",
  "FACT_LABELS",
  "EXTRA_UI",
];

let totalKeys = 0;
let allErrors = [];
for (const m of maps) {
  const { count, errors } = extractObjectBlocks(m);
  totalKeys += count;
  allErrors = allErrors.concat(errors);
}

if (allErrors.length > 0) {
  console.error("i18n parity FAILED:\n" + allErrors.join("\n"));
  process.exit(1);
}
console.log(`i18n parity PASSED: ${totalKeys} domain keys verified across EN, HI, MR.`);
