'use strict';

/* Organizador · modelo de trabajo
   Áreas configurables, estados del flujo, seguimientos y normalización de datos.
   Todo lo que entra en la app (localStorage, Firestore, copias importadas) pasa
   por normalizeTask/normalizeSettings: es la frontera de confianza de los datos. */

const TASK_STATUSES = ['todo', 'doing', 'waiting', 'done'];
const STATUS_LABELS = { todo: 'Pendiente', doing: 'En curso', waiting: 'En espera', done: 'Hecho' };
const WAITING_LABELS = { client: 'Cliente', technician: 'Técnico', supplier: 'Proveedor', internal: 'Interno' };
const RECURRENCES = ['none', 'daily', 'workdays', 'weekly', 'flex-weekly', 'monthly'];
const REMOVED_CATEGORIES = ['personal', 'study'];
const UNSORTED_AREA = { id: '', name: 'Sin clasificar', color: 'slate' };

function safeId(value) { return typeof value === 'string' && /^[\w-]{1,80}$/.test(value) ? value : ''; }
function safeAreaId(value) { return typeof value === 'string' && /^[a-z0-9-]{1,40}$/.test(value) ? value : ''; }
function safeText(value, max) { return String(value ?? '').trim().slice(0, max); }
function safeDate(value) { return isValidISODate(value) ? value : ''; }
function safeTime(value) { return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : ''; }
function safeStamp(value) { return typeof value === 'string' && value && !Number.isNaN(new Date(value).getTime()) ? value : ''; }
function safeMinutes(value, min) {
  if (value === null || value === '' || value === undefined || !Number.isFinite(Number(value))) return null;
  return Math.min(100000, Math.max(min, Math.round(Number(value))));
}
function oneOf(value, options, fallback) { return options.includes(value) ? value : fallback; }

/* Las versiones 6.x clasificaban en Trabajo / Personal / Estudios. Una tarea sin campo
   `area` viene de allí: Personal y Estudios van a la papelera (recuperables 30 días) y
   Trabajo queda «Sin clasificar», porque el área real no se puede deducir. */
function needsAreaMigration(raw) { return Boolean(raw) && typeof raw === 'object' && typeof raw.area !== 'string'; }
/* La marca de tiempo de la migración es fija por dispositivo: si cambiara en cada lectura,
   el plazo de 30 días de la papelera no terminaría nunca. */
let migrationStamp = new Date().toISOString();
function setMigrationStamp(stamp) { migrationStamp = safeStamp(stamp) || migrationStamp; }
function isRemovedCategory(raw) { return needsAreaMigration(raw) && REMOVED_CATEGORIES.includes(raw.category); }
function migrateTask(raw, now = migrationStamp) {
  if (!needsAreaMigration(raw)) return raw;
  const task = { ...raw, area: '', category: 'work' };
  if (isRemovedCategory(raw) && !raw.deletedAt) { task.deletedAt = now; task.modifiedAt = now; }
  if (raw.context === 'home') task.context = '';
  return task;
}

function deriveStatus(raw) {
  if (raw.completedAt) return 'done';
  if (['todo', 'doing', 'waiting'].includes(raw.status)) return raw.status;
  return raw.startedAt ? 'doing' : 'todo';
}

