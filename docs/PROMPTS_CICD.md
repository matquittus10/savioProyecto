# Bitácora de prompts CI/CD

## 2026-12-16 — Fase CI/CD 01: conectar CI con publicación Docker

### Prompt recibido

> Vamos a comenzar el cierre técnico del pipeline CI/CD de savioProyecto.
>
> CONTEXTO: El MVP está funcionalmente terminado. La entrega académica es hoy, 16 de diciembre de 2026, y la defensa es mañana. Repositorio: https://github.com/matquittus10/savioProyecto. Soy Josué Bernal, responsable del pipeline CI/CD, Docker y despliegue. Rodo trabaja en pruebas, control de calidad, linter, SAST y seguridad; Santi en desarrollo asistido por IA y bitácora; Chris en documento y arquitectura; Marco en presentación. Trabajar exclusivamente en `feat/ci-cd-deployment`; no modificar funcionalidades, interfaces, contratos API, base de datos ni autenticación y no interferir con Rodo.
>
> OBJETIVO: conectar CI y publicación Docker de forma verificable. Verificar localmente las afirmaciones sobre workflows, Compose, Dockerfiles, Nginx, `VITE_API_URL=/api`, `/health`, `.env.example` y `docs/operaciones.md`.
>
> TAREAS: (1) inspeccionar workflows y Docker; (2) PR ejecuta CI sin publicación; (3) publicar desde main solo tras aprobar todos los controles del mismo commit; (4) evaluar workflow integrado con `needs` frente a reutilizable, priorizando simplicidad, seguridad y defensa; (5) eliminar disparadores redundantes; (6) conservar imágenes frontend/backend en GHCR; (7) etiquetas con SHA completo y etiquetas de versión útiles; (8) permisos mínimos por job; (9) conservar auditorías y verificaciones de secretos; (10) smoke test real en Actions levantando backend y frontend con datos ficticios y verificando `/health` y HTTP frontend antes de publicar; (11) JWT efímero solo para CI, sin versionar credenciales; (12) verificar proxy Nginx y volumen SQLite; (13) no ocultar fallos con `continue-on-error` ni éxito artificial; (14) no agregar lint/SAST/cobertura todavía y precisar los puntos de integración del trabajo de Rodo; (15) no configurar alojamiento externo; (16) no hacer push ni merge.
>
> VALIDACIONES: YAML y expresiones Actions; comprobaciones locales posibles; Compose; informar si falta Docker; demostrar gates ante fallos y PR; revisar etiquetas y `IMAGE_TAG`.
>
> DOCUMENTACIÓN: crear `docs/FASE_CICD_01.md` con estado inicial, problemas, cambios, diagramas anterior/actual, decisiones, archivos, resultados reales, pendientes, integración de QA y límites. Registrar esta interacción en `docs/PROMPTS_CICD.md`, incluyendo prompt, resultado, decisiones, correcciones y validaciones.
>
> Al terminar, resumir cambios, flujo, comprobaciones y bloqueos. No avanzar a despliegue externo ni modificar archivos ajenos al alcance.

### Resultado

Se consolidó el pipeline en `.github/workflows/ci.yml`, se quitó el workflow de publicación independiente, se agregó un smoke test con Compose antes de GHCR y se actualizaron las referencias operativas. No se realizó push, merge ni configuración de alojamiento externo.

### Decisiones

- Workflow único con `needs` por simplicidad y garantía explícita de que todos los gates del mismo evento/SHA aprueben.
- Los tags semánticos se conservan, pero también deben pasar CI, auditorías y smoke test.
- `sha-<SHA completo>`, etiqueta de rama, versión semántica y `latest` para rama predeterminada.
- Solo `publish-images` recibe `packages: write`; el JWT del smoke test se genera en el runner y su `.env` temporal se elimina.
- No se agregan todavía comandos QA pendientes ni proveedor externo.

### Correcciones aplicadas

- Se detectó que metadata-action no solicitaba SHA largo; se especificó `format=long`.
- Se detectó que el workflow Docker tenía permiso de escritura a nivel global y que tags Git podían publicar sin controles; el permiso se limitó al publicador y los tags ahora pasan por todos los gates.
- La documentación de operaciones y README apuntaban a dos workflows; se actualizaron al flujo consolidado.

