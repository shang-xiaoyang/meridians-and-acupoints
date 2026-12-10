const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist', 'site');

function walk(dir, base = '') {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = path.join(base, ent.name);
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(full, rel));
    else out.push(rel);
  }
  return out;
}

function hash(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

const sourceFiles = [
  ...walk(path.join(root, 'css'), 'css'),
  ...walk(path.join(root, 'data'), 'data'),
  ...walk(path.join(root, 'js'), 'js'),
  ...walk(path.join(root, 'assets'), 'assets'),
  'index.html',
  'privacy.html'
];

let bad = 0;
for (const rel of sourceFiles) {
  const a = path.join(root, rel);
  const b = path.join(dist, rel);
  if (!fs.existsSync(b)) {
    console.log('MISSING in dist:', rel);
    bad++;
  } else if (hash(a) !== hash(b)) {
    console.log('DIFF:', rel);
    bad++;
  }
}
console.log(bad ? `\n${bad} difference(s)` : '\ndist/site is in sync with source');