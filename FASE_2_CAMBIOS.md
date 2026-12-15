# Fase 2 — Login y navegación global

## Alcance

Se refinó el acceso y la navegación compartida de la Plataforma Educativa IDS. Se conservaron las secciones existentes y no se rediseñaron los dashboards por rol.

## Cambios

- Se actualizó la navegación común con identificación textual del Instituto Domingo Savio, acceso a la portada pública, entrada al panel inicial del usuario autenticado y cierre de sesión.
- Se reorganizó el login para distinguir los accesos familiar e institucional. La recuperación indica los identificadores admitidos por el flujo actual (CI o celular registrado), y las cuentas ficticias de demostración quedaron en un apartado secundario.
- Se mejoraron el diseño adaptable, los estados de carga, los mensajes accesibles, el foco visible y la consideración de movimiento reducido.
- Se retiró de la interfaz el control de ahorro de datos, que no ocultaba contenido útil en las vistas. No se cambió el store de interfaz.
- Si falla la petición de cierre de sesión, la interfaz informa que no pudo confirmarse la revocación del servidor y dirige a `/login`; no muestra un cierre confirmado.
- Se ajustó el pie de página compartido y una leyenda editorial existente en la portada.

## Flujos y límites preservados

No se modificaron rutas, guards, autenticación, stores de autenticación, servicios, endpoints, contratos API ni código backend. Se conservaron los flujos de acceso familiar por CI/celular y código, acceso institucional, inicio institucional simulado y recuperación. Los accesos de demostración existentes siguen disponibles dentro del desplegable secundario.

La prueba del cierre de sesión simula una respuesta fallida del endpoint y verifica el aviso y la navegación. No se verificó la revocación real de la cookie o del identificador de sesión contra un backend en ejecución.

## Verificación

- `cd frontend && npm run build` — correcto.
- `cd frontend && npm test` — 4 archivos y 12 pruebas correctas. Las pruebas nuevas verifican los enlaces y la etiqueta de rol en los seis perfiles, además del aviso y la ruta de salida cuando falla el endpoint de cierre.
- Prueba local con Vite: `/`, `/login`, `/docente`, `/apoderado`, `/estudiante`, `/regente`, `/secretaria` y `/director` responden con el documento de la SPA (HTTP 200). Esto verifica el fallback del servidor frontend; el acceso a rutas privadas continúa sujeto a los guards sin cambios.
- Los recursos `/images/ids/fachada.webp` y `/images/ids/equipo-institucional.webp` responden HTTP 200 como `image/webp`.
- `git diff --check` — correcto. No hay cambios en `frontend/src/router/index.js` ni en `backend/`.

## Pendientes y riesgos

- No se ejecutó un backend conectado ni una sesión real en navegador. Por eso no se pudo confirmar la revocación de la cookie/sesión en servidor ni probar operaciones privadas reales; la prueba de fallo usa una API simulada.
- Los accesos de demostración conservan su comportamiento académico actual y están rotulados como ficticios. Antes de una demostración pública, conviene confirmar que el entorno y los datos de demostración estén disponibles.

## Archivos de esta fase

- `frontend/src/App.vue`
- `frontend/src/assets/styles.css`
- `frontend/src/views/LoginView.vue`
- `frontend/src/views/PublicHomeView.vue` (ajuste de una leyenda existente)
- `frontend/tests/AppNavigation.test.js`
- `FASE_2_CAMBIOS.md`

Los cambios preexistentes de la portada, el informe `AUDITORIA_UX_ROLES.md` y los recursos de `frontend/public/images/` se conservaron.
