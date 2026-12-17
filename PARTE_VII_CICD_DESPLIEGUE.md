# PARTE VII. INTEGRACIÓN CONTINUA, CONTENERIZACIÓN Y PREPARACIÓN DEL DESPLIEGUE

## 1. Introducción y objetivos del CI/CD

El proyecto **savioProyecto** es una plataforma web progresiva destinada al seguimiento académico y a la comunicación entre la institución educativa y las familias. La solución se compone de un frontend Vue 3 compilado mediante Vite y un backend Node.js con Express y SQLite. Debido a que el producto incluye información académica y mecanismos de autenticación, la entrega requiere que los cambios sean verificados antes de generar artefactos distribuibles y que las credenciales no formen parte del repositorio.

La estrategia de integración continua y entrega continua (CI/CD) se diseñó para automatizar la instalación reproducible de dependencias, la ejecución de pruebas, la revisión de dependencias, la inspección de secretos y la construcción de contenedores. El objetivo de entrega es publicar imágenes frontend y backend en GitHub Container Registry (GHCR) únicamente cuando todos los controles asociados al mismo commit hayan concluido correctamente. Como etapa posterior, el pipeline está preparado para solicitar un despliegue controlado en Render y verificar la versión que queda expuesta públicamente.

El alcance académico de esta parte comprende la infraestructura definida en el repositorio y las evidencias efectivamente obtenidas. Por ello se distinguen los controles ya ejecutados de los que solo están configurados en el workflow y de las tareas de publicación o despliegue aún pendientes.

## 2. Diagnóstico de la infraestructura inicial

En el diagnóstico inicial se identificaron dos workflows independientes: `.github/workflows/ci.yml`, que ejecutaba pruebas, compilación y revisiones de seguridad, y `.github/workflows/docker.yml`, que construía y publicaba imágenes a partir de eventos `push` a `main` o tags de versión. Al no existir una dependencia entre ambos workflows, la publicación podía iniciarse sin esperar el resultado de CI. Los tags también podían iniciar la publicación fuera de los controles de integración.

El repositorio ya contaba con Dockerfiles separados para frontend y backend, una configuración Nginx para el proxy inverso y un `docker-compose.yml` con dos servicios. Compose declaraba un volumen nombrado para SQLite y una comprobación de salud del backend. El frontend utilizaba `/api` como URL base, por lo que Nginx debía reenviar las solicitudes API al backend y servir el bundle de Vue para las rutas de interfaz.

Además, existían `GET /health`, `.env.example` y documentación operativa. No se encontró evidencia de un despliegue remoto activo al iniciar estas fases. La arquitectura inicial ofrecía piezas funcionales, pero no garantizaba que la imagen publicada correspondiera a un commit que hubiera superado las pruebas.

## 3. Selección y justificación de herramientas

Se priorizaron herramientas compatibles con el stack existente y disponibles en el repositorio, evitando introducir un servicio adicional de integración o cambiar el código funcional.

| Herramienta | Uso en savioProyecto | Justificación |
|---|---|---|
| GitHub Actions | Orquestación de CI, smoke tests, publicación y job preparado para deploy | Mantiene el pipeline junto al código y expone los resultados por commit y pull request. |
| Node.js 22 y `npm ci` | Instalación reproducible y ejecución de scripts | El proyecto ya usa Node y conserva lockfiles npm. |
| Vitest y Supertest | Pruebas del backend y frontend | Ya forman parte de la estrategia de pruebas del MVP. |
| ESLint | Control estático del código | Control obligatorio en ambos proyectos, ejecutado localmente en la fase 04. |
| Semgrep 1.189.0 | Análisis estático de seguridad (SAST) | Versión explícita instalada en un entorno virtual temporal para hacer reproducible el cliente. |
| Docker y Docker Compose | Empaquetado y smoke de la arquitectura de dos servicios | Reproducen el proxy, el backend, el frontend y el montaje de datos en el runner. |
| Nginx | Servir el frontend y enrutar tráfico HTTP | Conserva el frontend estático, el fallback SPA y el proxy de `/api` y `/health`. |
| GHCR | Registro de imágenes Docker | Permite vincular imágenes de backend y frontend con el repositorio y sus commits. |
| Render Free (preparación) | Destino propuesto para la demostración | Se preparó una imagen de servicio único, sin afirmar que el servicio remoto ya haya sido creado o desplegado. |

