'use strict';

/* Organizador · detector de datos sensibles
   Regla de uso: en la app solo van referencias (nº de ticket, localidad…). Esto avisa
   antes de guardar datos personales o de infraestructura del cliente. Es una ayuda por
   patrones, no una garantía: no puede reconocer, por ejemplo, el nombre de una persona. */

const SENSITIVE_PATTERNS = [
  { label: 'un correo electrónico', re: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g },
  { label: 'una dirección IP', re: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g },
  { label: 'una dirección MAC', re: /\b(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}\b/gi },
  { label: 'un número de serie', re: /\b(?:s\/n|sn|n[ºo°]?\s?(?:de\s)?serie|serial(?:\snumber)?)\s*[:#=.-]?\s*(?=[a-z0-9-]*\d)[a-z0-9-]{5,}/gi },
  { label: 'un IBAN', re: /\bES\d{2}(?:\s?\d{4}){5}\b/gi },
  { label: 'un DNI o NIE', re: /\b(?:\d{8}|[XYZ]\d{7})-?[A-HJ-NP-TV-Z]\b/gi },
  { label: 'un teléfono', re: /(?<![\w-])(?:(?:\+|00)34[\s.-]?)?[6789]\d{2}[\s.-]?\d{3}[\s.-]?\d{3}(?![\w-])/g },
  { label: 'un teléfono', re: /(?<![\w-])(?:(?:\+|00)34[\s.-]?)?[6789]\d{2}(?:[\s.-]\d{2}){3}(?![\w-])/g }
];
function detectSensitive(...texts) {
  const text = texts.filter(Boolean).join(' \n ');
  return [...new Set(SENSITIVE_PATTERNS.filter(p => text.search(p.re) >= 0).map(p => p.label))];
}
function redactSensitive(text) {
  return SENSITIVE_PATTERNS.reduce((out, p) => out.replace(p.re, '•••'), String(text || ''));
}
