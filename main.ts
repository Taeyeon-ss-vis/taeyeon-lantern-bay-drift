// Lantern Bay Drift build entry for make.fun.
// Copies game/ and screenshots/ to the output directory and writes
// dossier.json with the official buildDossier helper.
// Output dir: MAKEFUN_OUTPUT_DIR env override, otherwise /output.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

function requireDir(path: string, label: string): void {
  if (!existsSync(path)) {
    throw new Error(`Missing ${label} directory: ${path}`);
  }
}

try {
  const gameDir = join(here, 'game');
  const shotsDir = join(here, 'screenshots');
  requireDir(gameDir, 'game');
  requireDir(shotsDir, 'screenshots');
  if (!existsSync(join(gameDir, 'index.html'))) {
    throw new Error(`Missing game entry page: ${join(gameDir, 'index.html')}`);
  }
  mkdirSync(outputDir, { recursive: true });
  for (const name of ['game', 'screenshots']) {
    const dest = join(outputDir, name);
    rmSync(dest, { recursive: true, force: true });
    cpSync(join(here, name), dest, { recursive: true });
  }
  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Lantern Bay Drift built to ${outputDir}`);
  console.log('Wrote game/, screenshots/ and dossier.json');
} catch (error) {
  console.error('Lantern Bay Drift build failed:');
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