La fase 03 preparó los controles antes de recibir los archivos de QA. La [fase 04](docs/FASE_CICD_04_INTEGRACION_FINAL.md) documenta su integración en `24d5d0f`, las verificaciones locales y los pasos pendientes en GitHub y Render.

## 4. Arquitectura del pipeline

### 4.1 Pipeline original

En la arquitectura inicial, los dos workflows recibían eventos relacionados con el mismo repositorio, pero no compartían dependencias. En consecuencia, la publicación Docker no esperaba los resultados del workflow de CI.

```mermaid
flowchart LR
  PR[Pull request a main] --> CI[Workflow CI: pruebas, build, auditoría y secretos]
  Main[Push a main] --> CI
  Main --> DOCKER[Workflow Docker: build y publicación GHCR]
  Tag[Tag v*.*.*] --> DOCKER
```

### 4.2 Pipeline configurado actualmente

La arquitectura vigente está consolidada en `.github/workflows/ci.yml`. Los jobs de backend, frontend, seguridad, SAST y smoke de Compose son gates; el smoke de la imagen Render depende de CI/SAST. El job de GHCR requiere todos los gates y los dos smoke tests. El job de Render, además de los gates, requiere la publicación y se limita a `push` en `main`.

```mermaid
flowchart TD
  E[PR a main / push a main / tag v*.*.*] --> B[Backend: lint + pruebas con cobertura]
  E --> F[Frontend: lint + pruebas con cobertura + build PWA]
  E --> S[Security Gate: npm audit + detección de secretos]
  E --> G[SAST: Semgrep]
  E --> C[Docker Compose: backend + Nginx + frontend + volumen]
  B --> R[Imagen Render: build y smoke test]
  F --> R
  S --> R
  G --> R
  B --> P{Todos los prerequisitos aprobados}
  F --> P
  S --> P
  G --> P
  C --> P
  R --> P
  P -->|PR: publicación excluida| N[Sin publicación ni deploy]
  P -->|main o tag de versión| H[Publicar backend + frontend en GHCR]
  H -->|solo push a main| D[Deploy hook con SHA aprobado]
  D --> V[Smoke público: versión + salud + frontend]
```

El diagrama representa la configuración del workflow. No implica que todos los nuevos gates hayan sido ejecutados ni que se haya publicado o desplegado una imagen.

## 5. Integración continua

El workflow se activa ante pull requests dirigidos a `main`, pushes a `main` y tags con el patrón `v*.*.*`. En los jobs de backend y frontend se configura Node.js 22, se instala mediante `npm ci` y se ejecutan los comandos de calidad previstos. El frontend también genera el bundle PWA de producción.

El workflow requiere `npm run lint` y `npm run test:coverage` para ambos proyectos. En la fase 03 faltaban estos scripts. Tras integrar QA se confirmó que `vitest run --coverage` ejecuta las mismas 31 pruebas de backend y 53 de frontend que `npm test`. CI ejecuta la suite una sola vez por proyecto y genera los reportes.

## 6. Controles automatizados de calidad y seguridad

El `Security Gate` mantiene las auditorías `npm audit --audit-level=high` para backend y frontend, así como la búsqueda de archivos de entorno versionados y de patrones de secretos en el código fuente. El umbral de auditoría no se redujo para ocultar vulnerabilidades de severidad menor.

