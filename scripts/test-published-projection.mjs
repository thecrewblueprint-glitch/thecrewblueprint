// The learner pages fetch data/generated/web-client-projection.json. GitHub's branch-based
// Pages build does not run the generator, so the file is committed. This test rebuilds it
// in a temporary directory and fails when the committed copy is missing or out of date.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const target = path.join('data', 'generated', 'web-client-projection.json');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'cb-projection-'));

function linkChildren(from, to, skip) {
  fs.mkdirSync(to, { recursive: true });
  for (const name of fs.readdirSync(from)) {
    if (!skip.includes(name)) fs.symlinkSync(path.join(from, name), path.join(to, name));
  }
}

try {
  linkChildren(root, work, ['.git', 'data', 'research']);
  linkChildren(path.join(root, 'research'), path.join(work, 'research'), ['generated']);
  execFileSync(process.execPath, [path.join(root, 'scripts', 'generate-successor-projections.mjs')], { cwd: work, stdio: 'pipe' });
  assert.ok(fs.existsSync(path.join(root, target)), `${target} is missing; learner pages would have no data`);
  assert.ok(
    fs.readFileSync(path.join(root, target)).equals(fs.readFileSync(path.join(work, target))),
    `${target} is out of date; run node scripts/generate-successor-projections.mjs and commit it`
  );
  console.log(`${target} matches a fresh build.`);
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
