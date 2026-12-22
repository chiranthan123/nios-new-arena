import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function copyFile(srcRel, destRel) {
  const src = path.join(rootDir, srcRel);
  const dest = path.join(rootDir, destRel);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing source file: ${srcRel}`);
  }
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
}

function copyDir(srcRel, destRel) {
  const src = path.join(rootDir, srcRel);
  const dest = path.join(rootDir, destRel);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing source directory: ${srcRel}`);
  }
  ensureDir(dest);
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const nextSrc = path.join(srcRel, entry.name);
    const nextDest = path.join(destRel, entry.name);
    if (entry.isDirectory()) {
      copyDir(nextSrc, nextDest);
    } else if (entry.isFile()) {
      copyFile(nextSrc, nextDest);
    }
  }
}

function assemble() {
  // 1. lead-developer/* -> build root
  copyDir('lead-developer', '.');

  // 2. progress-and-data -> api & src
  copyFile('progress-and-data/api/students.js', 'api/students.js');
  copyFile('progress-and-data/src/Reports.jsx', 'src/Reports.jsx');

  // 3. interface -> src, index.html, public
  copyDir('interface/src', 'src');
  copyFile('interface/index.html', 'index.html');
  copyDir('interface/icons', 'public');

  // 4. field-and-testing -> public & docs
  copyFile('field-and-testing/offline.html', 'public/offline.html');
  copyFile('field-and-testing/guide.md', 'docs/guide.md');

  console.log('Assembled nios-pwa build root successfully.');
}

assemble();