El job `sast-gate` instala Semgrep versión `1.189.0` y ejecuta las reglas acordadas (`.semgrep.yml`, `p/javascript` y `p/owasp-top-ten`) con severidad `ERROR`. El resultado es bloqueante: un hallazgo configurado como error, una configuración faltante o un fallo de instalación impide que la cadena de dependencias llegue a la publicación. Tras integrar `.semgrep.yml`, la ejecución local del comando del workflow analizó 59 archivos con 30 reglas y obtuvo cero hallazgos de severidad ERROR. Falta la ejecución integrada en Actions.

| Control | Configuración del workflow | Evidencia disponible al redactar | Estado |
|---|---|---|---|
| Pruebas backend/frontend | `npm run test:coverage` en ambos jobs | Históricamente se ejecutaron localmente 24/24 pruebas backend y 53/53 frontend en Fase 01; el run #12 también aprobó CI antes de incorporar cobertura | Cobertura pendiente de ejecutar en CI |
| Build PWA | `npm run build` en frontend | Build local aprobado en Fase 01; Frontend CI aprobado en run #12 | Verificado en las ejecuciones citadas, no en la futura ejecución final de `main` |
| `npm audit` | Umbral `high` en ambos proyectos | Security Gate aprobado en run #12 y auditorías locales de fase 04 | Cuatro moderadas de desarrollo en frontend, ninguna alta o crítica |
| Detección de secretos | Archivos `.env` y patrones conocidos en fuentes | Security Gate aprobado en run #12 | Verificado también en local en fase 04 |
| ESLint | `npm run lint` backend y frontend | En fase 03 faltaban los scripts. En fase 04 hubo 0 errores y una advertencia frontend | Aprobado localmente |
| SAST | Semgrep `1.189.0`, reglas acordadas | Configuración incorporada en fase 04, cero hallazgos ERROR locales | Pendiente en Actions |
| Smoke Compose | Levanta dos servicios y comprueba salud, frontend, proxy y volumen | Aprobado en run #12 | Verificado para el commit corregido citado |
| Smoke imagen Render | Verifica salud, SHA, SPA, recursos PWA, error API y cookie | Aprobado en run #12 posterior a la corrección Nginx | Verificado para el commit corregido citado |

## 7. Gestión de artefactos de cobertura

El workflow está preparado para cargar los directorios `backend/coverage/` y `frontend/coverage/` como artefactos independientes denominados `cobertura-backend` y `cobertura-frontend`. Se configuró una retención de 14 días y `if-no-files-found: error`; el pipeline no debe presentar un job como exitoso cuando el reporte esperado no se genera.

En fase 04 se comprobó la generación local de HTML, JSON y Clover XML en ambas rutas. No se han descargado artefactos reales de GitHub Actions ni se han verificado porcentajes de cobertura en CI. **Marcador para completar:** `[PENDIENTE: enlazar artefactos cobertura-backend y cobertura-frontend de la ejecución final; registrar formato y cobertura reportada]`.

## 8. Contenerización mediante Docker

### 8.1 Arquitectura Docker Compose

`docker-compose.yml` define un servicio `backend` y otro `frontend`. El backend se construye con `docker/backend.Dockerfile`, utiliza Node.js 22 y almacena SQLite en `/app/data/savio.db`. El volumen nombrado `savio_sqlite_data` se monta en esa ruta y el health check consulta `http://127.0.0.1:3000/health`. El servicio frontend se construye con `docker/frontend.Dockerfile`, compila Vue usando `VITE_API_URL=/api` y ejecuta Nginx en el puerto 80 del contenedor, publicado como puerto 8080 del host.

La configuración `docker/nginx.conf` reenvía `/api/` a `backend:3000/api/`, proxya `/health` y, para las demás rutas, utiliza `try_files` con fallback a `index.html`. El Compose define `IMAGE_TAG` para seleccionar las imágenes; su valor predeterminado es `latest`. El tag semántico o SHA se puede seleccionar mediante la variable de entorno `IMAGE_TAG` al operar con imágenes del registro.

