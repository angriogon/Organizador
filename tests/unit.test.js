'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), load = require('./load');
const app = load(); // miércoles 11/03/2026
const AREAS = [{ id: 'incidencias', name: 'Incidencias', color: 'red' }, { id: 'rutas', name: 'Rutas y técnicos', color: 'blue' }];
const parse = text => app.parseNaturalTask(text, AREAS);
const task = (id, extra = {}) => app.normalizeTask({ id, title: id, area: '', createdAt: '2026-03-01T08:00:00.000Z', modifiedAt: '2026-03-01T08:00:00.000Z', ...extra });

test('fechas: meses cortos, fin de año y días laborables', () => {
  assert.equal(app.addMonths('2024-01-31', 1), '2024-02-29');
  assert.equal(app.addMonths('2026-03-31', -1), '2026-02-28');
  assert.equal(app.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(app.addWorkdays('2026-03-13', 1), '2026-03-16');
  assert.equal(app.isValidISODate('2026-02-30'), false);
});

test('migración: Personal y Estudios a la papelera, Trabajo sin clasificar', () => {
  const personal = app.normalizeTask({ id: 'a', title: 'x', category: 'personal' }, '2026-03-11T10:00:00.000Z');
  assert.equal(personal.deletedAt, '2026-03-11T10:00:00.000Z');
  const work = app.normalizeTask({ id: 'b', title: 'y', category: 'work', startedAt: '2026-03-01T08:00:00.000Z' });
  assert.equal(work.deletedAt, null);
  assert.equal(work.area, '');
  assert.equal(work.status, 'doing');
  // Una vez restaurada no vuelve a la papelera.
  assert.equal(app.normalizeTask({ ...personal, deletedAt: null }).deletedAt, null);
});

test('la fecha de migración es estable entre lecturas', () => {
  const raw = { id: 'a', title: 'x', category: 'study', createdAt: '2026-01-01T00:00:00.000Z' };
  assert.deepEqual(app.normalizeTask(raw), app.normalizeTask(raw));
});

test('normalizeTask descarta datos maliciosos o corruptos', () => {
  const t = app.normalizeTask({ id: '"><img src=x onerror=alert(1)>', title: 'a'.repeat(999), area: '"><b>', scheduledDate: '2026-99-99', scheduledTime: '"><i>', deadline: 'mañana', duration: 'NaN', history: 'x', subtasks: [null, { title: 'ok' }] });
  assert.match(t.id, /^[\w-]+$/);
  assert.equal(t.title.length, 200);
  assert.deepEqual([t.area, t.scheduledDate, t.scheduledTime, t.deadline, t.duration], ['', '', '', '', null]);
  assert.equal(t.subtasks.length, 1);
});

test('ajustes: conserva áreas válidas y corrige rangos', () => {
  assert.equal(app.normalizeSettings({}).areas.length, 5);
  const s = app.normalizeSettings({ dailyCapacity: 99999, workStart: '20:00', workEnd: '08:00', weekendMode: true, workFreeWeekend: false, areas: [{ id: 'x', name: 'X', color: 'nope' }, { id: 'x', name: 'dup' }, { id: '<b>', name: 'mal' }] });
  assert.deepEqual([s.dailyCapacity, s.workStart, s.workEnd, s.workFreeWeekend], [720, '08:00', '18:00', true]);
  assert.deepEqual(s.areas, [{ id: 'x', name: 'X', color: 'slate' }]);
});

test('estados: esperar, responder, completar y reabrir', () => {
  let t = app.transitionTask(task('a', { recurrence: 'daily' }), 'waiting', { waitingType: 'technician', waitingFor: 'pieza', followUpDate: '2026-03-12' });
  assert.deepEqual([t.status, t.waitingType, t.followUpDate], ['waiting', 'technician', '2026-03-12']);
  assert.equal(app.isFollowUpDue(t, '2026-03-11'), false);
  assert.equal(app.isFollowUpDue(t, '2026-03-12'), true);
  t = app.transitionTask(t, 'done');
  assert.ok(t.completedAt);
  assert.deepEqual([t.waitingType, t.followUpDate], ['', '']);
  t = app.transitionTask(t, 'todo');
  assert.equal(t.completedAt, null);
  assert.equal(t.recurrence, 'none');
});

test('cronómetro: suma tramos y descarta los olvidados', () => {
  const at = m => new Date(Date.UTC(2026, 2, 11, 8, m)).toISOString();
  let t = app.transitionTask(task('a', { status: 'doing', startedAt: at(0) }), 'todo', { now: at(25) });
  assert.equal(app.trackedMinutes(t), 25);
  t = app.transitionTask({ ...t, startedAt: at(0) }, 'done', { now: at(60 * 20) });
  assert.equal(app.trackedMinutes(t), 25);
});

test('repeticiones: nunca caen en el pasado ni en fin de semana si son laborables', () => {
  assert.equal(app.nextOccurrence('daily', '2026-03-01'), '2026-03-12');
  assert.equal(app.nextOccurrence('daily', '2026-03-12'), '2026-03-13');
  assert.equal(app.nextOccurrence('weekly', '2026-02-02'), '2026-03-16');
  assert.equal(app.nextOccurrence('workdays', '2026-03-13'), '2026-03-16');
  assert.equal(app.nextOccurrence('monthly', '2026-01-31'), '2026-03-31');
});

test('entrada natural: fecha, hora, duración, área y prioridad', () => {
  assert.deepEqual(parse('Reclamar pieza mañana 10:30 20m #rutas !alta'), { area: 'rutas', priority: 'high', scheduledDate: '2026-03-12', scheduledTime: '10:30', duration: 20, title: 'Reclamar pieza' });
  assert.deepEqual(parse('Enviar informe antes del viernes 1h 30m'), { deadline: '2026-03-13', duration: 90, title: 'Enviar informe' });
  assert.deepEqual(parse('Visita el miércoles'), { scheduledDate: '2026-03-18', title: 'Visita' });
});

test('entrada natural: no se come palabras del título', () => {
  for (const text of ['Dar de baja impresora', 'Alta de usuario', 'Llamar a clientes', 'Soporte 24/7', 'Ticket INC-12/4', 'Revisar 31/02', 'Llamar por la mañana'])
    assert.deepEqual(parse(text), { title: text }, text);
});

test('datos sensibles: avisa y deja pasar referencias', () => {
  for (const text of ['ping 192.168.1.20', 'escribir a ana@cliente.es', 'tel 612 34 56 78', 'tel +34 912345678', 'SN: CNB1K23456', 'nº serie AB12345', '12345678Z', 'aa:bb:cc:dd:ee:ff', 'ES91 2100 0418 4502 0005 1332'])
    assert.ok(app.detectSensitive(text).length, text);
  for (const text of ['INC0012345 Leganés', 'Ticket 4500123', 'Visita 12/03 10:30', 'Versión 10.2.1', 'INC-612345678', 'Snack bar 3 plantas', 'sn pendiente'])
    assert.deepEqual(app.detectSensitive(text), [], text);
  assert.equal(app.redactSensitive('Visita ana@x.es 10.0.0.1'), 'Visita ••• •••');
});

/* ---------- Fusión entre dispositivos ---------- */
const h = t => app.taskHash(t), merge = o => app.mergeTasks({ base: {}, local: [], remote: [], ...o });
const later = (t, extra) => ({ ...t, modifiedAt: '2026-03-10T08:00:00.000Z', ...extra });

test('fusión: lo creado sin conexión sobrevive y se envía', () => {
  const cloud = task('nube'), mine = task('mia');
  const r = merge({ local: [mine], remote: [cloud] });
  assert.deepEqual(r.tasks.map(t => t.id), ['mia', 'nube']);
  assert.deepEqual(app.pendingChanges({ tasks: r.tasks, base: r.base, inFlight: undefined, blocked: undefined }).sets.map(s => s.task.id), ['mia']);
});
test('fusión: un solo lado cambió', () => {
  const v1 = task('a'), v2 = later(v1, { title: 'nuevo' }), base = { a: h(v1) };
  assert.equal(merge({ local: [v1], remote: [v2], base }).tasks[0].title, 'nuevo');
  const r = merge({ local: [v2], remote: [v1], base });
  assert.equal(r.tasks[0].title, 'nuevo');
  assert.equal(r.conflicts.length, 0);
});
test('fusión: cambios en ambos lados son conflicto, salvo que el otro sea nuestro propio envío', () => {
  const v1 = task('a'), L = later(v1, { title: 'local' }), R = later(v1, { title: 'remota', lastDeviceId: 'yo' }), base = { a: h(v1) };
  const r = merge({ local: [L], remote: [R], base, deviceId: 'otro' });
  assert.equal(r.conflicts.length, 1);
  assert.equal(r.tasks[0].title, 'local');
  assert.equal(merge({ local: [L], remote: [R], base, deviceId: 'yo' }).conflicts.length, 0);
});
test('fusión: borrados en cada sentido', () => {
  const v1 = task('a'), base = { a: h(v1) };
  assert.equal(merge({ local: [v1], remote: [], base }).tasks.length, 0);
  const r = merge({ local: [], remote: [v1], base });
  assert.equal(r.tasks.length, 0);
  assert.deepEqual(app.pendingChanges({ tasks: [], base: r.base, inFlight: undefined, blocked: undefined }).deletes, ['a']);
  // Editada aquí mientras se purgaba allí: gana la edición.
  assert.equal(merge({ local: [later(v1, { title: 'editada' })], remote: [], base }).tasks.length, 1);
});
test('fusión: una lista incompleta (caché) nunca borra', () => {
  const v1 = task('a');
  assert.equal(merge({ local: [v1], remote: [], base: { a: h(v1) }, complete: false }).tasks.length, 1);
});
test('fusión: primera conexión tras 6.x', () => {
  const old = task('vieja'), fresh = task('reciente', { modifiedAt: '2026-03-09T00:00:00.000Z' });
  assert.deepEqual(merge({ local: [old, fresh], legacySyncAt: '2026-03-05T00:00:00.000Z' }).tasks.map(t => t.id), ['reciente']);
});
test('la huella ignora el orden de claves y el dispositivo', () => {
  const a = task('a', { history: [{ type: 'created', at: '2026-03-01T08:00:00.000Z', deviceId: 'x' }] });
  const b = { ...a, lastDeviceId: 'otro', history: [{ at: '2026-03-01T08:00:00.000Z', deviceId: 'x', type: 'created' }] };
  assert.equal(h(a), h(b));
});
