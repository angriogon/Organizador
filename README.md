# Organizador de trabajo

PWA para controlar el flujo de trabajo: qué tengo pendiente, qué está en curso, de quién estoy esperando respuesta y cuándo toca reclamar. Funciona sin conexión y, si se quiere, sincroniza móvil y Windows con un proyecto propio de Firebase.

Sin compilación ni dependencias en producción: HTML, CSS y JavaScript servidos por GitHub Pages.

## Qué hace

| Vista | Para qué |
|---|---|
| **Inicio** | Solo información: contadores por estado, lo de hoy ordenado por hora y a quién toca reclamar. Tocar abre el detalle. |
| **Planificar** (escritorio) | Semana completa, riesgos, listas automáticas y reequilibrio de carga. |
| **Flujo** | Tablero Pendiente · En curso · En espera · Hecho, con arrastrar y soltar. También como lista. |
| **En espera** | Qué depende de un cliente, técnico, proveedor o compañero, desde cuándo y cuándo reclamar. |
| **Calendario** | Agenda por día con eventos importados. |

**Áreas de trabajo** configurables en *Ajustes → Áreas de trabajo*: se renombran, reordenan, añaden y quitan sin perder tareas.

**Captura rápida**: `Confirmar visita INC0012345 mañana 10:00 20m #rutas alta`. El nº de ticket se conserva en el título; fecha, hora, duración, área y prioridad se interpretan.

**Atajos**: `N` nueva · `/` buscar · `A` ahora · `T` inicio · `F` flujo · `E` en espera · `Ctrl+K` órdenes.

## Datos

- Se guardan en el dispositivo (`localStorage`) y, con cuenta, en Firestore bajo `users/{uid}`.
- **Pensada para guardar referencias, no datos de clientes.** Avisa si detecta IP, email, teléfono, nº de serie o similares antes de guardar. Es una ayuda, no un filtro infalible.
- El PIN tapa la pantalla; **no cifra** los datos. En un equipo compartido usa *Desconectar → Borrarlos de este equipo*.
- Copia completa en *Ajustes → Datos y copias*. La papelera se vacía a los 30 días.

## Publicar

1. `main` / raíz en *Settings → Pages*.
2. Firebase es opcional: ver [CONFIGURACION-FIREBASE.md](CONFIGURACION-FIREBASE.md).
3. Al cambiar `firestore.rules` hay que publicarlas a mano en la consola: GitHub Pages no las despliega.

En cada versión, sube el número en `core.js`, `sw.js`, `package.json` y los `?v=` de `index.html`. `npm test` falla si no coinciden.

## Pruebas

```bash
npm test
```

```bash
npm install && npm run test:app
```

```bash
npm install --no-save firebase-tools@13 && npm run test:sync
```

La primera no necesita instalar nada. La segunda abre la app en Chromium. La tercera sincroniza dos dispositivos contra los emuladores de Firebase (requiere Java) y nunca toca el proyecto real.

Más detalle: [ARCHITECTURE.md](ARCHITECTURE.md) · [docs/AUDITORIA.md](docs/AUDITORIA.md)
