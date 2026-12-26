'use strict';
/* Los módulos son scripts clásicos (la app no tiene paso de compilación): se cargan
   juntos en un contexto aislado, igual que en el navegador. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
module.exports = function load(today = '2026-03-11') {
  const context = vm.createContext({ console, crypto: globalThis.crypto });
  const code = ['core', 'model', 'privacy', 'parser', 'sync-core'].map(f => fs.readFileSync(path.join(ROOT, `${f}.js`), 'utf8').replace("'use strict';", '')).join('\n');
  vm.runInContext(`${code}\ntodayISO = () => '${today}';`, context);
  // JSON de ida y vuelta: los objetos de otro contexto no pasan deepStrictEqual.
  return new Proxy({}, { get: (_, name) => (...args) => { context.__a = args; const r = vm.runInContext(`${name}(...__a)`, context); return r === undefined ? r : JSON.parse(JSON.stringify(r)); } });
};