### Validaciones

Validaciones realizadas: YAML parseado con PyYAML y `.github/workflows/ci.yml` aceptado por `actionlint` 1.7.7; backend 24/24 y frontend 53/53; build PWA correcto; npm audit backend sin vulnerabilidades y frontend con cinco moderadas (pasa el umbral high); inspección estructural de Compose, volumen, proxy y `IMAGE_TAG`; `git diff --check` correcto. No hay Docker en la estación, así que build/compose config/smoke real quedan pendientes de Actions. No se hizo push ni merge.

## 2026-12-16 — Fase CI/CD 02: preparar Render Free

### Prompt recibido

> Excelente. Continuamos con la etapa 2 del cierre CI/CD.
>
> Conserva todos los cambios realizados en la etapa anterior.
>
> CONTEXTO:
>
> - Ya tengo una cuenta registrada en Render.
> - Necesitamos un despliegue completamente gratuito.
> - Soy colaborador del repositorio, no propietario.
> - No tengo Docker instalado localmente.
> - Rodo está trabajando simultáneamente en calidad y seguridad.
> - La entrega es hoy por la noche.
> - Continuamos en feat/ci-cd-deployment.
>
> OBJETIVO:
>
> Preparar un despliegue funcional del MVP en un único Render Free Web Service, conservando el frontend Vue, backend Express, SQLite, autenticación, PWA y todas las funcionalidades existentes.
>
> RESTRICCIONES:
>
> - No migrar SQLite a otra base de datos.
> - No modificar reglas de negocio.
> - No rediseñar interfaces.
> - No alterar contratos API.
> - No desactivar controles de seguridad.
> - No modificar pruebas o configuraciones que correspondan al trabajo de Rodo.
> - No eliminar los Dockerfiles originales ni Docker Compose.
> - No introducir datos personales reales.
> - No contratar servicios de pago.
> - No hacer push ni merge automáticamente.
>
> TAREAS:
>
> 1. Inspecciona los entrypoints del backend, configuración Express, rutas API, Vite, PWA, Nginx, cookies, JWT, variables de entorno, semilla SQLite y Dockerfiles existentes.
>
> 2. Determina la forma más sencilla y robusta de empaquetar frontend y backend para ejecutarlos dentro de un único servicio Docker en Render.
>
> 3. Prioriza un Dockerfile multietapa específico para Render. Evalúa servir los archivos compilados del frontend mediante Express, conservando las rutas originales de la API y el comportamiento SPA. Si esta alternativa requiere cambios de código que interfieran con QA, considera mantener Nginx y Node dentro de una imagen específica para despliegue.
>
> 4. Crea un archivo docker/render.Dockerfile si resulta apropiado. Conserva intacta la arquitectura de los dos contenedores originales.
>
> 5. Garantiza que el servicio escuche en 0.0.0.0 y respete la variable PORT proporcionada por Render.
>
> 6. Garantiza que:
>    - La ruta raíz sirva el frontend.
>    - Las rutas Vue funcionen al recargar el navegador.
>    - Las solicitudes API con prefijo /api funcionen correctamente.
>    - Los endpoints inexistentes de API no devuelvan el HTML de la SPA.
>    - El inicio de sesión y las cookies funcionen mediante HTTPS.
>    - La PWA, recursos estáticos y service worker sigan funcionando.
>    - GET /health permita comprobar la disponibilidad del backend.
>    - Los datos ficticios se inicialicen correctamente.
>
> 7. Inspecciona las implicaciones del almacenamiento efímero de Render Free. Documenta que los datos de SQLite pueden perderse al reiniciar o redesplegar. No afirmes que existe persistencia garantizada ni cumplimiento de respaldos en este entorno.
>
> 8. Identifica las variables de entorno necesarias para un despliegue seguro. No generes ni publiques secretos reales. Coordina con Rodo cualquier cambio necesario en la gestión del JWT.
>
> 9. Prepara una configuración render.yaml compatible con el plan gratuito, si resulta conveniente. Desactiva el auto-deploy directo por push para que la publicación esté controlada por GitHub Actions.
>
> 10. Añade al workflow consolidado un job de despliegue que:
>     - Dependa de todos los controles y publicación Docker correspondientes.
>     - Solo se ejecute desde main.
>     - No se ejecute desde pull requests.
>     - Utilice un secreto RENDER_DEPLOY_HOOK.
>     - Solicite el despliegue del SHA exacto aprobado mediante el parámetro ref, si el servicio se conecta al repositorio Git.
>     - Evite mostrar el deploy hook en los logs.
>     - Gestione correctamente los errores HTTP.
>     - No confunda la aceptación de una solicitud de despliegue con un despliegue exitoso.
>
> 11. Incorpora un smoke test del entorno público, con reintentos y timeout razonables, considerando los arranques en frío de Render Free. Utiliza la variable RENDER_PUBLIC_URL. Verifica, si es técnicamente viable, que la versión accesible corresponda al commit aprobado y no simplemente a un despliegue anterior.
>
> 12. Incorpora el build y smoke test de la imagen específica de Render al CI antes de cualquier despliegue público.
>
> 13. Durante la preparación inicial, identifica cómo validar el pipeline de una rama o pull request sin necesitar todavía los secretos de producción.
>
> 14. No ocultes fallos mediante continue-on-error, ni declares un despliegue exitoso que no haya sido comprobado.
>
> 15. Actualiza la documentación operativa sin sobrescribir la información anterior.
>
> DOCUMENTACIÓN:
>
> Crear docs/FASE_CICD_02_RENDER.md con:
>
> - Arquitectura de despliegue seleccionada.
> - Justificación técnica.
> - Archivos modificados.
> - Variables de entorno necesarias.
> - Instrucciones exactas para crear el servicio desde el panel de Render.
> - Configuración gratuita requerida.
> - Instrucciones para conectar el repositorio.
> - Configuración de los secretos de GitHub Actions.
> - Permisos necesarios del propietario del repositorio.
> - Configuración del deploy hook.
> - Proceso de despliegue automático.
> - Smoke tests.
> - Limitaciones de SQLite y Render Free.
> - Validaciones realizadas y pendientes.
>
> Actualizar docs/PROMPTS_CICD.md con esta segunda interacción real.
>
> Al finalizar, dame:
>
> - Resumen de cambios.
> - Configuración exacta que debo introducir en el panel de Render.
> - Lista de secretos y variables necesarios, sin revelar sus valores.
> - Comprobaciones realizadas.
> - Bloqueos.
> - Próximos pasos concretos.
>
> Todavía no hagas push ni merge. Primero revisaremos el resultado.

