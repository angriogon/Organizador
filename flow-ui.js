'use strict';

/* Organizador · vistas de flujo de trabajo
   Tablero por estados, «En espera» con seguimientos, áreas configurables y aviso de
   datos sensibles. Usa el estado y las utilidades de interfaz definidos en app.js. */

const NO_AREA_FILTER = '@none';
const DONE_COLUMN_DAYS = 7;
const DONE_COLUMN_LIMIT = 25;

/* ---------- Áreas ---------- */
function areaOf(task) { return findArea(state.settings.areas, task.area); }
function areaTag(task) { const area = areaOf(task); return `<span class="area-tag area-${area.color}">${escapeHTML(area.name)}</span>`; }
function selectedAreaId() { return findArea(state.settings.areas, state.ui.areaFilter).id; }
function matchesAreaFilter(task) {
  const filter = state.ui.areaFilter;
  if (!filter) return true;
  return filter === NO_AREA_FILTER ? !areaOf(task).id : areaOf(task).id === filter;
}
function fillAreaSelect(select, value = '') {
  select.innerHTML = [...state.settings.areas, UNSORTED_AREA].map(a => `<option value="${a.id}">${escapeHTML(a.name)}</option>`).join('');
  select.value = findArea(state.settings.areas, value).id;
}
function renderAreaChips(box, tasks) {
  const filter = state.ui.areaFilter, count = id => tasks.filter(t => areaOf(t).id === id).length;
  const chip = (id, name, total, color) => `<button type="button" class="area-chip ${filter === id ? 'selected' : ''}" aria-pressed="${filter === id}" data-area-filter="${id}">${color ? `<i class="area-dot area-${color}"></i>` : ''}${escapeHTML(name)}<em>${total}</em></button>`;
  const unsorted = count('');
  if (filter === NO_AREA_FILTER && !unsorted) state.ui.areaFilter = '';
  box.innerHTML = chip('', 'Todas', tasks.length) + state.settings.areas.map(a => chip(a.id, a.name, count(a.id), a.color)).join('') + (unsorted ? chip(NO_AREA_FILTER, UNSORTED_AREA.name, unsorted, UNSORTED_AREA.color) : '');
}