function normalizeTask(input, stamp) {
  const task = migrateTask(input || {}, typeof stamp === 'string' ? stamp : migrationStamp);
  const createdAt = safeStamp(task.createdAt) || new Date().toISOString();
  const status = deriveStatus({ ...task, completedAt: safeStamp(task.completedAt) });
  const waiting = status === 'waiting';
  return {
    id: safeId(task.id) || uid(),
    title: safeText(task.title, 200) || 'Tarea',
    area: safeAreaId(task.area),
    // Las apps 6.x que aún no se hayan actualizado solo entienden `category`.
    category: 'work',
    status,
    waitingType: waiting ? oneOf(task.waitingType, Object.keys(WAITING_LABELS), 'client') : '',
    waitingFor: waiting ? safeText(task.waitingFor, 80) : '',
    waitingSince: waiting ? (safeStamp(task.waitingSince) || new Date().toISOString()) : '',
    followUpDate: waiting ? safeDate(task.followUpDate) : '',
    followUpCount: waiting ? (safeMinutes(task.followUpCount, 0) || 0) : 0,
    priority: oneOf(task.priority, ['low', 'medium', 'high'], 'medium'),
    scheduledDate: safeDate(task.scheduledDate) || safeDate(task.dueDate),
    scheduledTime: safeTime(task.scheduledTime),
    deadline: safeDate(task.deadline),
    duration: safeMinutes(task.duration, 1),
    energy: oneOf(task.energy, ['low', 'normal', 'high'], 'normal'),
    recurrence: oneOf(task.recurrence, RECURRENCES, 'none'),
    snoozeCount: safeMinutes(task.snoozeCount, 0) || 0,
    createdAt,
    completedAt: safeStamp(task.completedAt) || null,
    archivedAt: safeStamp(task.archivedAt) || null,
    kind: task.kind === 'reminder' ? 'reminder' : 'task',
    inbox: Boolean(task.inbox),
    todayPriorityUntil: safeDate(task.todayPriorityUntil),
    nonNegotiableDate: safeDate(task.nonNegotiableDate),
    startedAt: safeStamp(task.startedAt),
    actualDuration: safeMinutes(task.actualDuration, 0),
    modifiedAt: safeStamp(task.modifiedAt) || createdAt,
    lastDecisionReason: safeText(task.lastDecisionReason, 40),
    adaptationType: safeText(task.adaptationType, 40),
    lastDeviceId: safeText(task.lastDeviceId || task.deviceId, 80),
    deletedAt: safeStamp(task.deletedAt) || null,
    project: safeText(task.project, 60),
    outcome: safeText(task.outcome, 80),
    dependsOnId: safeId(task.dependsOnId),
    context: oneOf(task.context, ['focus', 'admin', 'out', ''], ''),
    history: Array.isArray(task.history) ? task.history.filter(h => h && safeStamp(h.at)).slice(-20) : [],
    sessions: Array.isArray(task.sessions) ? task.sessions.slice(-30) : [],
    pausedAt: safeStamp(task.pausedAt),
    restoredAt: safeStamp(task.restoredAt),
    subtasks: Array.isArray(task.subtasks) ? task.subtasks.slice(0, 20).map(s => ({ id: safeId(s?.id) || uid(), title: safeText(s?.title, 200), completedAt: safeStamp(s?.completedAt) || null })).filter(s => s.title) : []
  };
}
function createTask(data) {
  return normalizeTask({ id: uid(), createdAt: new Date().toISOString(), area: '', ...data });
}

function normalizeAreas(value) {
  if (!Array.isArray(value)) return deepClone(DEFAULT_AREAS);
  const seen = new Set(), areas = [];
  for (const row of value) {
    const id = safeAreaId(row?.id), name = safeText(row?.name, 32);
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    areas.push({ id, name, color: oneOf(row.color, AREA_COLORS, 'slate') });
  }
  return areas.length ? areas.slice(0, MAX_AREAS) : deepClone(DEFAULT_AREAS);
}
function normalizeSettings(raw) {
  const value = raw && typeof raw === 'object' ? raw : {}, d = DEFAULT_SETTINGS;
  const number = (key, min, max) => value[key] !== null && value[key] !== '' && Number.isFinite(Number(value[key])) ? Math.max(min, Math.min(max, Number(value[key]))) : d[key];
  const flag = key => typeof value[key] === 'boolean' ? value[key] : d[key];
  const start = safeTime(value.workStart) || d.workStart, end = safeTime(value.workEnd) || d.workEnd;
  return {
    name: safeText(value.name, 40),
    dailyCapacity: number('dailyCapacity', 60, 720),
    workStart: start < end ? start : d.workStart,
    workEnd: start < end ? end : d.workEnd,
    haptics: flag('haptics'),
    theme: oneOf(value.theme, ['neutral', 'warm', 'cool'], d.theme),
    defaultProfile: oneOf(value.defaultProfile, ['normal', 'intense', 'light', 'rest'], d.defaultProfile),
    privacyMode: flag('privacyMode'),
    sensitiveGuard: flag('sensitiveGuard'),
    intelligentMode: flag('intelligentMode'),
    bufferPercent: number('bufferPercent', 0, 35),
    maxHighPerDay: number('maxHighPerDay', 1, 5),
    // weekendMode (6.x) quitaba peso al trabajo en fin de semana; ahora lo cubre este ajuste.
    workFreeWeekend: 'weekendMode' in value ? Boolean(value.weekendMode || value.workFreeWeekend) : flag('workFreeWeekend'),
    appearance: oneOf(value.appearance, ['system', 'light', 'dark'], d.appearance),
    areas: normalizeAreas(value.areas)
  };
}
function normalizeEvents(value) {
  if (!Array.isArray(value)) return [];
  return value.filter(e => e && isValidISODate(e.date)).slice(0, 1000).map(e => ({
    id: safeText(e.id, 200), source: e.source === 'google' ? 'google' : 'ics', title: safeText(e.title, 200) || 'Evento',
    date: e.date, duration: safeMinutes(e.duration, 0) || 0, start: e.start ?? null, end: e.end ?? null
  }));
}
function normalizeLearning(raw) {
  const value = raw && typeof raw === 'object' ? raw : {}, list = key => Array.isArray(value[key]) ? value[key] : [];
  const map = key => value[key] && typeof value[key] === 'object' && !Array.isArray(value[key]) ? { ...value[key] } : {};
  const kept = row => row && !REMOVED_CATEGORIES.includes(row.category);
  const hours = map('completionHours'), hints = map('categoryHints');
  for (const key of REMOVED_CATEGORIES) delete hours[key];
  // Las pistas 6.x solo sabían distinguir work/personal/study: ya no aportan nada.
  for (const [token, row] of Object.entries(hints)) if (!row || 'personal' in row || 'study' in row) delete hints[token];
  return { ...DEFAULT_LEARNING, durationSamples: list('durationSamples').filter(kept), decisions: list('decisions').filter(kept), actualSessions: list('actualSessions').filter(kept), weeklySnapshots: list('weeklySnapshots'), adaptationEvents: list('adaptationEvents'), completionHours: hours, categoryHints: hints, pauseReasons: map('pauseReasons'), lastActualDuration: Number(value.lastActualDuration) || 0 };
}

