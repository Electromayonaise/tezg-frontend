// Vendors the backend's generated contract into contract/openapi.yaml. The frontend's only knowledge
// of the backend is that file (FRONTEND_PLAN.md §3): nothing under src/ imports backend code.
//
// Usage: node scripts/sync-contract.mjs          copy the backend's openapi.yaml here
//        node scripts/sync-contract.mjs --check  exit 1 if the vendored copy differs from the backend's
//
// The backend lives in its own repository. This script looks for its `backend/` folder at TEZG_BACKEND_DIR, then
// in a sibling clone of the backend repository (../tezg, the name its README clones it under, or
// ../Pok-mon-TCG-Marketplace-and-Collection-Management), then at ../backend. When none is there, --check says so
// and passes: the vendored contract is the source of truth, and CI's e2e job checks it against the backend.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONTRACT = '_bmad-output/planning-artifacts/detailed-design/schemas/openapi.yaml';
const CANDIDATES = process.env.TEZG_BACKEND_DIR
  ? [path.resolve(ROOT, process.env.TEZG_BACKEND_DIR)]
  : [
      path.resolve(ROOT, '../tezg/backend'),
      path.resolve(ROOT, '../Pok-mon-TCG-Marketplace-and-Collection-Management/backend'),
      path.resolve(ROOT, '../backend'),
    ];
const SOURCE = CANDIDATES.map((dir) => path.join(dir, CONTRACT)).find((p) => fs.existsSync(p));
const TARGET = path.join(ROOT, 'contract/openapi.yaml');
const read = (p) => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');

if (!SOURCE) {
  const where = CANDIDATES.map((dir) => path.relative(ROOT, dir) || '.').join(', ');
  if (process.env.TEZG_BACKEND_DIR) {
    console.error(`contract: TEZG_BACKEND_DIR has no ${CONTRACT} (${where})`);
    process.exit(1);
  }
  console.log(`contract: no backend at ${where}; the vendored contract is the source of truth`);
  process.exit(0);
}

const source = read(SOURCE);
if (process.argv.includes('--check')) {
  const vendored = fs.existsSync(TARGET) ? read(TARGET) : null;
  if (vendored !== source) {
    console.error('contract: contract/openapi.yaml differs from the backend\'s generated file; run `npm run contract:sync && npm run gen:api`');
    process.exit(1);
  }
  console.log(`contract: contract/openapi.yaml matches the backend (${path.relative(ROOT, SOURCE)})`);
} else {
  fs.mkdirSync(path.dirname(TARGET), { recursive: true });
  fs.writeFileSync(TARGET, source);
  console.log(`contract: copied ${source.split('\n').length} lines from ${path.relative(ROOT, SOURCE)} to contract/openapi.yaml`);
}
