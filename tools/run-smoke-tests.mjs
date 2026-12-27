import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tests = [
  'services/bridge/test/compile-test.mjs',
  'services/bridge/test/director-test.mjs',
  'services/bridge/test/lint-test.mjs',
  'services/bridge/test/micro-expression-test.mjs',
  'services/bridge/test/production-userflow-fixes-test.mjs',
  'services/bridge/test/public-demo-test.mjs',
  'services/bridge/test/production-records-test.mjs',
  'services/bridge/test/revisions-test.mjs',
  'services/bridge/test/scene-state-test.mjs',
  'services/bridge/test/spatial-test.mjs',
  'services/bridge/test/shot-reference-test.mjs'
];

let failed = 0;
for (const test of tests) {
  console.log('\n=== ' + test + ' ===');
  const result = spawnSync(process.execPath, [path.join(root, test)], {
    cwd: root,
    stdio: 'inherit'
  });
  if (result.status !== 0) {
    failed += 1;
    console.error('FAILED: ' + test);
  }
}

console.log('\n' + (tests.length - failed) + '/' + tests.length + ' smoke tests passed');
process.exit(failed ? 1 : 0);