/* ---------- Tablero y lista ---------- */
function flowTasks() { return state.tasks.filter(t => !t.archivedAt && !t.deletedAt); }
function boardColumns() {
  const since = Date.now() - DONE_COLUMN_DAYS * 86400000, tasks = flowTasks().filter(matchesAreaFilter);
  return TASK_STATUSES.map(status => {
    const rows = tasks.filter(t => t.status === status);
    if (status === 'done') return { status, rows: rows.filter(t => new Date(t.completedAt).getTime() > since).sort((a, b) => b.completedAt.localeCompare(a.completedAt)) };
    if (status === 'waiting') return { status, rows: rows.sort(compareFollowUp) };
    return { status, rows: rows.sort(stableTaskCompare) };
  });
}
function compareFollowUp(a, b) { return (a.followUpDate || '9999').localeCompare(b.followUpDate || '9999') || a.waitingSince.localeCompare(b.waitingSince); }
function waitingSummary(task) {
  const days = waitingDays(task), who = WAITING_LABELS[task.waitingType] + (task.waitingFor ? ` · ${task.waitingFor}` : '');
  return `${who} · ${days === 0 ? 'desde hoy' : days === 1 ? 'hace 1 día' : `hace ${days} días`}`;
}
function followUpLabel(task) {
  if (!task.followUpDate) return 'Sin fecha para reclamar';
  return isFollowUpDue(task) ? (task.followUpDate < todayISO() ? `Reclamar desde ${formatDate(task.followUpDate).toLowerCase()}` : 'Reclamar hoy') : `Reclamar ${formatDate(task.followUpDate, true).toLowerCase()}`;
}
function renderBoardCard(task) {
  const badges = [];
  if (task.status !== 'done') {
    if (isOverdueDeadline(task)) badges.push(`<span class="exception-badge due">Vencida · ${formatDate(task.deadline)}</span>`);
    else if (task.deadline === todayISO()) badges.push('<span class="exception-badge due">Vence hoy</span>');
    if (isTaskBlocked(task)) badges.push('<span class="exception-badge blocked">Bloqueada</span>');
  }
  if (task.status === 'waiting') badges.push(`<span class="exception-badge ${isFollowUpDue(task) ? 'due' : ''}">${escapeHTML(followUpLabel(task))}</span>`);
  if (task.subtasks.length) { const p = getSubtaskProgress(task); badges.push(`<span class="exception-badge">${p.done}/${p.total} pasos</span>`); }
  const when = task.status === 'done' ? `Hecha ${formatDate(toISO(new Date(task.completedAt))).toLowerCase()}` : task.scheduledDate ? `${formatDate(task.scheduledDate)}${task.scheduledTime ? ` · ${task.scheduledTime}` : ''}` : '';
  return `<article class="board-card" draggable="true" data-task-id="${task.id}" data-open-task="${task.id}">
    <div class="board-card-top">${areaTag(task)}<small>${when}</small></div>
    <button type="button" class="board-card-title" data-open-task="${task.id}">${task.priority === 'high' ? '<i class="priority-mark" title="Prioridad alta"></i>' : ''}${escapeHTML(task.title)}</button>
    ${task.status === 'waiting' ? `<p class="board-card-wait">${escapeHTML(waitingSummary(task))}</p>` : ''}
    ${badges.length ? `<div class="exception-row">${badges.join('')}</div>` : ''}
  </article>`;
}
function renderFlow() {
  if (state.route !== 'flow') return;
  const board = state.ui.flowMode !== 'list';
  renderAreaChips(els.flowAreaChips, flowTasks().filter(t => t.status !== 'done'));
  document.querySelectorAll('[data-flow-mode]').forEach(b => { const on = (b.dataset.flowMode === 'board') === board; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); });
  els.taskFilterGroup.hidden = board;
  els.flowBoard.hidden = !board;
  els.categoryTaskList.hidden = board;
  els.categoryEmpty.hidden = true;
  if (board) {
    els.flowBoard.innerHTML = boardColumns().map(({ status, rows }) => `<section class="board-column" data-board-status="${status}" aria-label="${STATUS_LABELS[status]}">
      <header><i class="status-dot status-${status}"></i><strong>${STATUS_LABELS[status]}</strong><em>${rows.length}</em></header>
      <div class="board-cards">${rows.slice(0, status === 'done' ? DONE_COLUMN_LIMIT : 200).map(renderBoardCard).join('') || `<p class="board-empty">${{ todo: 'Nada pendiente', doing: 'Nada en curso', waiting: 'No esperas a nadie', done: 'Nada cerrado en 7 días' }[status]}</p>`}</div>
    </section>`).join('');
    return;
  }
  let tasks = flowTasks().filter(matchesAreaFilter);
  if (state.taskFilter !== 'all') tasks = tasks.filter(t => !t.completedAt);
  if (state.taskFilter === 'today') tasks = tasks.filter(t => t.scheduledDate === todayISO() || t.deadline === todayISO() || isOverdueDeadline(t) || isFollowUpDue(t));
  tasks.sort((a, b) => Number(Boolean(a.completedAt)) - Number(Boolean(b.completedAt)) || stableTaskCompare(a, b));
  els.categoryTaskList.innerHTML = tasks.map(renderTaskItem).join('');
  els.categoryEmpty.hidden = tasks.length > 0;
}