La fase 04 reserva `172.28.0.10` para Nginx en la red dedicada `172.28.0.0/24`. Express acepta esa única dirección en `TRUSTED_PROXY_IP`. El puerto del host se restringe a `127.0.0.1:${PORT:-3000}` y el destino interno permanece en 3000. No se encontraron solapamientos con las rutas IPv4 locales. La revisión de otras redes depende del host Docker.

### 8.2 Imagen única para Render

`docker/render.Dockerfile` es independiente de la arquitectura Compose. Construye el frontend y crea una sola imagen de servicio con Node/Express y Nginx. `docker/render-entrypoint.js` valida el secreto JWT y el puerto, genera la configuración desde `docker/render-nginx.conf.template`, ejecuta `nginx -t` y supervisa ambos procesos. Express escucha exclusivamente en `127.0.0.1:3000` y confía en Nginx en `127.0.0.1`. Nginx utiliza el puerto público `PORT` que Render suministra. La base en esta modalidad se escribe en `/tmp/savio.db`.

Esta modalidad está concebida para una demostración y no reemplaza el Compose local. En Compose existe volumen nombrado para SQLite; Render Free no conserva ese filesystem entre suspensiones, reinicios o redespliegues.

## 9. Publicación de imágenes en GHCR

El job `publish-images` usa una matriz para construir imágenes separadas de backend y frontend y publicarlas en `ghcr.io/matquittus10/savioproyecto-backend` y `ghcr.io/matquittus10/savioproyecto-frontend`. El permiso `packages: write` está limitado a ese job. Las etiquetas incluyen SHA completo, referencias de rama, versiones semánticas y `latest` para la rama predeterminada. El evento de pull request se excluye explícitamente de la publicación.

La publicación solo ocurre cuando concluyen correctamente backend CI, frontend CI, Security Gate, SAST, smoke Compose y smoke de la imagen Render. Sin embargo, no hay evidencia de una publicación real en GHCR: el run #12 fue de pull request y omitió correctamente ese job. **Marcador para completar:** `[PENDIENTE: enlazar ejecución de main y las dos imágenes/tag publicados en GHCR]`.

## 10. Preparación del despliegue gratuito en Render

El archivo `render.yaml` declara el servicio Docker `savioproyecto-render`, rama `main`, plan `free`, Dockerfile `docker/render.Dockerfile`, contexto raíz y health check `/health`. `autoDeployTrigger: 'off'` evita que un push por sí solo solicite despliegue desde Render; la automatización se reserva al job de GitHub Actions.

El job de deploy está condicionado a un `push` en `main`, depende de todos los controles y de la publicación en GHCR, y solicita mediante `RENDER_DEPLOY_HOOK` el mismo SHA con `ref=$GITHUB_SHA`. La aceptación de la solicitud no se toma como prueba de despliegue: posteriormente, el job comprueba que `/__version` informe el SHA esperado y valida `/health` y la aplicación. Estas acciones están configuradas, pero el servicio de Render no se había creado ni desplegado a la fecha de la revisión. No se debe comunicar una URL pública hasta que exista una ejecución final verificable.

## 11. Gestión de secretos y variables de entorno

Los secretos se manejan por contexto y no se versionan:

| Contexto | Variable | Tratamiento |
|---|---|---|
| Smoke Compose | `JWT_SECRET` | Se genera aleatoriamente en el runner, se escribe en un `.env` temporal para datos ficticios y se elimina al terminar. |
| Smoke de imagen Render | `JWT_SECRET` | Se genera como valor efímero en un archivo temporal del runner, independiente de los secretos de producción. |
| Render | `JWT_SECRET` | Se configura como secreto de runtime de al menos 32 bytes; no es argumento de build ni valor del repositorio. |
| Render | `CORS_ORIGIN` | Origen HTTPS asignado al servicio. |
| GitHub Actions | `RENDER_DEPLOY_HOOK` | Secreto de repositorio requerido únicamente por el job de deploy de `main`. |
| GitHub Actions | `RENDER_PUBLIC_URL` | Variable HTTPS pública empleada por el smoke final. |
| Build frontend | `VITE_API_URL` | `/api`; valor público de build, no credencial. |

