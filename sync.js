'use strict';

/* Organizador · sincronización con Firebase
   Authentication (email + contraseña) y Firestore: una colección de tareas por usuario
   y un documento `meta/main` con ajustes y eventos. La decisión de qué versión gana
   vive en sync-core.js; aquí solo se lee, se escribe y se informa del estado.

   Regla: la base solo avanza cuando el servidor confirma. Si algo falla o se cierra la
   app a medias, la diferencia sigue viéndose como pendiente y se vuelve a enviar. */

const FIREBASE_FILES = ['app', 'auth', 'firestore'];
const SERVER_WAIT_MS = 12000;

function loadSyncMeta() {
  let raw = {};
  try { raw = JSON.parse(localStorage.getItem(SYNC_META_KEY) || '{}') || {}; } catch (_) {}
  const meta = { deviceId: safeText(raw.deviceId, 80) || uid(), userId: raw.userId || '', lastSyncAt: safeStamp(raw.lastSyncAt) };
  saveSyncMeta(meta);
  return meta;
}
function saveSyncMeta(meta) { writeLocal(SYNC_META_KEY, meta); }
function loadSyncBase(userId) {
  try {
    const raw = JSON.parse(localStorage.getItem(SYNC_BASE_KEY) || 'null');
    if (raw?.userId === userId && raw.tasks) return { userId, tasks: raw.tasks, meta: raw.meta || '', stored: true };
  } catch (_) {}
  return { userId, tasks: {}, meta: '', stored: false };
}
function saveSyncBase() {
  const { userId, tasks, meta } = state.sync.base;
  if (userId) writeLocal(SYNC_BASE_KEY, { userId, tasks, meta });
}

function isCloudConfigured() {
  const config = window.OPI_CONFIG?.firebase || {};
  return Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);
}
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = () => { script.remove(); reject(new Error(`No se pudo cargar ${src}`)); };
    document.head.appendChild(script);
  });
}
let firebaseLoader = null;
function loadFirebaseLibraries() {
  firebaseLoader ||= (async () => {
    for (const name of FIREBASE_FILES) await loadScript(`vendor/firebase-${name}-compat.js?v=${CACHE_VERSION}`);
    return window.firebase;
  })().catch(error => { firebaseLoader = null; throw error; });
  return firebaseLoader;
}

function setSyncStatus(status, detail = '') {
  state.sync.status = status;
  state.sync.detail = detail;
  updateSyncUI();
}
function syncStatusText() {
  const { user, auth, db, status, detail } = state.sync;
  if (!isCloudConfigured()) return ['Sin configurar', 'Copia la configuración web de Firebase en config.js.'];
  if (!auth || !db) return ['Sin conectar', detail || 'La app funciona solo en este dispositivo.'];
  if (!user) return ['Sin conectar', detail || 'Entra con la misma cuenta en tus dispositivos.'];
  const name = user.email || 'Cuenta conectada';
  if (state.conflicts.length) return [name, 'Hay cambios distintos en dos dispositivos. Toca el aviso «Sync» para decidir.'];
  if (!navigator.onLine) return [name, 'Sin conexión · los cambios se enviarán al volver Internet.'];
  return [name, detail || { busy: 'Sincronizando…', error: 'No se pudo sincronizar.' }[status] || 'Sincronización en tiempo real activa.'];
}
function updateSyncUI() {
  const [title, detail] = syncStatusText(), { user, status } = state.sync, signed = Boolean(user), online = navigator.onLine;
  els.syncAccountStatus.textContent = title;
  els.syncDeviceStatus.textContent = detail;
  els.syncStateDot.dataset.state = status === 'error' ? 'error' : !signed ? 'off' : !online ? 'offline' : status === 'busy' ? 'busy' : 'live';
  els.syncAuthPanel.hidden = signed;
  els.syncSignedPanel.hidden = !signed;
  els.syncIssueBadge.hidden = !(state.conflicts.length || status === 'error' || (signed && !online));
  els.syncIssueBadge.title = detail;
}