/* ---------- En espera ---------- */
function waitingTasks() { return activeTasks().filter(t => t.status === 'waiting').sort(compareFollowUp); }
function dueFollowUps() { return waitingTasks().filter(t => isFollowUpDue(t)); }
function renderWaitingRow(task) {
  return `<article class="waiting-row ${isFollowUpDue(task) ? 'due' : ''}" data-task-id="${task.id}">
    <button type="button" class="waiting-main" data-open-task="${task.id}"><strong>${escapeHTML(task.title)}</strong><span>${escapeHTML(waitingSummary(task))}</span><small>${escapeHTML(followUpLabel(task))}${task.followUpCount ? ` · reclamada ${task.followUpCount} ${task.followUpCount === 1 ? 'vez' : 'veces'}` : ''}</small></button>
    <div class="waiting-actions"><button type="button" class="ghost-btn compact" data-followed-up="${task.id}">Reclamado</button><button type="button" class="primary-btn compact" data-answered="${task.id}">Ya respondió</button></div>
  </article>`;
}
function renderWaiting() {
  if (state.route !== 'waiting') return;
  const all = waitingTasks();
  renderAreaChips(els.waitingAreaChips, all);
  const tasks = all.filter(matchesAreaFilter), groups = [
    ['Toca reclamar', tasks.filter(t => isFollowUpDue(t))],
    ['Esperando respuesta', tasks.filter(t => t.followUpDate && !isFollowUpDue(t))],
    ['Sin fecha para reclamar', tasks.filter(t => !t.followUpDate)]
  ].filter(([, rows]) => rows.length);
  els.waitingList.innerHTML = groups.map(([title, rows]) => `<section class="waiting-group"><h3>${title} <em>${rows.length}</em></h3>${rows.map(renderWaitingRow).join('')}</section>`).join('')
    || '<div class="empty-state"><h3>No esperas a nadie</h3><p>Cuando una gestión dependa de otra persona, abre la tarea y márcala «En espera». Te avisaré cuando toque reclamar.</p></div>';
}
function renderHomeFlow() {
  const active = activeTasks(), due = dueFollowUps();
  const cell = (label, value, attrs, tone = '') => `<button type="button" class="flow-stat ${tone}" ${attrs}><strong>${value}</strong><span>${label}</span></button>`;
  els.flowStrip.innerHTML = cell('Pendientes', active.filter(t => t.status === 'todo').length, 'data-go="flow"')
    + cell('En curso', active.filter(t => t.status === 'doing').length, 'data-go="flow"')
    + cell('En espera', active.filter(t => t.status === 'waiting').length, 'data-go="waiting"')
    + cell('Vencidas', active.filter(isOverdueDeadline).length, 'data-go="overdue"', active.some(isOverdueDeadline) ? 'alert' : '');
  els.followUpBlock.hidden = !due.length;
  els.followUpBlock.innerHTML = due.length ? `<div class="follow-up-head"><h3>Toca reclamar</h3>${due.length > 3 ? `<button type="button" class="text-btn" data-go="waiting">Ver las ${due.length}</button>` : ''}</div>${due.slice(0, 3).map(renderWaitingRow).join('')}` : '';
  els.waitingNavCount.hidden = !due.length;
  els.waitingNavCount.textContent = due.length;
}
function followUpPresets() {
  const today = todayISO(), day = n => state.settings.workFreeWeekend ? addWorkdays(today, n) : addDays(today, n);
  return [[formatDate(day(1), true), day(1)], [formatDate(day(2), true), day(2)], ['En 1 semana', addDays(today, 7)]];
}
function followUpPicker(value) {
  return `<span class="choice-title">¿Cuándo reclamar?</span><div class="choice-row traits-row">${followUpPresets().map(([label, date]) => `<button type="button" class="${date === value ? 'selected' : ''}" data-wait-date="${date}">${escapeHTML(label)}</button>`).join('')}</div>
    <label class="field"><span>Otra fecha <small>vacía = sin aviso</small></span><input id="waitDate" type="date" min="${todayISO()}" value="${value}" /></label>`;
}
function openWaitingSheet(id) {
  const task = findTask(id);
  if (!task) return;
  const type = task.waitingType || 'client', date = task.followUpDate || followUpPresets()[1][1];
  showActionSheet(`${sheetHeader('En espera', task.title)}
    <span class="choice-title">¿De quién depende?</span>
    <div class="choice-row traits-row" id="waitTypes">${Object.entries(WAITING_LABELS).map(([key, label]) => `<button type="button" class="${key === type ? 'selected' : ''}" data-wait-type="${key}">${label}</button>`).join('')}</div>
    <label class="field"><span>¿Qué esperas? <small>opcional</small></span><input id="waitFor" type="text" maxlength="80" autocomplete="off" placeholder="Ej. confirmación de la visita" value="${escapeHTML(task.waitingFor)}" /></label>
    ${followUpPicker(date)}
    <p class="sensitive-warning" role="alert" hidden></p>
    <div class="sheet-actions"><button type="button" class="ghost-btn" data-close-action>Cancelar</button><button type="button" class="primary-btn" data-wait-save="${task.id}">Poner en espera</button></div>`);
}
function saveWaiting(id) {
  const task = findTask(id), waitingFor = document.getElementById('waitFor').value;
  if (!task || !passesSensitiveGuard(els.actionSheetContent, [waitingFor])) return;
  const waitingType = document.querySelector('#waitTypes .selected')?.dataset.waitType, followUpDate = document.getElementById('waitDate').value;
  mutateWithUndo('En espera', () => {
    clearActiveNow(id);
    transitionTask(task, 'waiting', { waitingType, waitingFor, followUpDate });
    appendTaskHistory(task, 'waiting');
  }, { lockKey: `status:${id}` });
  closeActionSheet();
}
function openFollowedUp(id) {
  const task = findTask(id);
  if (!task) return;
  showActionSheet(`${sheetHeader('Reclamado', task.title)}<p class="action-meta">Lo apunto en el historial. Si no contestan, te vuelvo a avisar.</p>${followUpPicker(followUpPresets()[1][1])}
    <div class="sheet-actions"><button type="button" class="ghost-btn" data-close-action>Cancelar</button><button type="button" class="primary-btn" data-followed-up-save="${task.id}">Guardar</button></div>`);
}
function saveFollowedUp(id) {
  const task = findTask(id), date = document.getElementById('waitDate').value;
  if (!task) return;
  mutateWithUndo('Reclamación anotada', () => { task.followUpCount += 1; task.followUpDate = safeDate(date); appendTaskHistory(task, 'follow-up'); }, { lockKey: `status:${id}` });
  closeActionSheet();
}
function markAnswered(id) {
  const task = findTask(id);
  if (!task) return;
  mutateWithUndo('Respuesta recibida · vuelve a hoy', () => {
    transitionTask(task, 'todo');
    task.scheduledDate = todayISO(); task.scheduledTime = '';
    appendTaskHistory(task, 'answered');
    considerTaskForFocus(task);
  }, { lockKey: `status:${id}` });
}
function setTaskStatus(id, status) {
  const task = findTask(id);
  if (!task || (task.status === status && status !== 'waiting')) { closeActionSheet(); return; }
  if (status === 'waiting') { openWaitingSheet(id); return; }
  closeActionSheet();
  if (status === 'done') { setTimeout(() => completeTask(id), 40); return; }
  mutateWithUndo(task.completedAt ? 'Tarea reabierta' : STATUS_LABELS[status], () => {
    if (status === 'todo') clearActiveNow(id);
    transitionTask(task, status);
    appendTaskHistory(task, `status-${status}`);
  }, { lockKey: `status:${id}` });
}
function statusChips(task) {
  return `<div class="status-chips" role="group" aria-label="Estado">${TASK_STATUSES.map(s => `<button type="button" class="${task.status === s ? 'selected' : ''}" aria-pressed="${task.status === s}" data-set-status="${s}" data-id="${task.id}"><i class="status-dot status-${s}"></i>${STATUS_LABELS[s]}</button>`).join('')}</div>`;
}