`.env.example` sirve de referencia para la operación local. El gate comprueba que no se versionen archivos `.env` salvo `.env.example`. Los logs y la documentación no incluyen valores de secretos.

## 12. Estrategia de versionado mediante SHA

La acción de metadatos de Docker genera una etiqueta `sha-` con formato largo para identificar el commit que produjo la imagen. Esta etiqueta es inmutable en cuanto a su referencia de contenido mientras la imagen no se reescriba; las etiquetas semánticas, de rama y `latest` proporcionan alias operativos.

En el smoke de Render, `GITHUB_SHA` se incorpora como `RENDER_GIT_COMMIT` y se comprueba en `/__version`. El deploy hook recibe `ref=$GITHUB_SHA`; el smoke público debe comparar `/__version` con ese mismo valor. Así se vincula CI, imagen y despliegue solicitado a un commit concreto, aunque la prueba pública aún no se haya ejecutado.

## 13. Smoke tests y verificaciones de salud

El smoke de Compose usa credenciales efímeras y datos ficticios. Comprueba el JSON de `/health` del backend (`status=ok`, `database=connected`), el mismo endpoint a través de Nginx, la respuesta del frontend y el tipo del montaje `/app/data` para asegurar que SQLite está en un volumen Docker nombrado.

El smoke de la imagen Render valida el endpoint de salud y conexión a SQLite, el SHA en `/__version`, la página SPA y el fallback de rutas Vue, service worker y manifiesto PWA, la respuesta JSON esperada para una ruta API inexistente y los atributos `HttpOnly`, `Secure` y `SameSite=Lax` en la cookie de la cuenta ficticia.

El run #12 confirmó ambos smoke tests en el runner GitHub tras la corrección de Nginx. El smoke público es otra fase y no debe confundirse con esas pruebas internas: depende de la creación y configuración del servicio externo y aún no cuenta con resultado. **Marcadores para completar:** `[PENDIENTE: URL pública]`, `[PENDIENTE: resultado del smoke test público]`, `[PENDIENTE: SHA desplegado]`.

La fase 04 incorpora `docker/smoke-proxy.js` a ambos jobs. Tras el login desde el host, un segundo origen debe contar con sus 25 intentos y recibir 429 en el siguiente aunque cambien las cabeceras. En Render se exige además que el puerto interno responda solo en loopback. La prueba local con procesos independientes pasó para ambos proxies. Falta ejecutarla en los contenedores.

## 14. Gestión de fallos y corrección asistida por IA

En el primer Pull Request real, el workflow produjo un fallo específico en el smoke de la imagen Render. Nginx imprimió que su configuración era sintácticamente válida, pero `nginx -t` terminó cuando el proceso no pudo abrir `/var/log/nginx/error.log`, con error `ENXIO`.

El análisis asistido por Codex relacionó el fallo con la forma en que Node ejecutaba `nginx -t`: `spawnSync` utilizaba su configuración predeterminada de `stdio` como pipes. En la imagen, el log de error de Nginx apuntaba a `/dev/stderr`; al intentar abrir ese descriptor como archivo desde el proceso con pipe, el kernel devolvía `ENXIO`. La configuración de Nginx no era el defecto sintáctico.

La corrección consistió en ejecutar `nginx -t` con `stdio: 'inherit'`. Se conservó la validación y la propagación de errores del comando, mientras que stdout y stderr quedaron conectados a los descriptores del contenedor, accesibles desde `docker logs`. No se eliminó ni debilitó el smoke test. El razonamiento se reprodujo localmente con Node: la apertura falló con `stdio: 'pipe'` y funcionó con `stdio: 'inherit'`. Esta prueba aislada no sustituía la validación de la imagen, que se confirmó después en Actions.

