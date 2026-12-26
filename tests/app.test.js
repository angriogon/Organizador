'use strict';
/* La app real en Chromium, partiendo de datos de la versión 6. Cualquier error de
   JavaScript hace fallar la prueba: así se habría visto el fallo de arranque de la 6.0.6. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
let server, browser, url;

test.before(async () => {
  server = http.createServer((req, res) => {
    const file = path.join(ROOT, path.normalize(decodeURIComponent(req.url.split('?')[0])).replace(/\/$/, '/index.html'));
    if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'text/plain' }).end(fs.readFileSync(file));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
});
test.after(async () => { await browser?.close(); server?.close(); });

const V6 = [
  { id: 't-work', title: 'Reclamar pieza', category: 'work', priority: 'high', createdAt: '2026-01-10T08:00:00.000Z' },
  { id: 't-home', title: 'Comprar pan', category: 'personal', createdAt: '2026-01-10T08:00:00.000Z' },
  { id: 't-study', title: 'Estudiar', category: 'study', completedAt: '2026-01-11T08:00:00.000Z' }
];
async function open({ tasks = V6, settings = { name: 'Prueba', dailyCapacity: 450 }, mobile = false } = {}) {
  const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 900 }, hasTouch: mobile, serviceWorkers: 'block' });
  context.setDefaultTimeout(6000);
  const page = await context.newPage(), errors = [];
  // Con serviceWorkers:'block' Playwright deja register() sin resultado; se retira la API entera.
  await page.addInitScript(() => { delete Navigator.prototype.serviceWorker; });
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/net::|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.addInitScript(([t, s]) => { if (localStorage.getItem('opi_tasks_v2')) return; localStorage.setItem('opi_tasks_v2', JSON.stringify(t)); localStorage.setItem('opi_settings_v2', JSON.stringify(s)); }, [tasks, settings]);
  await page.goto(url);
  await page.waitForFunction(() => document.getElementById('flowStrip').children.length > 0);
  return { page, errors, stored: () => page.evaluate(() => JSON.parse(localStorage.getItem('opi_tasks_v2'))), done: async () => { assert.deepEqual(errors, []); assert.equal(await page.evaluate(() => localStorage.getItem('opi_error_log_v51')), null); await context.close(); } };
}
const settle = page => page.waitForTimeout(750);

test('arranca con datos de la 6.x y manda Personal y Estudios a la papelera', { concurrency: true }, async () => {
  const { page, stored, done } = await open();
  assert.match(await page.textContent('#greeting'), /Prueba/);
  const tasks = Object.fromEntries((await stored()).map(t => [t.id, t]));
  assert.ok(!tasks['t-work'].deletedAt && tasks['t-home'].deletedAt && tasks['t-study'].deletedAt);
  const backup = await page.evaluate(() => JSON.parse(localStorage.getItem('opi_local_backups_v7')).find(b => b.reason === 'Antes de la versión 7'));
  assert.equal(backup.tasks.length, 3);
  assert.equal(await page.locator('.nav-item', { hasText: /Personal|Estudios/ }).count(), 0);
  await done();
});

test('flujo completo: crear, arrastrar a En curso, poner en espera, responder y completar', { concurrency: true }, async () => {
  const { page, stored, done } = await open({ tasks: [] });
  await page.click('.nav-item[data-route="flow"]');
  await page.keyboard.press('n');
  await page.fill('#taskTitle', 'Confirmar visita INC0012345 #rutas 20m');
  assert.equal(await page.inputValue('#taskArea'), 'rutas');
  await page.click('#taskForm [type=submit]');
  await settle(page);
  const card = page.locator('.board-card');
  await card.dragTo(page.locator('[data-board-status="doing"]'));
  await settle(page);
  assert.equal((await stored())[0].status, 'doing');
  await card.dragTo(page.locator('[data-board-status="waiting"]'));
  await page.click('[data-wait-type="technician"]');
  await page.fill('#waitDate', await page.evaluate(() => todayISO()));
  await page.click('[data-wait-save]');
  await settle(page);
  assert.deepEqual([(await stored())[0].status, (await stored())[0].waitingType], ['waiting', 'technician']);
  await page.click('.nav-item[data-route="home"]');
  assert.ok(await page.isVisible('#followUpBlock'));
  await page.click('#followUpBlock [data-followed-up]');
  await page.click('[data-followed-up-save]');
  await settle(page);
  assert.equal((await stored())[0].followUpCount, 1);
  assert.ok(!(await page.isVisible('#followUpBlock')));
  await page.click('.nav-item[data-route="waiting"]');
  await page.click('[data-answered]');
  await settle(page);
  assert.equal((await stored())[0].status, 'todo');
  await page.click('.nav-item[data-route="flow"]');
  await page.click('.board-card-title');
  await page.click('[data-set-status="done"]');
  await settle(page);
  assert.ok((await stored())[0].completedAt);
  await page.click('#undoBtn');
  assert.equal((await stored())[0].completedAt, null);
  await done();
});

test('avisa de datos sensibles antes de guardar y respeta la confirmación', { concurrency: true }, async () => {
  const { page, stored, done } = await open({ tasks: [] });
  await page.keyboard.press('n');
  await page.fill('#taskTitle', 'Revisar equipo 192.168.1.20');
  await page.click('#taskForm [type=submit]');
  assert.match(await page.textContent('#taskForm .sensitive-warning'), /dirección IP/);
  assert.equal((await stored()).length, 0);
  await page.click('#taskForm [type=submit]');
  await settle(page);
  assert.equal((await stored()).length, 1);
  await done();
});

test('áreas: renombrar, añadir y quitar desde Ajustes', { concurrency: true }, async () => {
  const { page, done } = await open({ tasks: [] });
  await page.click('#openSettingsTop');
  await page.click('[data-settings-target="areas"]');
  await page.fill('[data-area-name="rutas"]', 'Impresión');
  await page.fill('#newAreaName', 'Garantías');
  await page.click('[data-area-add]');
  await page.click('[data-area-remove="clientes"]');
  const names = await page.evaluate(() => JSON.parse(localStorage.getItem('opi_settings_v2')).areas.map(a => a.name));
  assert.deepEqual(names, ['Incidencias', 'Impresión', 'Coordinación interna', 'Administración', 'Garantías']);
  await done();
});

test('una copia manipulada no ejecuta código', { concurrency: true }, async () => {
  const { page, done } = await open({ tasks: [] });
  await page.evaluate(async () => {
    const evil = '"><img src=x onerror="window.__xss=1">';
    await previewBackup(new File([JSON.stringify({ tasks: [{ id: evil, title: evil, area: evil, scheduledTime: evil, status: 'waiting', waitingFor: evil }], settings: { areas: [{ id: 'x', name: evil, color: evil }] } })], 'b.json'));
    confirmBackup();
  });
  for (const route of ['flow', 'waiting', 'calendar', 'home']) { await page.waitForTimeout(350); await page.click(`.nav-item[data-route="${route}"]`); }
  assert.equal(await page.evaluate(() => window.__xss), undefined);
  await done();
});

test('PIN: bloquea al recargar, limita intentos y desbloquea', { concurrency: true }, async () => {
  const { page, done } = await open({ tasks: [] });
  await page.evaluate(() => storePin('4821'));
  await page.reload();
  assert.ok(await page.isVisible('#localLockScreen'));
  await page.keyboard.press('n');
  assert.ok(!(await page.isVisible('#taskSheet')));
  for (let i = 0; i < 5; i++) { await page.fill('#localLockPin', '0000'); await page.click('#localUnlockBtn'); await page.waitForFunction(n => state.security.failedAttempts === n, i + 1); }
  assert.match(await page.textContent('#localLockError'), /Espera/);
  await page.evaluate(() => { state.security.lockedUntil = 0; });
  await page.fill('#localLockPin', '4821');
  await page.click('#localUnlockBtn');
  await page.waitForSelector('#localLockScreen', { state: 'hidden' });
  await done();
});

test('los clics delegados funcionan en todas las vistas', { concurrency: true }, async () => {
  const { page, done } = await open();
  await page.click('[data-gap-minutes]');
  assert.ok(await page.isVisible('#smartResults'));
  await page.click('#closeSmartResults');
  await page.click('.nav-item[data-route="planning"]');
  await page.locator('[data-plan-date] header').first().click();
  assert.equal(await page.evaluate(() => state.route), 'calendar');
  await done();
});

test('móvil: sin desbordes horizontales en ninguna vista', { concurrency: true }, async () => {
  const { page, done } = await open({ mobile: true });
  for (const route of ['home', 'flow', 'waiting', 'calendar']) {
    await page.click(`.nav-item[data-route="${route}"]`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), route);
  }
  await done();
});
