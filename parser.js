'use strict';

/* Organizador · entrada natural
   "Reclamar pieza INC-1234 mañana 10:30 20m #rutas !alta"
   Prioridad y área llevan marca explícita (! y #) a propósito: en trabajo de soporte
   «dar de baja», «alta de usuario» o «clientes» forman parte del título. */

const WEEKDAYS = { lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6, domingo: 0 };

function parseNaturalTask(input, areas = [], today = todayISO()) {
  let rest = String(input || '').trim();
  const result = {};
  if (!rest) return result;
  // plainText conserva la longitud para el español, así que los índices coinciden.
  const take = (re, use) => {
    const m = plainText(rest.normalize('NFC')).match(re);
    if (!m || use(m) === false) return false;
    rest = rest.normalize('NFC');
    rest = `${rest.slice(0, m.index)} ${rest.slice(m.index + m[0].length)}`;
    return true;
  };
  const nextWeekday = name => {
    const delta = (WEEKDAYS[name] - parseISODate(today).getDay() + 7) % 7;
    return addDays(today, delta || 7);
  };
  const days = Object.keys(WEEKDAYS).join('|');

  take(/#([a-z0-9][\w-]*)/, m => {
    const area = areas.find(a => plainText(a.id).startsWith(m[1]) || plainText(a.name).replace(/[^a-z0-9]+/g, '-').startsWith(m[1]));
    if (!area) return false;
    result.area = area.id;
  });
  take(/(?:^|\s)!(alta|media|baja)\b/, m => { result.priority = { alta: 'high', media: 'medium', baja: 'low' }[m[1]]; })
    || take(/\bprioridad\s+(alta|media|baja)\b/, m => { result.priority = { alta: 'high', media: 'medium', baja: 'low' }[m[1]]; });
  take(/\benergia\s+(baja|normal|alta)\b/, m => { result.energy = { baja: 'low', normal: 'normal', alta: 'high' }[m[1]]; });

  // El límite se busca antes que el día suelto: si no, «antes del viernes» se leería como «viernes».
  take(new RegExp(`\\bantes del?\\s+(${days})\\b`), m => { result.deadline = nextWeekday(m[1]); });
  take(/\bpasado manana\b/, () => { result.scheduledDate = addDays(today, 2); })
    || take(/(?<!\b(?:la|de|por la|esta) )\bmanana\b/, () => { result.scheduledDate = addDays(today, 1); })
    || take(/\bhoy\b/, () => { result.scheduledDate = today; })
    || take(new RegExp(`\\b(?:el\\s+)?(${days})\\b`), m => { result.scheduledDate = nextWeekday(m[1]); });
  take(/(?<![\w/-])(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?(?![\w/-])/, m => {
    if (m[0] === '24/7') return false;
    const pad = v => String(v).padStart(2, '0'), year = m[3] ? (m[3].length === 2 ? `20${m[3]}` : m[3]) : today.slice(0, 4);
    let iso = `${year}-${pad(m[2])}-${pad(m[1])}`;
    if (!isValidISODate(iso)) return false;
    // Sin año, una fecha ya pasada se entiende como la del año que viene.
    if (!m[3] && iso < addDays(today, -60)) iso = `${Number(year) + 1}${iso.slice(4)}`;
    if (!isValidISODate(iso)) return false;
    result.scheduledDate = iso;
  });
  take(/(?<![\d:])(?:a las\s+)?([01]?\d|2[0-3]):([0-5]\d)(?![\d:])/, m => { result.scheduledTime = `${m[1].padStart(2, '0')}:${m[2]}`; });
  take(/(?<![\w-])(\d{1,2})\s*h(?:oras?)?(?:\s*(\d{1,2})\s*m(?:in(?:utos?)?)?)?\b|(?<![\w-])(\d{1,3})\s*m(?:in(?:utos?)?)?\b/, m => {
    const minutes = Number(m[1] || 0) * 60 + Number(m[2] || m[3] || 0);
    if (!minutes || minutes > 720) return false;
    result.duration = minutes;
  });
  for (const [recurrence, re] of [['workdays', /\b(?:cada dia laborable|de lunes a viernes)\b/], ['daily', /\bcada dia\b/], ['weekly', /\bcada semana\b/], ['monthly', /\bcada mes\b/]]) {
    if (take(re, () => { result.recurrence = recurrence; })) break;
  }
  take(/\bproyecto:?\s+([^,;]+)$/, m => { result.project = rest.normalize('NFC').slice(m.index + m[0].length - m[1].length, m.index + m[0].length).trim(); });

  result.title = rest.replace(/\s{2,}/g, ' ').replace(/\s+([,.;])/g, '$1').trim().replace(/^[-,.;\s]+|[-,;\s]+$/g, '');
  return result;
}