function stripUndefinedDeep(value) {
  if (value === undefined || (typeof value === 'number' && !Number.isFinite(value))) return null;
  if (Array.isArray(value)) return value.map(stripUndefinedDeep);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined).map(([k, v]) => [k, stripUndefinedDeep(v)]));
  return value;
}
function metaContent(settings = state.settings, externalEvents = state.externalEvents) {
  return stripUndefinedDeep({ settings: normalizeSettings(settings), externalEvents: normalizeEvents(externalEvents) });
}
function metaHash(content = metaContent()) { return hashText(stableStringify(content)); }
function userRefs() {
  const root = state.sync.db.collection('users').doc(state.sync.user.uid);
  return { tasks: root.collection('tasks'), meta: root.collection('meta').doc('main') };
}
function cloudStamp() {
  return { updatedAtCloud: state.sync.firebase.firestore.FieldValue.serverTimestamp(), deviceId: state.sync.deviceId };
}

/* ---------- Recibir ---------- */
function applyRemoteTasks(snapshot) {
  const sync = state.sync, docs = snapshot.docs.filter(doc => safeId(doc.id));
  const remote = docs.map(doc => { const data = doc.data(); return normalizeTask({ ...data, id: doc.id, lastDeviceId: data.deviceId || '' }); });
  const complete = !snapshot.metadata.fromCache;
  sync.fresh = complete && navigator.onLine;
  const result = mergeTasks({ local: state.tasks, remote, base: sync.base.tasks, deviceId: sync.deviceId, complete, legacySyncAt: sync.legacySyncAt });
  for (const doc of docs) {
    // Aún sin confirmar por el servidor: la base no avanza.
    if (doc.metadata.hasPendingWrites) {
      if (sync.base.tasks[doc.id]) result.base[doc.id] = sync.base.tasks[doc.id]; else delete result.base[doc.id];
    // Personal/Estudios de 6.x: sin base, para que su paso a la papelera se escriba en la nube.
    } else if (isRemovedCategory(doc.data())) delete result.base[doc.id];
  }
  if (complete) sync.legacySyncAt = '';
  sync.base.tasks = result.base;
  saveSyncBase();
  const before = state.tasks.map(taskHash).join(), after = result.tasks.map(taskHash).join();
  if (before !== after) {
    state.tasks = result.tasks;
    saveAll({ skipSync: true });
    render();
  }
  setConflicts(result.conflicts);
}
function applyRemoteMeta(data, pending = false) {
  if (!data) return;
  const sync = state.sync, settings = normalizeSettings(data.settings);
  if (!Array.isArray(data.settings?.areas)) settings.areas = state.settings.areas;
  const remote = metaContent(settings, data.externalEvents), remoteHash = metaHash(remote), localHash = metaHash(), base = sync.base.meta;
  const takeRemote = localHash !== remoteHash && (!base || localHash === base);
  if (!pending) { sync.base.meta = remoteHash; saveSyncBase(); }
  if (!takeRemote) return;
  state.settings = remote.settings;
  state.externalEvents = remote.externalEvents;
  saveAll({ skipSync: true });
  render();
}

/* ---------- Enviar ---------- */
function scheduleCloudPush(delay = 60) {
  if (!state.sync.user || !state.sync.initialized) return;
  clearTimeout(state.sync.syncTimer);
  state.sync.syncTimer = setTimeout(() => { pushLocalChanges(); }, delay);
}
function trackWrite(key, hash, promise, confirm) {
  const sync = state.sync, userId = sync.user.uid;
  sync.inFlight.set(key, hash);
  const settle = () => { if (sync.inFlight.get(key) === hash) sync.inFlight.delete(key); };
  return promise.then(() => { settle(); if (sync.base.userId === userId) confirm(); }, error => { settle(); throw error; });
}
/* Sin haber visto el servidor no se envía nada: lo pendiente ya está guardado en este
   equipo y, si entrara en la cola de Firestore, saldría al reconectar pisando lo que
   otro dispositivo haya cambiado entretanto, sin poder detectar el conflicto. */