El proceso ilustra el uso de asistencia de IA como apoyo al diagnóstico técnico: se partió de logs reproducibles, se formuló la causa en términos de descriptores y se mantuvo una comprobación automatizada que volvió a ejecutarse en CI. La evidencia del incidente se conserva en el [PR #1](https://github.com/matquittus10/savioProyecto/pull/1), la [ejecución fallida](https://github.com/matquittus10/savioProyecto/actions/runs/49932326073) y la [ejecución posterior exitosa](https://github.com/matquittus10/savioProyecto/actions/runs/49933941901).

## 15. Resultados y evidencias

| Evidencia | Commit | Resultado comprobado | Alcance y límite |
|---|---|---|---|
| [PR #1](https://github.com/matquittus10/savioProyecto/pull/1), [run fallido](https://github.com/matquittus10/savioProyecto/actions/runs/49932326073) | `21f0651` | Backend CI, frontend CI, Security Gate, smoke Compose y build de imagen completaron según el registro de la etapa; falló el smoke de Render en `/health` por `ENXIO` en log de Nginx | No es un resultado de publicación ni despliegue. |
| Corrección del entrypoint | — | `nginx -t` conservado y ejecutado con `stdio: 'inherit'`; reproducción local de pipes frente a descriptores heredados | Comprobación del proceso local, no build de Docker local. |
| [Run posterior](https://github.com/matquittus10/savioProyecto/actions/runs/49933941901) | `c3d34f6` | Estado `Success`, duración de 42 s; backend, frontend, Security Gate, smoke Compose e imagen Render aprobados; PR no publicó ni desplegó | Verifica el pipeline anterior a la integración de lint, cobertura y Semgrep de la Fase 03. |
| Fase 03: validaciones locales | Configuración de rama | `actionlint` 1.7.7, parseo YAML, validación estructural de dependencias/condiciones, `bash -n` y `git diff --check` aprobados | Validación estática; no ejecuta controles de calidad faltantes ni contenedores. |
| [PR #2 y controles previos](https://github.com/matquittus10/savioProyecto/actions/runs/49951659550) | `6a79423` | Tres jobs aprobados antes de la fusión en `dbbc022` | Flujo anterior de QA. |
| [Fase 04](docs/FASE_CICD_04_INTEGRACION_FINAL.md) | Base local `24d5d0f` y cambios de trabajo | 84/84 pruebas, ESLint sin errores, build, auditorías al nivel high y Semgrep aprobados. Cobertura de sentencias de 73,82 % en backend y 73,52 % en frontend | Validación local, pendiente el run integrado. |

### Controles implementados y verificados

- En la ejecución de Actions #12: backend CI, frontend CI, Security Gate, smoke de Compose y build/smoke de imagen Render, todos en estado aprobado.
- En local: pruebas de backend 24/24, pruebas frontend 53/53, build PWA y auditorías npm bajo el umbral `high`, documentados en Fase 01. Estos son resultados históricos de esa etapa, no sustituyen el CI final.
- La corrección del `stdio` se verificó en una ejecución posterior de Actions mediante el estado exitoso de #12.

### Controles pendientes de acreditar en GitHub Actions

- ESLint backend y frontend mediante `npm run lint`.
- Pruebas con generación de cobertura mediante `npm run test:coverage` y descarga de los artefactos.
- SAST con Semgrep y la configuración `.semgrep.yml` de QA.
- Ejecución final de todos los controles sobre el commit que llegue a `main`.

En fase 03 faltaban los scripts y la configuración de QA. La fase 04 subsana esa dependencia. La primera ejecución frontend reveló una espera intermitente de la lectura de CSV. Tras esperar el resultado visible se conservaron las tres aserciones y pasaron las suites normal y con cobertura. Quedan una advertencia de lint y cuatro vulnerabilidades moderadas de desarrollo en frontend.

### Despliegue pendiente

No existe evidencia de publicación definitiva en GHCR, servicio Render creado, despliegue público, smoke test público ni SHA desplegado. El run #12 fue provocado por un pull request y mostró que GHCR y Render se omitieron correctamente.

**Campos para completar cuando ocurra la integración final:**

- `[PENDIENTE: resultado final de Semgrep — run y resumen]`
- `[PENDIENTE: enlaces a artefactos de cobertura de GitHub Actions]`
- `[PENDIENTE: ejecución final desde main — enlace, commit y estado]`
- `[PENDIENTE: publicación definitiva en GHCR — imágenes y etiquetas]`
- `[PENDIENTE: URL pública del MVP]`
- `[PENDIENTE: resultado del smoke test público]`
- `[PENDIENTE: SHA desplegado]`
- `[PENDIENTE: duración de la ejecución final]`

## 16. Limitaciones

1. **Evidencia integrada pendiente.** Los seis controles del PR deben aprobar sobre la misma revisión. Los dos runs históricos corresponden a revisiones diferentes.
2. **Docker local ausente.** Se validó la configuración con Compose 2.40.3 temporal. Las construcciones y pruebas de contenedores requieren un daemon. La ejecución de `c3d34f6` precede a los nuevos controles.
3. **GHCR y Render sin evidencia final:** no se afirma una publicación ni un despliegue. El run satisfactorio disponible fue un PR, para el cual esos jobs fueron omitidos.
4. **Persistencia en Render Free:** el servicio de demostración usa SQLite en `/tmp/savio.db`. Render documenta que el filesystem de Free es efímero, que esos servicios no admiten discos persistentes y que se pierden archivos al reiniciar, suspender o redesplegar. La instancia entra en suspensión tras 15 minutos sin tráfico entrante y tarda aproximadamente un minuto en reactivarse. En consecuencia, este destino sirve para una demostración con datos ficticios, no para garantizar retención de registros escolares. [Documentación de Render Free](https://render.com/docs/free), [preguntas frecuentes de Render](https://render.com/docs/faq).
5. **Proxy y límite de autenticación.** Ambos Nginx sobrescriben `X-Real-IP` con el par inmediato y eliminan la cadena reenviada. La [guía de Render](https://render.com/articles/host-pocketbase-on-render) distingue el ingreso público del privado. Pueden compartirse contadores hasta comprobar el comportamiento con dos orígenes controlados en el servicio público.
6. **Dependencias externas:** el deploy depende de crear el servicio, cargar `JWT_SECRET` y `CORS_ORIGIN` en Render, y configurar el secreto `RENDER_DEPLOY_HOOK` y la variable `RENDER_PUBLIC_URL` en GitHub. No se incluyen valores de credenciales en este documento.

## 17. Conclusiones

La consolidación del pipeline corrigió el riesgo principal detectado al inicio: la publicación Docker dejó de ser un proceso independiente de CI y quedó condicionada a los gates y smoke tests del mismo evento y commit. La arquitectura conserva los dos servicios Docker para Compose y añade una imagen dedicada a la demostración Render. Las verificaciones de salud cubren el backend, el proxy, la aplicación servida y el volumen local de SQLite; la imagen Render añade validación de rutas, recursos PWA, respuesta de API, cookie y SHA.

La ejecución `c3d34f6` demuestra que la cadena previa a QA pudo completar en 42 segundos después de corregir el manejo de logs de Nginx. No demuestra todavía los controles añadidos de lint, cobertura o Semgrep, ni publicación GHCR o despliegue externo. La fase 04 confirmó la integración local de QA. El cierre técnico requiere acreditar el PR actualizado y el push a `main`, descargar ambos reportes, comprobar los paquetes y registrar URL, SHA, duración y resultado público. Render Free mantiene una limitación crítica de persistencia: mientras se conserve SQLite en su filesystem efímero, el servicio debe tratarse únicamente como una demo de datos ficticios.
