import fs from 'node:fs';
import path from 'node:path';

const dir = decodeURIComponent(new URL('../dist/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const files = fs.readdirSync(dir).filter(f => f.endsWith('.js'));

const defined = new Set();
const keyRe = /['"]((?:nav|studio|plan|history|numbers|video|backup|insights|title|home|aside|session|api|report|audit|recovery|assessment)\.[A-Za-z0-9_.]+)['"]\s*:/g;
for (const f of files) {
  const s = fs.readFileSync(path.join(dir, f), 'utf8');
  let m;
  while ((m = keyRe.exec(s))) defined.add(m[1]);
}

const used = new Set();
const tRe = /[^A-Za-z0-9_]t\(\s*['"]([A-Za-z0-9_.]+)['"]/g;
const i18nRe = /data-i18n(?:-placeholder|-label)?=["']([A-Za-z0-9_.]+)["']/g;
for (const f of files) {
  const s = fs.readFileSync(path.join(dir, f), 'utf8');
  let m;
  while ((m = tRe.exec(s))) used.add(m[1]);
  while ((m = i18nRe.exec(s))) used.add(m[1]);
}

const missing = [...used].filter(k => !k.endsWith('.') && !defined.has(k)).sort();
console.log('used keys:', used.size, 'defined keys:', defined.size);
console.log('MISSING:', missing.length ? missing.join(', ') : '(none)');
if (missing.length) process.exitCode = 1;

const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const htmlUsed = new Set();
let hm;
const htmlRe = /data-i18n(?:-placeholder|-label|-title)?=["']([A-Za-z0-9_.]+)["']/g;
while ((hm = htmlRe.exec(html))) htmlUsed.add(hm[1]);
const htmlMissing = [...htmlUsed].filter(k => !defined.has(k)).sort();
console.log('HTML i18n keys:', htmlUsed.size, 'HTML MISSING:', htmlMissing.length ? htmlMissing.join(', ') : '(none)');
if (htmlMissing.length) process.exitCode = 1;
