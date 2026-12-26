# Arquitectura · 7.2

Scripts clásicos cargados en orden por `index.html`. Sin compilación a propósito: GitHub Pages sirve la raíz de `main` y publicar es subir archivos.

| Archivo | Responsabilidad | DOM |
|---|---|---|
| `core.js` | Versión, claves de almacenamiento, fechas, recurrencias | No |
| `model.js` | Contrato de datos: normalizar tareas, ajustes y áreas; estados; migración | No |
| `privacy.js` | Detección de datos sensibles, PIN, CSV seguro | No |
| `parser.js` | Texto libre → tarea | No |
| `sync-core.js` | Decide qué versión gana (función pura) | No |
| `platform.js` | Diferencias iOS / Windows y altura completa en iPhone (`html.ios-app`) | Sí |
| `sync.js` | Firebase: leer, escribir, cuenta, conflictos | Sí |
| `flow-ui.js` | Tablero, En espera, áreas, avisos | Sí |
| `home.js` | Inicio (solo lectura) | Sí |
| `desktop.css` | Pantallas anchas: Ajustes a dos paneles y calendario a medida de la ventana | Sí |
| `app.js` | Resto de la interfaz, planificación y arranque | Sí |
| `sw.js` | Modo sin conexión | — |
| `vendor/` | SDK de Firebase alojado aquí, sin CDN | — |

## Reglas

1. **Todo dato externo pasa por `normalize*`** (copia, nube, localStorage). Es la barrera contra HTML malicioso en identificadores y colores.
2. **Los cambios de estado pasan por `transitionTask`**, que mantiene coherentes `status`, `completedAt` y los campos de espera.
3. **La base de sincronización solo avanza cuando el servidor confirma**, y no se escribe en la nube hasta haber visto su estado (`sync.fresh`).
4. Un paso de arranque que falle no impide los demás.
5. Cada fallo corregido deja una prueba.

## Sincronización

Mezcla a tres bandas por tarea: local, remota y *base* (huella de lo último que ambos tenían igual).

| Local vs. base | Remota vs. base | Resultado |
|---|---|---|
| igual | cambió | gana la remota |
| cambió | igual | se sube la local |
| cambió | cambió | conflicto: decide la persona |
| nueva | no existe | se sube |
| igual | no existe | se borró en otro equipo |

Una lectura desde caché nunca borra nada.

## Datos (esquema 7)

`status`: `todo` · `doing` · `waiting` · `done`. `area`: id de `settings.areas` o vacío.
`category: 'work'` se conserva solo para que un dispositivo que siga en 6.x no se rompa; se puede retirar cuando todos estén en 7.

## Actualizar el SDK de Firebase

Copiar `firebase-{app,auth,firestore}-compat.js` del paquete npm `firebase` a `vendor/`, quitar la línea `sourceMappingURL`, subir la versión de la app y pasar `test:sync`.

## Deuda conocida

- `app.js` y `styles.css` siguen siendo grandes. `styles.css` acumula capas de versiones y muchos `!important`.
- `localStorage` ronda los 5 MB. Suficiente para miles de tareas; si se añadieran adjuntos habría que pasar a IndexedDB.