### Resultado y decisiones

- Se seleccionó un Dockerfile Render dedicado que compila Vue y ejecuta Nginx + Node dentro de un Web Service. Compose y los dos Dockerfiles originales se conservan sin cambios.
- El backend sigue sirviendo las rutas `/api`; Nginx evita el fallback SPA en API, mantiene rutas Vue/PWA y enruta `/health`.
- La imagen Render exige un JWT de 32 bytes y corre el proceso backend con UID/GID no privilegiado. `RENDER_GIT_COMMIT` alimenta la respuesta operativa sin caché de `/__version`.
- `render.yaml` selecciona plan Free, rama main, `healthCheckPath` y `autoDeployTrigger: off`; JWT y origen CORS requieren entrada desde el panel.
- CI añade build/smoke de imagen sin credenciales de producción; PR no ejecuta deploy. En main el deploy hook solicita `ref=GITHUB_SHA`, luego el job espera versión exacta, salud de DB y frontend.
- Render Free fue confirmado con documentación oficial: filesystem efímero, no hay persistent disk para Free, y los servicios duermen tras 15 minutos. SQLite solo es aceptable para demo ficticia, sin garantía de retención.
- Se detectó que Express no confía en proxy y el rate limiter usa `req.ip`; detrás de Nginx podría agrupar intentos bajo loopback y bloquear autenticaciones en común. El proxy de confianza no se modificó: requiere validación de Rodo sobre la cadena Render → Nginx → Express.
- No se tocó el código de auth/JWT. Se añadió guard de configuración a la imagen y quedan pendientes revisión de Rodo y su coordinación de seguridad. Recomiendo no agregar el deploy hook antes de esa revisión.

