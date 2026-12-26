# Auditoría de la 6.0.6 y correcciones de la 7.0

**Comprobado** = reproducido ejecutando la app. **Lectura** = deducido del código.

## Crítico

| Hallazgo | Evidencia | Corrección |
|---|---|---|
| La app publicada fallaba al arrancar (`formatDuration is not defined`): Inicio sin pintar y Firebase sin iniciar | Comprobado | Función corregida y arranque por pasos aislados |
| Las tareas creadas sin conexión o antes de conectar se perdían al sincronizar | Comprobado | Mezcla a tres bandas |
| Un cambio hecho mientras otro se enviaba no se subía nunca y después se perdía | Comprobado | Seguimiento de escrituras en vuelo |
| Una copia de seguridad manipulada ejecutaba código en la app (XSS almacenado) | Comprobado | Normalización de todo dato externo y CSP |

## Alto

| Hallazgo | Evidencia | Corrección |
|---|---|---|
| Cambiar de cuenta mezclaba y subía los datos de la anterior | Lectura | Copia local, datos separados por cuenta |
| Deshacer restauraba la lista entera y podía borrar lo llegado de otro equipo | Lectura | Deshacer solo afecta a lo cambiado |
| Los clics delegados quedaban anulados porque `<body>` lleva `data-route`: huecos, días y tareas de Planificar no respondían | Comprobado | Selector corregido |
| SDK de Firebase desde CDN sin verificación de integridad; sin CSP | Lectura | SDK alojado en el repositorio y CSP |
| PIN con SHA-256 sin sal, sin límite de intentos y con atajos de teclado activos tras el bloqueo | Lectura | PBKDF2 con sal, espera progresiva, atajos bloqueados |
| Al cerrar sesión, Firestore dejaba su copia en el equipo | Lectura | Opción de borrarlo todo |
| Exportar a CSV permitía inyectar fórmulas en Excel | Lectura | Celdas neutralizadas, `;` y BOM para Excel en español |

## Medio

- Conflictos falsos por el orden de las claves de Firestore; lotes de más de 500 escrituras; si el SDK no cargaba, no se reintentaba.
- Reglas de Firestore sin validar forma ni tamaño.
- El Service Worker guardaba respuestas de error.
- Tareas recurrentes generadas en el pasado; los lunes contaban como ausencia; se proponían fines de semana.
- El intérprete borraba «alta», «baja» o «casa» del título y leía «24/7» como fecha.
- «Ahora» heredaba el tiempo de la tarea anterior y contaba las pausas.
- `localStorage` lleno podía bloquear la app.
- Modo oscuro: botón «Empezar» ilegible.
- De los 9 archivos de prueba, 3 no podían ejecutarse, 3 fallaban y los otros 3 solo buscaban texto en el código.

## Riesgos que siguen ahí

- El PIN no cifra: quien tenga acceso al perfil del navegador puede leer los datos.
- La CSP necesita `style-src 'unsafe-inline'` por los estilos en línea.
- La configuración web de Firebase es pública por diseño. La protección real son las reglas y cerrar el registro.
- Sin servidor no hay avisos con la app cerrada.
- El zoom está bloqueado por diseño, lo que perjudica la accesibilidad.
