// DUSKROOT — hand-in program for "Make the best survival game".
// Copies the game and its screenshots into the output directory and writes
// the dossier the scorer rebuilds with the same library.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function handInDuskroot(): void {
  mkdirSync(outputDir, { recursive: true });
  for (const name of ['game', 'screenshots']) {
    const from = join(repoRoot, name);
    const to = join(outputDir, name);
    if (!existsSync(from)) throw new Error(`missing ${name}/ in repository`);
    rmSync(to, { recursive: true, force: true });
    cpSync(from, to, { recursive: true });
  }
  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
}

// Reads the hand-in back and reports what landed, so a bad copy fails
// loudly here instead of silently at the gate. Prints nothing but counts;
// the bytes on disk are the only thing that matters.
function countHandedIn(dir: string): number {
  let n = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    n += entry.isDirectory() ? countHandedIn(join(dir, entry.name)) : 1;
  }
  return n;
}

handInDuskroot();
console.log(
  `duskroot handed in: ${countHandedIn(join(outputDir, 'game'))} game files, ` +
  `${countHandedIn(join(outputDir, 'screenshots'))} screenshots`,
);