/* ---------- Editor de áreas (Ajustes) ---------- */
function renderAreaEditor() {
  const areas = state.settings.areas;
  els.areaEditor.innerHTML = areas.map((a, i) => `<div class="area-edit-row" data-area-row="${a.id}">
      <button type="button" class="area-color area-${a.color}" data-area-color="${a.id}" aria-label="Cambiar color de ${escapeHTML(a.name)}" title="Cambiar color"></button>
      <input type="text" maxlength="32" value="${escapeHTML(a.name)}" data-area-name="${a.id}" aria-label="Nombre del área" />
      <button type="button" class="icon-btn subtle" data-area-up="${a.id}" ${i ? '' : 'disabled'} aria-label="Subir ${escapeHTML(a.name)}">↑</button>
      <button type="button" class="icon-btn subtle" data-area-remove="${a.id}" ${areas.length > 1 ? '' : 'disabled'} aria-label="Quitar ${escapeHTML(a.name)}">${ICON('trash')}</button>
    </div>`).join('') + (areas.length < MAX_AREAS ? '<div class="area-edit-row"><input type="text" id="newAreaName" maxlength="32" placeholder="Nueva área" aria-label="Nueva área" /><button type="button" class="ghost-btn compact" data-area-add>Añadir</button></div>' : '');
}
function saveAreas(areas) {
  state.settings.areas = normalizeAreas(areas);
  saveAll(); render(); renderAreaEditor();
}
function renameArea(id, name) {
  const clean = safeText(name, 32);
  if (!clean) { renderAreaEditor(); return; }
  // Sin repintar el editor: el foco ya está en otro campo y se perdería lo que se escriba.
  state.settings.areas = normalizeAreas(state.settings.areas.map(a => a.id === id ? { ...a, name: clean } : a));
  saveAll(); render();
}
function addArea() {
  const name = safeText(document.getElementById('newAreaName').value, 32), areas = state.settings.areas;
  if (!name) return;
  if (areas.some(a => plainText(a.name) === plainText(name))) { toast('Ya hay un área con ese nombre.'); return; }
  const used = new Set(areas.map(a => a.color));
  saveAreas([...areas, { id: areaSlug(name, areas), name, color: AREA_COLORS.find(c => !used.has(c)) || 'slate' }]);
}
function removeArea(id) {
  const area = findArea(state.settings.areas, id), count = state.tasks.filter(t => t.area === id && !t.deletedAt).length;
  if (count && !confirm(`«${area.name}» tiene ${count} ${count === 1 ? 'tarea, que quedará' : 'tareas, que quedarán'} sin clasificar. ¿Quitar el área?`)) return;
  const now = new Date().toISOString();
  for (const t of state.tasks) if (t.area === id) { t.area = ''; t.modifiedAt = now; }
  if (state.ui.areaFilter === id) state.ui.areaFilter = '';
  saveAreas(state.settings.areas.filter(a => a.id !== id));
}