async function pushLocalChanges() {
  const sync = state.sync;
  if (!sync.user || !sync.initialized) return false;
  if (!sync.fresh || !navigator.onLine) { updateSyncUI(); return false; }
  const refs = userRefs(), base = sync.base, writes = [];
  const { sets, deletes } = pendingChanges({ tasks: state.tasks, base: base.tasks, inFlight: sync.inFlight, blocked: new Set(state.conflicts.map(c => c.local.id)) });
  for (const { task, hash } of sets) {
    writes.push(trackWrite(task.id, hash, refs.tasks.doc(task.id).set({ ...stripUndefinedDeep(task), ...cloudStamp() }), () => { base.tasks[task.id] = hash; }));
  }
  for (const id of deletes) writes.push(trackWrite(id, 'deleted', refs.tasks.doc(id).delete(), () => { delete base.tasks[id]; }));
  const meta = metaContent(), hash = metaHash(meta);
  if (base.meta !== hash && sync.inFlight.get('@meta') !== hash) {
    writes.push(trackWrite('@meta', hash, refs.meta.set({ schemaVersion: CLOUD_SCHEMA_VERSION, appVersion: CACHE_VERSION, ...meta, ...cloudStamp() }), () => { base.meta = hash; }));
  }
  if (!writes.length) { if (!sync.inFlight.size && sync.status !== 'live') setSyncStatus('live'); return true; }
  setSyncStatus('busy', 'Guardando cambios…');
  const failed = (await Promise.allSettled(writes)).find(r => r.status === 'rejected');
  saveSyncBase();
  if (!state.sync.user) return false;
  if (failed) {
    sync.retryCount = Math.min(7, sync.retryCount + 1);
    clearTimeout(sync.retryTimer);
    sync.retryTimer = setTimeout(() => pushLocalChanges(), 1000 * 2 ** sync.retryCount);
    logClientError('sync', failed.reason);
    setSyncStatus('error', firebaseErrorText(failed.reason));
    return false;
  }
  sync.retryCount = 0;
  if (!sync.inFlight.size) setSyncStatus('live', 'Todo sincronizado.');
  return true;
}
function countPendingChanges() {
  if (!state.sync.base.userId) return 0;
  const { sets, deletes } = pendingChanges({ tasks: state.tasks, base: state.sync.base.tasks });
  return sets.length + deletes.length;
}

