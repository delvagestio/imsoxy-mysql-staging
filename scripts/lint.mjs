import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const TARGET_DIRS = ['server', 'scripts', 'public', 'tests'];
const JS_EXTENSIONS = new Set(['.js', '.mjs', '.cjs']);

function collectFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(fullPath, out);
    } else if (JS_EXTENSIONS.has(path.extname(entry.name))) {
      out.push(fullPath);
    }
  }
  return out;
}

const files = TARGET_DIRS.flatMap((d) => collectFiles(path.join(rootDir, d)));
let failures = 0;

for (const filePath of files) {
  const rel = path.relative(rootDir, filePath);
  const check = spawnSync(process.execPath, ['--check', filePath], { encoding: 'utf8' });
  if (check.status !== 0) {
    console.error(`[LINT FAIL] Syntax error di ${rel}:\n${check.stderr}`);
    failures++;
    continue;
  }

  if (rel.startsWith('server') || rel.startsWith('src')) {
    const content = fs.readFileSync(filePath, 'utf8');
    if (/\bdebugger\b/.test(content)) {
      console.error(`[LINT FAIL] Ditemukan statement debugger di ${rel}`);
      failures++;
    }
  }
}

if (failures > 0) {
  console.error(`\nLint gagal dengan ${failures} masalah dari ${files.length} file.`);
  process.exit(1);
}

console.log(`Lint lulus: ${files.length} file diperiksa tanpa error.`);
