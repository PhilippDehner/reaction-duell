// Copies the flags used in src/data/countries.ts from the flag-icons package
// (MIT license) to public/flags. Run: node scripts/copy-flags.mjs
import { copyFileSync, readFileSync, mkdirSync } from 'node:fs';

const src = readFileSync(new URL('../src/data/countries.ts', import.meta.url), 'utf8');
const codes = [...src.matchAll(/^\s*\['([a-z]{2})',/gm)].map((m) => m[1]);
mkdirSync(new URL('../public/flags/', import.meta.url), { recursive: true });
for (const c of codes) {
  copyFileSync(
    new URL(`../node_modules/flag-icons/flags/4x3/${c}.svg`, import.meta.url),
    new URL(`../public/flags/${c}.svg`, import.meta.url),
  );
}
console.log(`${codes.length} flags copied`);