/* ---------- Conexión ---------- */
function stopFirebaseListeners() {
  state.sync.unsubTasks?.(); state.sync.unsubMeta?.();
  state.sync.unsubTasks = state.sync.unsubMeta = null;
  clearTimeout(state.sync.retryTimer); clearTimeout(state.sync.syncTimer); clearTimeout(state.sync.pullTimer);
}
function subscribeFirebaseRealtime() {
  stopFirebaseListeners();
  const refs = userRefs(), options = { includeMetadataChanges: true };
  const onError = error => { logClientError('sync', error); setSyncStatus('error', firebaseErrorText(error)); };
  const confirmed = snapshot => {
    if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
    saveSyncMeta({ deviceId: state.sync.deviceId, userId: state.sync.user.uid, lastSyncAt: new Date().toISOString() });
    if (!state.sync.inFlight.size) setSyncStatus('live');
  };
  state.sync.unsubTasks = refs.tasks.onSnapshot(options, snapshot => { applyRemoteTasks(snapshot); confirmed(snapshot); scheduleCloudPush(); }, onError);
  state.sync.unsubMeta = refs.meta.onSnapshot(options, snapshot => {
    if (snapshot.exists) applyRemoteMeta(snapshot.data(), snapshot.metadata.hasPendingWrites);
    confirmed(snapshot); scheduleCloudPush();
  }, onError);
}
async function connectFirebaseUser(user) {
  const sync = state.sync;
  if (sync.user?.uid === user.uid && (sync.initialized || sync.connecting)) return;
  stopFirebaseListeners();
  const previous = loadSyncMeta();
  if (previous.userId && previous.userId !== user.uid && state.tasks.length) {
    // Los datos de otra cuenta no se mezclan ni se suben a esta.
    storeLocalBackup('Cambio de cuenta');
    state.tasks = []; state.externalEvents = []; state.settings = normalizeSettings({});
    saveAll({ skipSync: true });
    toast('Cuenta distinta: los datos de la anterior quedan en Ajustes → Copias automáticas.', { duration: 5000 });
  }
  Object.assign(sync, { user, connecting: true, initialized: false, fresh: false, base: loadSyncBase(user.uid), inFlight: new Map(), retryCount: 0 });
  sync.legacySyncAt = !sync.base.stored && previous.userId === user.uid ? previous.lastSyncAt : '';
  setSyncStatus('busy', 'Preparando tus datos…');
  try {
    const refs = userRefs(), [tasks, meta] = await Promise.all([refs.tasks.get(), refs.meta.get()]);
    if (sync.user?.uid !== user.uid) return;
    if (meta.exists) applyRemoteMeta(meta.data(), meta.metadata.hasPendingWrites);
    applyRemoteTasks(tasks);
    sync.initialized = true;
    subscribeFirebaseRealtime();
    pushLocalChanges();
  } catch (error) {
    setSyncStatus('error', firebaseErrorText(error));
    throw error;
  } finally { sync.connecting = false; }
}
function disconnectCloudSession() {
  stopFirebaseListeners();
  state.conflicts = [];
  Object.assign(state.sync, { user: null, initialized: false, fresh: false, connecting: false, base: { userId: '', tasks: {}, meta: '' }, inFlight: new Map() });
  setSyncStatus('off');
}
async function initCloudSync() {
  if (!isCloudConfigured()) { setSyncStatus('off'); return; }
  const sync = state.sync;
  try {
    sync.firebase = await loadFirebaseLibraries();
    sync.app = sync.firebase.apps.length ? sync.firebase.app() : sync.firebase.initializeApp(window.OPI_CONFIG.firebase);
    sync.auth = sync.firebase.auth();
    sync.db = sync.firebase.firestore();
    await sync.db.enablePersistence({ synchronizeTabs: true }).catch(error => logClientError('firestore-persistence', error));
    sync.auth.onAuthStateChanged(user => {
      if (!user) { disconnectCloudSession(); return; }
      connectFirebaseUser(user).catch(error => logClientError('sync', error));
    });
  } catch (error) {
    logClientError('firebase-init', error);
    setSyncStatus('error', 'No se pudo cargar Firebase. La app sigue funcionando en este dispositivo.');
  }
}
async function pullCloudNow({ silent = false } = {}) {
  const sync = state.sync;
  if (!sync.user || !sync.initialized) return false;
  if (!navigator.onLine) { updateSyncUI(); if (!silent) toast('Ahora mismo estás sin conexión.'); return false; }
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('El servidor tarda en responder. Se reintentará solo.')), SERVER_WAIT_MS));
  try {
    const refs = userRefs(), [tasks, meta] = await Promise.race([Promise.all([refs.tasks.get({ source: 'server' }), refs.meta.get({ source: 'server' })]), timeout]);
    if (meta.exists) applyRemoteMeta(meta.data(), meta.metadata.hasPendingWrites);
    applyRemoteTasks(tasks);
    await Promise.race([pushLocalChanges(), timeout]);
    if (!sync.inFlight.size) setSyncStatus('live', 'Todo sincronizado.');
    if (!silent) toast('Todo sincronizado.');
    return true;
  } catch (error) {
    if (!silent) { setSyncStatus('error', firebaseErrorText(error)); toast(firebaseErrorText(error)); }
    clearTimeout(sync.pullTimer);
    if (!sync.fresh) sync.pullTimer = setTimeout(() => pullCloudNow({ silent: true }), SERVER_WAIT_MS);
    return false;
  }
}

