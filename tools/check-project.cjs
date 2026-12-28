'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const frontend = path.join(root, 'frontend');
const failures = [];

function listFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    if (entry.name === 'node_modules') return [];
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? listFiles(file) : [file];
  });
}

function localReference(from, reference) {
  if (/^(?:https?:|data:|#|\/\/)/i.test(reference)) return;
  const clean = decodeURIComponent(reference.split(/[?#]/)[0]);
  const file = clean.startsWith('/')
    ? path.join(frontend, clean)
    : path.resolve(path.dirname(from), clean);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
    failures.push(`${path.relative(root, from)} → ${reference}`);
  }
}

const files = ['frontend', 'backend', 'functions', 'config', 'tools', '.github']
  .flatMap(directory => listFiles(path.join(root, directory)))
  .concat([path.join(root, 'firebase.json')]);
let syntaxChecks = 0;

for (const file of files) {
  const extension = path.extname(file);
  const source = ['.js', '.cjs', '.mjs', '.html', '.css', '.json'].includes(extension)
    ? fs.readFileSync(file, 'utf8') : '';

  if (['.js', '.cjs', '.mjs'].includes(extension)) {
    const result = spawnSync(process.execPath, ['--input-type=module', '--check'], {
      input: source,
      encoding: 'utf8'
    });
    syntaxChecks++;
    if (result.status !== 0) failures.push(`${path.relative(root, file)}\n${result.stderr}`);
  }

  if (extension === '.json') {
    try { JSON.parse(source); } catch { failures.push(`JSON inválido: ${path.relative(root, file)}`); }
  }

  if (!file.startsWith(frontend + path.sep)) continue;
  if (extension === '.html') {
    for (const match of source.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)=["']([^"']+)["'][^>]*>/gi)) {
      localReference(file, match[1]);
    }
  }
  if (extension === '.js') {
    for (const match of source.matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*)["']([^"']+)["']/g)) {
      localReference(file, match[1]);
    }
  }
  if (extension === '.css') {
    for (const match of source.matchAll(/url\(\s*["']?([^\s"')]+)["']?\s*\)/g)) {
      localReference(file, match[1]);
    }
  }
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log(`OK: sintaxe de ${syntaxChecks} arquivos e referências locais de HTML, CSS e JavaScript.`);

if (process.argv.includes('--test')) {
  const suites = [
    ['tools/test-blog-panel.cjs', root],
    ['tools/test-blog-auth.cjs', root],
    ['tools/test-blog-panel-async.cjs', root],
    ['tools/test-admin-downloads-ui.cjs', root],
    ['tools/test-mapa-empresa.cjs', root],
    ['--test', path.join(root, 'backend')]
  ];
  for (const [suite, cwd] of suites) {
    const result = spawnSync(process.execPath, [suite], { cwd, stdio: 'inherit' });
    if (result.status !== 0) process.exit(result.status || 1);
  }
}