### Validaciones/correcciones

Validaciones realizadas: YAML de Render, Actions y Compose parseado; `actionlint` 1.7.7 pasó; `node --check` y `bash -n` pasaron; `git diff --check` pasó; se verificaron las dependencias y condiciones del workflow. Un backend local con SQLite en memoria y JWT aleatorio aprobó `/health`, login ficticio con cookie segura y API 404 JSON. Se corrigió `autoDeployTrigger: off` a `'off'` al detectar la ambigüedad YAML 1.1 de PyYAML. No hay Docker local, así que build, Nginx de contenedor y smoke público todavía no se ejecutaron; están programados en GitHub Actions. No se creó servicio remoto, no se hizo push/merge.

## 2026-12-16 — Iteración de corrección del primer smoke test Render

### Prompt recibido

> Ejecutamos nuestro primer Pull Request real de CI/CD en GitHub Actions.
>
> PR: https://github.com/matquittus10/savioProyecto/pull/1
>
> Ejecución: https://github.com/matquittus10/savioProyecto/actions/runs/49932326073
>
> Commit: 21f0651
>
> RESULTADOS: Backend CI, Frontend CI, Security Gate, Smoke test Docker Compose y construcción de imagen única para Render aprobaron; falló el smoke test de la imagen Render con `ERROR: La imagen de Render no respondió en /health`.
>
> Los logs indicaron que Nginx validó la sintaxis, pero después `open()` de `/var/log/nginx/error.log` falló (`ENXIO: No such device or address`).
>
> Inspecciona Dockerfile, entrypoint y plantilla Nginx; encuentra la causa en enlaces a stdout/stderr, descriptores y ejecución de `nginx -t`. Corrige logging y ejecución compatible con Docker/Render; conserva `nginx -t`, el smoke test y los logs de `docker logs`. No cambies backend, frontend, auth, pruebas ni archivos de QA. Ejecuta validaciones estáticas disponibles (Docker no está instalado), documenta el defecto, causa, corrección y evidencia GitHub en `docs/FASE_CICD_02_RENDER.md`, registra esta iteración aquí, y no hagas commit, push ni merge. Al final explica causa, archivos y validaciones.

### Diagnóstico y corrección

- Se reprodujo que `spawnSync` con el stdio predeterminado `pipe` hace que abrir `/dev/stderr` falle con `ENXIO` en el proceso hijo; con `stdio: 'inherit'` la apertura funciona.
- Nginx sigue `/var/log/nginx/error.log` → `/dev/stderr` durante `nginx -t`; `spawnSync` creaba el pipe incompatible. El proceso Nginx normal ya heredaba los descriptores.
- Se cambió solo la invocación de `nginx -t` a `stdio: 'inherit'`, se conserva la validación de estado y se propagan fallos de creación del proceso. Los logs siguen dirigidos a stdout/stderr del contenedor.

### Evidencia y validaciones

