// Muara Skies — Dawn Patrol, handed in for the make.fun flight-game bounty.
//
// The game itself is the static site in game/ (plain HTML plus ES modules, no library,
// no network): a dawn-patrol monoplane over a procedurally drawn estuary. This program
// is only the courier. It copies game/ and screenshots/ next to itself into the output
// directory (/output in the grader, or $MAKEFUN_OUTPUT_DIR when run locally) and writes
// dossier.json there with the vendored make.fun builder, so the judge's contact sheet
// and source outline describe exactly what is in this repository.
//
// Local check:  MAKEFUN_OUTPUT_DIR=/tmp/flight-out node main.ts
// Play it first with `node serve.ts`; the four screenshots are posed with ?shot=cover,
// ?shot=cockpit, ?shot=landing and ?shot=title (see shots.json).

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer enforces; passing them here means a local run refuses exactly
// what the grader would refuse, before anything is submitted.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntry(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
  const shots = join(repoDir, 'screenshots');
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  if (existsSync(shots)) {
    cpSync(shots, join(outputDir, 'screenshots'), { recursive: true });
  }
}

copyEntry();
try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Muara Skies packed: game/, screenshots/ and dossier.json are in ${outputDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    console.error('Check the screenshot count/size caps and the game/ tree, then run again.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
