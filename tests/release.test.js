'use strict';
/* Comprobaciones de publicación: lo que rompería la app instalada sin dar error al subirla. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const version = read('core.js').match(/CACHE_VERSION = '([\d.]+)'/)[1], html = read('index.html'), sw = read('sw.js'), app = read('app.js');

test('una sola versión en todos los archivos', () => {
  assert.equal(sw.match(/VERSION = '([\d.]+)'/)[1], version);
  assert.equal(JSON.parse(read('package.json')).version, version);
  assert.deepEqual([...new Set([...html.matchAll(/\?v=([\d.]+)/g)].map(m => m[1]))], [version]);
  assert.ok(app.includes(`sw.js?v=${version}`));
});
test('existe todo lo que cargan la página, el manifest y el service worker', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  const files = [...html.matchAll(/(?:src|href)="([^"#:]+)"/g)].map(m => m[1])
    .concat([...sw.matchAll(/'([\w./-]+\.(?:js|css|png|ico|webmanifest|html))'/g)].map(m => m[1]), manifest.icons.map(i => i.src));
  for (const file of files) assert.ok(fs.existsSync(path.join(ROOT, file.split('?')[0])), file);
});
test('cada script de la página está en la caché offline', () => {
  for (const [, file] of html.matchAll(/<script src="([\w.-]+)\?/g)) assert.ok(sw.includes(`'${file}'`), file);
});
test('cada elemento que usa el código existe en el HTML', () => {
  const ids = [...app.match(/const ids = \[([\s\S]*?)\];/)[1].matchAll(/'(\w+)'/g)].map(m => m[1]);
  for (const id of ids) assert.ok(html.includes(`id="${id}"`), id);
});