function areaSlug(name, areas) {
  const base = plainText(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) || 'area';
  let id = base, n = 2;
  while (areas.some(a => a.id === id)) id = `${base}-${n++}`;
  return id;
}
function findArea(areas, id) { return areas.find(a => a.id === id) || UNSORTED_AREA; }

/* El cronómetro solo lo arranca el Modo Ahora. Un tramo de más de 12 h es un olvido,
   no trabajo real, y falsearía las estimaciones: se descarta. */
function stopTimer(task, now = new Date().toISOString()) {
  if (!task.startedAt) return;
  const minutes = Math.round((new Date(now) - new Date(task.startedAt)) / 60000);
  if (minutes >= 1 && minutes <= 720) task.sessions = [...(task.sessions || []), { startedAt: task.startedAt, endedAt: now, minutes }].slice(-30);
  task.startedAt = '';
}
function trackedMinutes(task) { return (task.sessions || []).reduce((sum, s) => sum + (Number(s?.minutes) || 0), 0); }

/* Único punto por el que cambia el estado de una tarea, para que las fechas de
   espera, inicio y cierre no puedan contradecirse entre sí. */
function transitionTask(task, status, { waitingType = 'client', waitingFor = '', followUpDate = '', now = new Date().toISOString() } = {}) {
  if (!TASK_STATUSES.includes(status)) return task;
  const wasDone = Boolean(task.completedAt), wasWaiting = task.status === 'waiting';
  task.status = status;
  task.completedAt = status === 'done' ? (task.completedAt || now) : null;
  // La siguiente repetición ya se creó al completar: si se reabre, no debe generar otra.
  if (wasDone && status !== 'done') task.recurrence = 'none';
  if (status === 'waiting') {
    task.waitingType = oneOf(waitingType, Object.keys(WAITING_LABELS), 'client');
    task.waitingFor = safeText(waitingFor, 80);
    task.followUpDate = safeDate(followUpDate);
    if (!wasWaiting) { task.waitingSince = now; task.followUpCount = 0; }
  } else {
    Object.assign(task, { waitingType: '', waitingFor: '', waitingSince: '', followUpDate: '', followUpCount: 0 });
  }
  if (status !== 'doing') stopTimer(task, now);
  task.pausedAt = '';
  if (status !== 'todo') task.inbox = false;
  return task;
}
function isFollowUpDue(task, today = todayISO()) {
  return task.status === 'waiting' && !task.deletedAt && !task.archivedAt && Boolean(task.followUpDate) && task.followUpDate <= today;
}
function waitingDays(task, today = todayISO()) {
  if (!task.waitingSince) return 0;
  return Math.max(0, Math.round((parseISODate(today) - parseISODate(toISO(new Date(task.waitingSince)))) / 86400000));
}

/* La siguiente repetición siempre cae en el futuro: cerrar hoy una tarea diaria
   atrasada una semana no debe dejar otra ya vencida. */
function nextOccurrence(recurrence, base, today = todayISO()) {
  const step = {
    daily: n => addDays(base, n),
    workdays: n => addWorkdays(base, n),
    weekly: n => addDays(base, 7 * n),
    monthly: n => addMonths(base, n)
  }[recurrence];
  if (!step) return '';
  let n = 1;
  while (step(n) <= today && n < 4000) n++;
  return step(n);
}