/* ---------- Cuenta ---------- */
function firebaseErrorText(error) {
  const code = String(error?.code || '').replace('firestore/', '');
  return {
    'auth/invalid-email': 'El email no es válido.',
    'auth/invalid-credential': 'Email o contraseña incorrectos.',
    'auth/invalid-login-credentials': 'Email o contraseña incorrectos.',
    'auth/user-not-found': 'Email o contraseña incorrectos.',
    'auth/wrong-password': 'Email o contraseña incorrectos.',
    'auth/email-already-in-use': 'No se pudo crear la cuenta. Si ya tienes una, entra con ella.',
    'auth/weak-password': 'La contraseña es demasiado sencilla.',
    'auth/password-does-not-meet-requirements': 'La contraseña no cumple la política configurada en Firebase.',
    'auth/admin-restricted-operation': 'El registro de cuentas nuevas está desactivado en Firebase.',
    'auth/operation-not-allowed': 'El registro de cuentas nuevas está desactivado en Firebase.',
    'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.',
    'auth/network-request-failed': 'No hay conexión con Firebase.',
    'auth/unauthorized-domain': 'Este dominio no está autorizado en Firebase Authentication.',
    'permission-denied': 'Firestore ha rechazado el acceso. Revisa las reglas de seguridad.',
    'resource-exhausted': 'Se ha alcanzado el límite de uso de Firebase. Los cambios siguen guardados aquí.',
    'unavailable': 'Firebase no responde. Se reintentará solo.'
  }[code] || error?.message || 'No se pudo completar la sincronización.';
}
function authReady() {
  if (state.sync.auth) return true;
  toast(isCloudConfigured() ? 'Firebase aún no está disponible. Reintentando…' : 'Configura Firebase primero.');
  if (isCloudConfigured()) initCloudSync();
  return false;
}
async function runAuth(action, { minPassword, done }) {
  if (!authReady()) return;
  const email = els.syncEmail.value.trim().toLowerCase(), password = els.syncPassword.value;
  if (!/^\S+@\S+\.\S+$/.test(email)) { toast('Escribe un email válido.'); return; }
  if (password.length < minPassword) { toast(`La contraseña debe tener al menos ${minPassword} caracteres.`); return; }
  setSyncStatus('busy', 'Conectando…');
  try {
    await action(email, password);
    els.syncPassword.value = '';
    toast(done);
  } catch (error) {
    setSyncStatus('error', firebaseErrorText(error));
    toast(firebaseErrorText(error));
  }
}
// Al entrar se aceptan 6 caracteres para no dejar fuera cuentas antiguas; las nuevas piden 10.
function signInSyncAccount() { return runAuth((e, p) => state.sync.auth.signInWithEmailAndPassword(e, p), { minPassword: 6, done: 'Cuenta conectada.' }); }
function createSyncAccount() { return runAuth((e, p) => state.sync.auth.createUserWithEmailAndPassword(e, p), { minPassword: 10, done: 'Cuenta creada. Sincronizando tus datos.' }); }
async function resetSyncPassword() {
  if (!authReady()) return;
  const email = els.syncEmail.value.trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) { toast('Escribe primero tu email.'); return; }
  try { await state.sync.auth.sendPasswordResetEmail(email); }
  catch (error) { if (error?.code !== 'auth/user-not-found') { toast(firebaseErrorText(error)); return; } }
  toast('Si la cuenta existe, recibirás un correo para cambiar la contraseña.');
}
function openSignOut() {
  const pending = countPendingChanges();
  showActionSheet(`${sheetHeader('Desconectar cuenta', '¿Qué hago con los datos de este equipo?')}
    ${pending ? `<div class="action-summary"><strong>${pending} ${pending === 1 ? 'cambio' : 'cambios'} sin subir.</strong> Si borras los datos de este equipo antes de sincronizar, se perderán.</div>` : ''}
    <div class="action-list">
      ${actionOption({ icon: 'cloud', title: 'Conservarlos aquí', sub: 'Podrás seguir usando la app sin conexión a la cuenta.', attrs: 'data-sign-out="keep"' })}
      ${actionOption({ icon: 'trash', title: 'Borrarlos de este equipo', sub: 'Recomendado en un ordenador compartido. La nube no se toca.', attrs: 'data-sign-out="wipe"', className: 'danger-option' })}
    </div>`);
}
async function signOutCloud(mode) {
  closeActionSheet();
  const { auth, db } = state.sync;
  stopFirebaseListeners();
  await auth.signOut();
  disconnectCloudSession();
  if (mode !== 'wipe') { toast('Cuenta desconectada. Tus datos siguen aquí.'); return; }
  clearLocalData();
  // Firestore guarda su propia copia en IndexedDB: hay que cerrarlo para poder borrarla.
  await db.terminate().then(() => db.clearPersistence()).catch(error => logClientError('clear-persistence', error));
  location.reload();
}

