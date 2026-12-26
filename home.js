'use strict';

/* Organizador · Inicio
   Solo información: cómo está el día, qué toca hoy y a quién reclamar. Tocar una cifra
   o una fila abre su detalle; no hay botones de acción en esta vista. */

const HOME_AGENDA_LIMIT = 8;
const HOME_FOLLOWUP_LIMIT = 5;

function greetingText() {
  const hour = new Date().getHours(), name = state.settings.name;
  return `${hour < 6 || hour >= 20 ? 'Buenas noches' : hour < 14 ? 'Buenos días' : 'Buenas tardes'}${name ? `, ${name}` : ''}`;
}

/* Lo de hoy: primero lo que tiene hora; después lo vencido, lo que está en curso y el resto.
   Incluye lo que quedó planificado para un día anterior: si no, desaparecería de la vista. */
function homeAgenda() {
  const today = todayISO();
  const timed = getAgendaItems(today).filter(i => !i.completed && findTask(i.id)?.status !== 'waiting');
  const shown = new Set(timed.map(i => i.id));
  const rank = t => (isOverdueDeadline(t) ? 0 : t.status === 'doing' ? 1 : t.deadline === today ? 2 : 3);
  const untimed = activeTasks()
    .filter(t => !shown.has(t.id) && t.status !== 'waiting' && (t.status === 'doing' || (t.scheduledDate && t.scheduledDate <= today) || (t.deadline && t.deadline <= today)))
    .sort((a, b) => rank(a) - rank(b) || stableTaskCompare(a, b))
    .map(t => ({ id: t.id, type: 'task', title: t.title, color: areaOf(t).color, time: '' }));
  return [...timed, ...untimed];
}
function homeItemNote(item) {
  const task = item.type === 'task' && findTask(item.id);
  if (!task) return ['Agenda', ''];
  if (isOverdueDeadline(task)) return [`Vencida · ${formatDate(task.deadline).toLowerCase()}`, 'alert'];
  if (task.deadline === todayISO()) return ['Vence hoy', 'warn'];
  if (task.status === 'doing') return ['En curso', ''];
  if (task.scheduledDate && task.scheduledDate < todayISO()) return [`Desde ${formatDate(task.scheduledDate).toLowerCase()}`, ''];
  return ['', ''];
}
function renderHomeItem(item) {
  const [note, tone] = homeItemNote(item), tag = item.type === 'task' ? 'button' : 'div';
  const time = item.time === 'Todo el día' ? 'Día' : item.time;
  return `<${tag} class="home-item" ${item.type === 'task' ? `type="button" data-open-task="${item.id}"` : ''}>
    <span class="home-time">${time || '<span aria-hidden="true">—</span>'}</span><i class="area-dot area-${item.color}"></i>
    <span class="home-title">${escapeHTML(item.title)}</span>${note ? `<small class="${tone}">${escapeHTML(note)}</small>` : ''}
  </${tag}>`;
}
function renderHomeFollowUp(task) {
  return `<button type="button" class="home-item home-follow" data-open-task="${task.id}">
    <i class="area-dot area-${areaOf(task).color}"></i>
    <span class="home-title">${escapeHTML(task.title)}<em>${escapeHTML(waitingSummary(task))}</em></span>
  </button>`;
}
function moreRow(extra, route) { return extra > 0 ? `<button type="button" class="home-more" data-go="${route}">${extra} más</button>` : ''; }

function renderHome() {
  const active = activeTasks(), due = dueFollowUps(), agenda = homeAgenda(), overdue = active.filter(isOverdueDeadline).length;
  const by = status => active.filter(t => t.status === status).length;
  const stat = (label, value, go, tone = '') => `<button type="button" class="home-stat ${tone}" data-go="${go}"><strong>${value}</strong><span>${label}</span></button>`;
  els.flowStrip.innerHTML = stat('Pendientes', by('todo'), 'flow') + stat('En curso', by('doing'), 'flow')
    + stat('En espera', by('waiting'), 'waiting') + stat('Vencidas', overdue, 'overdue', overdue ? 'alert' : '');
  const done = completedToday().length;
  els.homeDone.textContent = done ? `${done} ${done === 1 ? 'hecha' : 'hechas'}` : '';
  els.homeAgenda.innerHTML = agenda.length
    ? agenda.slice(0, HOME_AGENDA_LIMIT).map(renderHomeItem).join('') + moreRow(agenda.length - HOME_AGENDA_LIMIT, 'flow')
    : '<p class="home-empty">Nada previsto para hoy.</p>';
  els.followUpBlock.hidden = !due.length;
  els.homeFollowUps.innerHTML = due.slice(0, HOME_FOLLOWUP_LIMIT).map(renderHomeFollowUp).join('') + moreRow(due.length - HOME_FOLLOWUP_LIMIT, 'waiting');
  els.homeCols.classList.toggle('has-follow-ups', due.length > 0);
  els.waitingNavCount.hidden = !due.length;
  els.waitingNavCount.textContent = due.length;
}
function openOverdueReview() {
  const tasks = activeTasks().filter(isOverdueDeadline).sort((a, b) => a.deadline.localeCompare(b.deadline));
  if (!tasks.length) { toast('No hay nada vencido.'); return; }
  showActionSheet(`${sheetHeader('Vencidas', tasks.length === 1 ? '1 tarea' : `${tasks.length} tareas`)}<div class="task-list">${tasks.map(renderTaskItem).join('')}</div>`);
}
