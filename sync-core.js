'use strict';

/* Organizador · fusión de datos entre dispositivos
   Fusión a tres bandas: para cada tarea se compara lo local, lo remoto y la «base»
   (huella de la última versión que ambos lados compartieron). La base se guarda en
   disco, así que lo creado sin conexión o antes de conectar no se pierde. */

function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).filter(k => value[k] !== undefined).sort().map(k => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
  return JSON.stringify(value ?? null);
}
/* cyrb53: huella rápida para detectar cambios. No es criptográfica ni lo necesita. */
function hashText(text) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
/* El dispositivo que escribió no forma parte del contenido. */
function taskHash(task) { return hashText(stableStringify({ ...task, lastDeviceId: '' })); }

/* local, remote: listas de tareas normalizadas · base: { id: huella }
   complete: el listado remoto viene del servidor. Si viene de caché puede estar
   incompleto y una ausencia NO se puede interpretar como un borrado.
   legacySyncAt: solo en la primera conexión tras migrar de 6.x, que no guardaba base. */
function mergeTasks({ local, remote, base, deviceId = '', complete = true, legacySyncAt = '' }) {
  const localMap = new Map(local.map(t => [t.id, t])), remoteMap = new Map(remote.map(t => [t.id, t]));
  const nextBase = { ...base }, merged = new Map(), conflicts = [];
  for (const id of new Set([...localMap.keys(), ...remoteMap.keys(), ...Object.keys(base)])) {
    const L = localMap.get(id), R = remoteMap.get(id), B = base[id];
    if (!L && !R) { if (complete) delete nextBase[id]; continue; }
    if (!R) {
      if (!complete) { merged.set(id, L); continue; }
      const purgedElsewhere = B ? taskHash(L) === B : Boolean(legacySyncAt) && L.modifiedAt <= legacySyncAt;
      delete nextBase[id];
      if (!purgedElsewhere) merged.set(id, L);
      continue;
    }
    const remoteHash = taskHash(R);
    if (!L) {
      if (B && remoteHash === B) continue; // borrada aquí y sin cambios allí: queda por enviar el borrado
      merged.set(id, R); nextBase[id] = remoteHash; continue;
    }
    const localHash = taskHash(L);
    if (localHash === remoteHash) { merged.set(id, L); nextBase[id] = remoteHash; continue; }
    if (!B) {
      const keepLocal = L.modifiedAt > R.modifiedAt;
      merged.set(id, keepLocal ? L : R); nextBase[id] = remoteHash; continue;
    }
    if (localHash === B) { merged.set(id, R); nextBase[id] = remoteHash; continue; }
    if (remoteHash === B) { merged.set(id, L); continue; }
    // Cambió en los dos lados. Si lo remoto lo escribió este dispositivo es solo nuestro envío anterior.
    merged.set(id, L);
    if (deviceId && R.lastDeviceId === deviceId) nextBase[id] = remoteHash;
    else conflicts.push({ local: L, remote: R });
  }
  const order = [...local.map(t => t.id), ...remote.map(t => t.id)];
  return { tasks: [...new Set(order)].filter(id => merged.has(id)).map(id => merged.get(id)), base: nextBase, conflicts };
}
/* Qué falta por enviar: lo que difiere de la base y no está ya en vuelo ni en conflicto. */
function pendingChanges({ tasks, base, inFlight = new Map(), blocked = new Set() }) {
  const ids = new Set(tasks.map(t => t.id)), sets = [], deletes = [];
  for (const task of tasks) {
    if (blocked.has(task.id)) continue;
    const hash = taskHash(task);
    if (base[task.id] !== hash && inFlight.get(task.id) !== hash) sets.push({ task, hash });
  }
  for (const id of Object.keys(base)) if (!ids.has(id) && !blocked.has(id) && inFlight.get(id) !== 'deleted') deletes.push(id);
  return { sets, deletes };
}