- Evidencia del defecto: [PR #1](https://github.com/matquittus10/savioProyecto/pull/1), [Actions run 49932326073](https://github.com/matquittus10/savioProyecto/actions/runs/49932326073), commit probado `21f0651`.
- Reproducción del comportamiento de descriptores mediante Node: con `stdio: 'pipe'`, `open('/dev/stderr')` dio `ENXIO`; con `stdio: 'inherit'`, terminó correctamente.
- Queda pendiente una nueva ejecución del smoke de imagen en Actions: Docker no está disponible localmente, así que no se afirma que el contenedor corregido ya haya pasado.
- No se modificaron Dockerfile, plantilla Nginx, backend, frontend, autenticación, pruebas ni configuración de Rodo. No se hizo commit, push ni merge.

## 2026-12-16 — Fase CI/CD 03: integrar controles de calidad

### Prompt recibido

> Continuamos el cierre CI/CD exclusivamente en `feat/ci-cd-deployment`, conservando la configuración funcional de la fase Render. El PR #1 tiene el run exitoso #12 (`49933941901`, commit `c3d34f6`): cinco jobs de CI aprobaron y publicación GHCR/despliegue fueron omitidos correctamente por ser un PR. Rodo trabaja en `feat/quality-security` y reportó `lint`, `test:coverage`, configuraciones ESLint, dependencias V8 y `.semgrep.yml`, pero todavía deben integrarse y verificarse.
>
> Incorpora `npm run lint` y `npm run test:coverage` en backend y frontend sin ejecutar dos veces la misma suite; guarda los reportes de cobertura como artefactos separados. Integra Semgrep obligatorio con versión reproducible y el comando acordado (`.semgrep.yml`, `p/javascript`, `p/owasp-top-ten`, severidad ERROR, exclusiones acordadas). Conserva npm audit, detección de secretos, build PWA, smoke Compose y smoke Render. La publicación GHCR y Render deben depender de todos los gates, no publicar desde PR, conservar SHA completo y etiquetas de versión, permisos mínimos, JWT efímeros y verificación SHA del despliegue. Revisa advertencias Node 20. No agregues comandos que Rodo aún prepara como si ya estuvieran disponibles: deja los gates obligatorios para integrarlos luego. No alteres paquetes, locks, ESLint, Semgrep, pruebas, autenticación, trust proxy, Docker ni MVP; no integres la rama QA, no hagas commit/push/merge ni avances al despliegue externo.
>
> Crea `docs/FASE_CICD_03_QUALITY_GATES.md` con estado, run #12, coordinación QA, decisiones, diagramas, dependencias, artefactos, bloqueo de publicación, archivos, validaciones y limitaciones. Registra esta interacción real aquí. Ejecuta validaciones locales posibles, informa que Docker no está instalado y entrega pasos posteriores a integrar QA.

### Resultado

- `.github/workflows/ci.yml` ahora requiere lint y pruebas con cobertura en ambos proyectos, reportes de cobertura diferenciados, y un gate obligatorio de Semgrep fijado en `1.189.0`.
- Semgrep se agrega como prerequisito de smoke Render, publicación GHCR y deploy. GHCR conserva ambos servicios y etiquetas; el deploy sigue limitado a push de `main` y SHA exacto. Los PR siguen sin publicar ni desplegar.
- Se reemplazó `checkout@v4`/`setup-node@v4` por `checkout@v5`/`setup-node@v6`, runtime Node 24, para atender los avisos reportados en run #12. El upload de artefactos usa `upload-artifact@v6`.
- Run #12 fue consultado en GitHub: estado Success, 42 segundos, cinco jobs, commit `c3d34f6`; contiene avisos Node 20 para checkout/setup-node v4. Es evidencia de la etapa anterior, no del nuevo workflow.
- La rama local aún carece de scripts `lint` y `test:coverage`, configs ESLint y `.semgrep.yml`; no se ejecutó ni afirma que hayan pasado. Se dejó el pipeline sin omisiones silenciosas: cuando se ejecute antes de integrar QA, comandos/config requeridos fallarán.

### Decisiones y correcciones

- Se mantiene workflow único y dependencias `needs`: gates y publicación comparten el mismo `github.sha`, con menos complejidad de orquestación que workflows reutilizables.
- `test:coverage` sustituye `npm test` para que la suite se ejecute una vez y produzca cobertura. QA debe confirmar que el script cubre todas las pruebas.
- Los artefactos se configuran desde `backend/coverage/` y `frontend/coverage/`, nombres `cobertura-backend` y `cobertura-frontend`, retención 14 días y error si no se encuentran archivos. La ruta queda por confirmar con la configuración real de Vitest de QA.
- Se añadió `sast-gate` con cliente Semgrep exacto `1.189.0` en venv temporal y el comando acordado. No se creó `.semgrep.yml` paralelo.
- `publish-images` requiere backend, frontend, Security Gate, SAST, smoke Compose y smoke Render. `deploy-render` requiere esos gates y publicación. Solo GHCR posee `packages: write`; el resto conserva lectura.
- No se redujo el umbral `npm audit --audit-level=high`, ni se ocultaron las vulnerabilidades moderadas reportadas por QA. No se agregaron umbrales de cobertura.
- No se hicieron cambios a paquetes, locks, Docker, Render, aplicación, auth, pruebas o archivos de QA. Sin commit, push, merge ni llamada a servicios externos.

### Validaciones reales y pendientes

- `actionlint` 1.7.7: aprobado para `.github/workflows/ci.yml` (sintaxis y expresiones).
- PyYAML 6.0.1: parseo aprobado de workflow y `docker-compose.yml`.
- Script estructural: confirmó el grafo de prerequisitos, exclusión de PR en publicación, condición de push a `main` para deploy y comandos/artefactos de frontend/backend.
- `bash -n`: aprobado para cada bloque `run` del workflow. `git diff --check`: aprobado.
- No hay Docker local: `docker compose config`, build y smoke de contenedores no ejecutados localmente.
- Pendiente tras integrar el PR QA: confirmar scripts, cobertura de la suite completa y rutas reales; ejecutar Semgrep/config; correr el workflow y descargar ambos artefactos; verificar los smoke tests en Actions.
- Antes de habilitar despliegue público se mantiene la revisión de QA sobre `trust proxy`/rate limit documentada en Fase 02.

## 2026-12-16 — Fase CI/CD 04 · Integración final de QA e infraestructura

### Solicitud recibida, en síntesis

Josué pidió cerrar la integración del [PR #1](https://github.com/matquittus10/savioProyecto/pull/1) en el directorio y rama existentes tras la fusión de QA. La solicitud exigía conservar los controles, limitar la confianza en proxies, comprobar la compatibilidad con Render, ejecutar todas las verificaciones locales disponibles y separar evidencias y pendientes. Excluyó modificar el MVP, crear otro worktree, cambiar de rama, hacer commit, push o merge y configurar servicios externos.

### Trabajo realizado

- Se confirmó el árbol limpio en `24d5d0f` con seis commits de ventaja. El [run de infraestructura](https://github.com/matquittus10/savioProyecto/actions/runs/49933941901) corresponde a `c3d34f6`. El [run de QA](https://github.com/matquittus10/savioProyecto/actions/runs/49951659550) corresponde a `6a79423`, integrado en `main` mediante `dbbc022`.
- Se fijó la IP de Nginx en Compose, se restringió el puerto publicado del backend y se limitó la escucha de Express a loopback en Render. Los proxies sustituyen la identidad recibida por la del par TCP. El riesgo de contadores compartidos sigue abierto.
- Se mantuvieron los ocho jobs y se añadieron pruebas de aislamiento y límite de autenticación. Se actualizaron las acciones de Docker a versiones con Node 24 interno y se restringió el hook al paso de solicitud. Se excluyeron los entornos y datos locales del contexto Docker.
- Se corrigió una espera intermitente del test CSV en la vista docente tras observar 52/53 en la primera ejecución. El ajuste conserva las aserciones y la interfaz.

### Validaciones y cierre pendiente

Pasaron las instalaciones, 31/31 pruebas backend y 53/53 frontend con y sin cobertura, build, ESLint con una advertencia frontend, auditorías al nivel `high` y verificación de secretos. Se mantienen cuatro vulnerabilidades moderadas de desarrollo en frontend. Las sentencias cubiertas fueron 73,82 % y 73,52 %. Semgrep 1.189.0 ejecutó 30 reglas sobre 59 archivos, sin hallazgos `ERROR`. Pasaron la validación estática del flujo, la configuración de Compose sin daemon, las pruebas locales de Nginx y Express y la simulación del hook y del SHA.

La [ficha de la fase 04](FASE_CICD_04_INTEGRACION_FINAL.md) recoge las condiciones de prueba. Quedan por acreditar los seis controles juntos, las dos ejecuciones en contenedores, los artefactos en Actions, la publicación GHCR, el despliegue y el comportamiento de los contadores públicos. Sin commit, push, merge ni configuración externa.