/* ---------- Aviso de datos sensibles ----------
   La primera vez avisa y no guarda; si se confirma con el mismo texto, guarda. */
function passesSensitiveGuard(root, texts) {
  const box = root.querySelector('.sensitive-warning'), key = texts.join('\n');
  const found = state.settings.sensitiveGuard ? detectSensitive(...texts) : [];
  if (!found.length || box.dataset.accepted === key) { box.hidden = true; box.dataset.accepted = ''; return true; }
  box.dataset.accepted = key;
  box.textContent = `Parece que hay ${found.join(', ')}. Esto se sincroniza con tu cuenta personal: mejor deja solo la referencia del ticket. Si es un falso aviso, vuelve a pulsar guardar.`;
  box.hidden = false;
  box.scrollIntoView({ block: 'nearest' });
  return false;
}

/* ---------- Órdenes ---------- */
const FLOW_COMMANDS = {
  'data-area-filter': el => { state.ui.areaFilter = el.dataset.areaFilter; saveUI(); renderFlow(); renderWaiting(); renderContextIsland(); },
  'data-flow-mode': el => { state.ui.flowMode = el.dataset.flowMode; saveUI(); renderFlow(); },
  'data-go': el => { const to = el.dataset.go; if (to === 'overdue') openOverdueReview(); else goTo(to); },
  'data-set-status': el => setTaskStatus(el.dataset.id, el.dataset.setStatus),
  'data-wait-type': el => el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('selected', b === el)),
  'data-wait-date': el => { document.getElementById('waitDate').value = el.dataset.waitDate; el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('selected', b === el)); },
  'data-wait-save': el => saveWaiting(el.dataset.waitSave),
  'data-followed-up': el => openFollowedUp(el.dataset.followedUp),
  'data-followed-up-save': el => saveFollowedUp(el.dataset.followedUpSave),
  'data-answered': el => markAnswered(el.dataset.answered),
  'data-area-color': el => { const id = el.dataset.areaColor; saveAreas(state.settings.areas.map(a => a.id === id ? { ...a, color: AREA_COLORS[(AREA_COLORS.indexOf(a.color) + 1) % AREA_COLORS.length] } : a)); },
  'data-area-up': el => { const areas = [...state.settings.areas], i = areas.findIndex(a => a.id === el.dataset.areaUp); if (i > 0) { [areas[i - 1], areas[i]] = [areas[i], areas[i - 1]]; saveAreas(areas); } },
  'data-area-remove': el => removeArea(el.dataset.areaRemove),
  'data-area-add': () => addArea(),
  'data-sign-out': el => signOutCloud(el.dataset.signOut).catch(error => { logClientError('sign-out', error); toast(firebaseErrorText(error)); }),
  'data-restore-backup': el => previewLocalBackup(Number(el.dataset.restoreBackup))
};
function runFlowCommand(target) {
  for (const [attr, run] of Object.entries(FLOW_COMMANDS)) {
    const el = target.closest(`[${attr}]`);
    if (el) { if (!el.disabled) run(el); return true; }
  }
  return false;
}

function initFlowEvents() {
  let dragged = '';
  const column = event => event.target.closest?.('[data-board-status]');
  const clear = () => document.querySelectorAll('.board-column.drop-target').forEach(c => c.classList.remove('drop-target'));
  els.flowBoard.addEventListener('dragstart', event => {
    const card = event.target.closest?.('.board-card');
    if (!card) return;
    dragged = card.dataset.taskId;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', dragged);
    card.classList.add('dragging');
  });
  els.flowBoard.addEventListener('dragover', event => {
    const target = column(event);
    if (!dragged || !target) return;
    event.preventDefault();
    if (!target.classList.contains('drop-target')) { clear(); target.classList.add('drop-target'); }
  });
  els.flowBoard.addEventListener('drop', event => {
    const target = column(event), id = dragged;
    if (!id || !target) return;
    event.preventDefault();
    clear(); dragged = '';
    if (findTask(id)?.status !== target.dataset.boardStatus) setTaskStatus(id, target.dataset.boardStatus);
  });
  els.flowBoard.addEventListener('dragend', event => { dragged = ''; clear(); event.target.closest?.('.board-card')?.classList.remove('dragging'); });
  els.areaEditor.addEventListener('change', event => { const id = event.target.dataset.areaName; if (id) renameArea(id, event.target.value); });
  els.areaEditor.addEventListener('keydown', event => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    if (event.target.id === 'newAreaName') addArea(); else event.target.blur();
  });
}