/* ---------- Conflictos ---------- */
function setConflicts(conflicts) {
  const key = conflicts.map(c => `${taskHash(c.local)}:${taskHash(c.remote)}`).join();
  const isNew = conflicts.length && key !== state.sync.conflictKey;
  state.conflicts = conflicts;
  state.sync.conflictKey = key;
  updateSyncUI();
  if (isNew && !topOpenOverlay()) openConflictReview();
}
function conflictSummary(task) {
  const status = task.deletedAt ? 'En la papelera' : task.archivedAt ? 'Archivada' : STATUS_LABELS[task.status];
  return `${task.title} · ${status} · ${formatDate(task.scheduledDate)} · ${formatDateTime(task.modifiedAt)}`;
}
function openConflictReview() {
  const c = state.conflicts[0];
  if (!c) { openSettings('sync'); return; }
  showActionSheet(`${sheetHeader('Cambio en otro dispositivo', 'La misma tarea cambió en dos sitios')}
    <div class="conflict-card"><strong>Este dispositivo</strong><span>${escapeHTML(conflictSummary(c.local))}</span></div>
    <div class="conflict-card"><strong>Otro dispositivo</strong><span>${escapeHTML(conflictSummary(c.remote))}</span></div>
    <div class="sheet-actions three"><button class="ghost-btn" data-conflict="remote">Usar la otra</button><button class="ghost-btn" data-conflict="merge" title="Fechas y estado del otro dispositivo; textos y prioridad de este">Combinar</button><button class="primary-btn" data-conflict="local">Conservar esta</button></div>`);
}
function resolveConflict(choice) {
  const c = state.conflicts.shift();
  if (!c) return;
  const index = state.tasks.findIndex(t => t.id === c.remote.id);
  state.sync.base.tasks[c.remote.id] = taskHash(c.remote);
  if (index >= 0) {
    if (choice === 'remote') state.tasks[index] = c.remote;
    else {
      // Combinar: fechas y estado del otro dispositivo; textos y prioridad de este.
      if (choice === 'merge') {
        const { title, priority, energy, area, project, outcome, context } = c.local;
        const history = [...c.remote.history, ...c.local.history].sort((a, b) => a.at.localeCompare(b.at));
        const unique = [...new Map(history.map(h => [`${h.type}${h.at}`, h])).values()];
        state.tasks[index] = normalizeTask({ ...c.remote, title, priority, energy, area, project, outcome, context, history: unique });
      }
      state.tasks[index].modifiedAt = new Date().toISOString();
    }
  }
  saveSyncBase(); saveAll(); closeActionSheet(); render();
  if (state.conflicts.length) setTimeout(openConflictReview, 320);
}
