# Fase CI/CD 04 — Integración final de QA e infraestructura

**16 de diciembre de 2026 · Josué Bernal · Plataforma Educativa IDS**

La rama está lista para actualizar el [PR #1](https://github.com/matquittus10/savioProyecto/pull/1) y ejecutar sus seis controles en GitHub Actions. Quedan pendientes el resultado integrado, la publicación en GHCR, el despliegue en Render y la comprobación del límite de autenticación en el entorno público.

## Punto de partida y evidencias

Se verificaron `/home/josu/Escritorio/savioProyecto`, la rama `feat/ci-cd-deployment` y el HEAD inicial `24d5d0fc30a7c83fd90148652bb34ca6e451f53e`. El árbol estaba limpio y seis commits por delante de `origin/feat/ci-cd-deployment` (`7cab652`). El PR seguía abierto contra `main`. Los cambios de esta fase están en el árbol de trabajo, sin commit, push ni merge.

| Hito | Evidencia | Alcance |
|---|---|---|
| Corrección de logs de Nginx en `c3d34f6` | [Actions 49933941901](https://github.com/matquittus10/savioProyecto/actions/runs/49933941901) | Cinco jobs aprobados, GHCR y Render omitidos en el PR. Anterior a los controles de `d1482a6`. |
| Corrección de QA en `6a79423` | [PR #2](https://github.com/matquittus10/savioProyecto/pull/2) y [Actions 49951659550](https://github.com/matquittus10/savioProyecto/actions/runs/49951659550) | Tres jobs aprobados del flujo anterior. [Revisión y pruebas de QA](REVISION_PR_IA.md). |
| Integración | [Fusión de QA en main](https://github.com/matquittus10/savioProyecto/commit/dbbc022) y `24d5d0f` local | Se verificó el historial local y se consultaron en GitHub los commits y jobs de ambas ejecuciones anteriores. Ninguna ejecutó este conjunto de cambios. |

## Red y origen de las solicitudes

**Compose.** Los dos servicios comparten el puente dedicado `savio` en `172.28.0.0/24`. La misma referencia YAML fija `172.28.0.10` para Nginx y `TRUSTED_PROXY_IP` para Express. El frontend mantiene `8080:80`. Express escucha en el contenedor en el puerto 3000 y Docker lo publica únicamente en `127.0.0.1:${PORT:-3000}`. Cambiar el puerto del host conserva el destino `backend:3000` y el health check. SQLite mantiene el volumen nombrado.

Se comparó la subred con las rutas IPv4 específicas de todas las tablas locales. Solo estaban presentes las redes de loopback y `192.168.0.0/24`, sin solapamiento. No había daemon Docker para inspeccionar redes inactivas. En otro host o al activar una VPN, revisar antes del arranque con `ip -4 route show table all` y `docker network inspect $(docker network ls -q) --format '{{.Name}} {{json .IPAM.Config}}'`. Si existe un conflicto, cambiar juntos la subred y el valor del ancla `ip_nginx`, y validar de nuevo con `docker compose config --quiet`.

**Render.** Nginx escucha en el puerto público que entrega Render. El entrypoint configura únicamente para el proceso Express `PORT=3000`, `BACKEND_HOST=127.0.0.1` y `TRUSTED_PROXY_IP=127.0.0.1`. El servidor acepta la dirección de escucha opcional sin cambiar las rutas. Nginx dirige `/api`, `/api/` y `/health` a ese loopback. El entrypoint rechaza un puerto público inválido o igual a 3000 y un secreto de menos de 32 bytes. La imagen ya expone solo 10000 por defecto. El enlace de Express a loopback impide también llegar al puerto interno por la interfaz del contenedor. [Puertos de los servicios web en Render](https://render.com/docs/web-services#port-binding).

**Ambos proxies.** Las ubicaciones heredan del bloque `server` la sustitución de `X-Real-IP` por `$remote_addr` y la eliminación de `Forwarded`, `X-Forwarded-For`, `X-Forwarded-Host` y `X-Forwarded-Proto`. El middleware de QA solo acepta una IP válida desde el proxy exacto en `/api/`. En `/health` conserva el socket. Se fuerza `DISABLE_RATE_LIMIT=false` en ambos entornos. No se cambió la autenticación ni el límite de 25 intentos en 15 minutos.

### Riesgo abierto en el ingreso de Render

[Render describe su capa de entrada](https://render.com/articles/how-render-handles-ddos-attacks) y el uso de `X-Forwarded-For` para transportar direcciones. Su [guía sobre la IP de cliente](https://render.com/articles/host-pocketbase-on-render) advierte que el extremo izquierdo de la cadena puede venir del cliente y que el tráfico privado evita Cloudflare. La presencia de `CF-Connecting-IP` tampoco acredita por sí sola el recorrido. Sin una garantía sobre pares y cabeceras de este servicio, Nginx conserva el par TCP inmediato. Varios usuarios podrían compartir cupo y un mismo cliente podría cambiar de contador al cambiar de proxy.

La comprobación pública requiere una demo controlada con datos ficticios y sin tráfico de terceros.

1. Registrar SHA, hora, instancia y dos orígenes A y B con salidas distintas. Esperar una ventana limpia. No incluir IP personales, cookies ni secretos en la evidencia.
2. Desde A enviar 25 solicitudes de prueba con credenciales ficticias inválidas a `POST /api/auth/login`. Alternar entre cabeceras ausentes y valores de prueba cambiantes de `X-Real-IP`, `X-Forwarded-For` y `Forwarded`. Registrar el estado y `RateLimit-Remaining`. Esperar 25 respuestas 401 con saldo de 24 a 0 y después 429 en la 26.ª.
3. Dentro de la misma ventana comprobar que B obtiene 401 y saldo 24. Contrastar los eventos con los pares observados por Nginx en los logs internos. Repetir con orígenes invertidos en otra ventana. Distinguir un bloqueo del perímetro de la respuesta del limitador de Express.
4. Si el cupo se comparte o se reinicia, conservar la restricción actual y pedir a Render garantías sobre los pares de ingreso y el campo normalizado. No activar confianza por número de saltos, por redes privadas completas ni por mera presencia de una cabecera. Registrar el riesgo como abierto hasta contar con evidencia pública reproducible.

## Validación local de la integración

Node 22.24.0 y npm 10.9.9. Se utilizó un entorno temporal para las herramientas auxiliares y datos ficticios para las pruebas.

| Control | Backend | Frontend |
|---|---|---|
| `npm ci` | Correcto | Correcto |
| `npm run lint` | 0 errores, 0 advertencias | 0 errores, 1 advertencia por `vi` sin uso en `DashboardComponents.test.js:1` |
| `npm test` final | 31/31, 7 archivos | 53/53, 11 archivos |
| `npm run test:coverage` final | 31/31 | 53/53 |
| Sentencias / ramas / funciones / líneas | 73,82 % / 56,33 % / 78,86 % / 73,70 % | 73,52 % / 71,15 % / 61,59 % / 75,52 % |
| `npm audit --audit-level=high` | 0 vulnerabilidades | 4 moderadas, 0 altas o críticas. Con `--omit=dev`, 0 vulnerabilidades |
| Construcción | Instalación aislada con `npm ci --omit=dev --ignore-scripts` y apertura de SQLite en memoria correctas | `npm run build` correcto, 125 módulos |

En la primera ejecución de frontend pasaron 52/53. La prueba del CSV en `DocenteView.test.js` esperaba un temporizador de cero milisegundos y podía comprobar la vista antes de completar la lectura. Se sustituyó esa espera por `vi.waitFor` sobre la aparición del nombre del archivo. Se mantienen las tres aserciones. Después pasaron las 84 pruebas tanto en ejecución normal como con cobertura. El 73,65 % de sentencias frontend de QA queda como antecedente. La medición local de esta fase fue 73,52 %.

- **Cobertura.** Se comprobaron `index.html`, `coverage-final.json` y `clover.xml` en ambas carpetas `coverage/`. CI ejecuta la suite completa una vez con `vitest run --coverage`. La subida con `actions/upload-artifact@v6` usa `always()`, falla si faltan archivos y conserva los dos artefactos 14 días. Descarga y publicación en Actions pendientes.
- **Seguridad.** Pasó la detección de archivos de entorno versionados y patrones de secretos del workflow. Semgrep 1.189.0 ejecutó 30 reglas en 59 archivos con `.semgrep.yml`, `p/javascript`, `p/owasp-top-ten`, `--severity ERROR --error` y las exclusiones del pipeline. Cero hallazgos con ese criterio. Los conjuntos remotos pueden cambiar.
- **Configuración.** Pasaron `actionlint` 1.7.7 con ShellCheck, `bash -n` para 27 bloques, comprobación de YAML, dependencias, permisos, rutas, condiciones, `node --check` y `git diff --check`. Compose 2.40.3, ejecutado como binario temporal sin daemon con una copia de la plantilla de entorno, validó la configuración y los puertos de host 3000 y 3300.
- **Procesos locales.** Nginx 1.24.0 y Express con SQLite en memoria. Se adaptaron en copias temporales las rutas del sistema de archivos, la escucha de Nginx a loopback y el nombre DNS de Compose. Pasaron ambos `nginx -t`, salud, HTML y login. En la variante Render se comprobaron SHA local de prueba, SPA, recursos PWA, 404 JSON, cookie segura, escucha de Express solo en `127.0.0.1:3000` y rechazo desde otra dirección. En ambos escenarios el segundo origen obtuvo 25 respuestas 401 y luego 429 con cabeceras cambiantes. El primero conservó su cupo. Se probaron también rechazos por secreto ausente o corto y puerto inválido o en conflicto.
- **Cabeceras.** Con un receptor HTTP temporal se comprobó antes del middleware que ambos Nginx enviaron un único `X-Real-IP` del par incluso ante valores duplicados. Se confirmó la ausencia de las otras cuatro cabeceras de reenvío en la API y salud, incluida la ruta exacta `/api` de Render.
- **Hook simulado.** Un servidor HTTP local recibió la clave ficticia original y el parámetro `ref` con SHA completo. Se probaron 200 con ID, 202 en cola, rechazo de 404, ausencia de configuración, versión coincidente y discrepante. Se acortó la espera únicamente en la simulación. No se invocó Render.
- **Límite de la evidencia.** Sin motor Docker ni socket local, quedan pendientes las construcciones, las redes, los montajes y ambos smoke tests reales en Actions. El SHA inyectado localmente solo prueba el mecanismo de comparación.

## Flujo y pasos pendientes

Se conservan los ocho jobs. `backend-ci`, `frontend-ci`, `security-gate`, `sast-gate` y `container-smoke` pueden empezar en paralelo. `render-image-smoke` requiere los cuatro primeros. `publish-images` requiere los seis y `deploy-render` requiere además la publicación. Solo el job de GHCR dispone de `packages: write`. Se verificaron los metadatos de las [acciones de Docker](https://docs.docker.com/guides/angular/configure-github-actions/) y sus entradas. Buildx v4, login v4, metadata v6 y build-push v7 usan Node 24 internamente. El proyecto conserva Node 22.

1. **PR #1.** Tras revisar y registrar los archivos de esta fase, publicar `feat/ci-cd-deployment` en su remoto. El evento de actualización del PR contra `main` ejecuta los seis controles. Guardar URL, SHA, duración y resultado. Verificar que GHCR y deploy se omitan. Descargar `cobertura-backend` y `cobertura-frontend` y abrir sus informes.
2. **Contenedores del PR.** Revisar la IP fija, publicación local del 3000, volumen, salud, frontend y login de Compose. La imagen única debe acreditar SHA, cookie, API, SPA, PWA y rechazo de conexiones al 3000 por la interfaz del contenedor. Ambos jobs ejecutan `docker/smoke-proxy.js` desde el directorio del backend después de un login desde el host.
3. **Antes del push a main.** Confirmar permisos de escritura de paquetes para el repositorio y acceso de Actions a los dos paquetes si ya existen. En Render preparar un Web Service Free conectado al repositorio Git, rama `main`, contexto raíz, `docker/render.Dockerfile`, salud `/health` y despliegue automático desactivado, según `render.yaml`. Si la creación inicia un primer build, identificarlo por separado. El SHA de la entrega debe quedar acreditado por Actions. No seleccionar una imagen de GHCR como origen del servicio.
4. **Configurar los valores de la tabla** antes de integrar en `main`. Copiar el hook original desde Settings → Deploy → Deploy Hook a GitHub → Settings → Secrets and variables → Actions → Secrets. En Variables registrar el origen HTTPS público sin ruta. No duplicar `ref`.
5. **Después de aprobar el PR.** Integrar en `main` y verificar de nuevo los seis controles para el SHA del push. Confirmar en Packages las imágenes `ghcr.io/matquittus10/savioproyecto-backend` y `ghcr.io/matquittus10/savioproyecto-frontend` con `sha-<SHA completo>` y registrar sus digests. Los tags `v*.*.*` también habilitan publicación tras los controles. Solo un push a `main` habilita Render.
6. **Despliegue.** El [hook de Render](https://render.com/docs/deploy-hooks) admite GET y [selección de commit por ref](https://render.com/docs/deploys#deploying-a-specific-commit) en servicios conectados a Git. El workflow conserva la clave del hook y añade `ref=$GITHUB_SHA`. Un 200 con ID o un 202 en cola inicia la espera. Comparar el commit de Render y `/__version` con el SHA completo del push de `main`. Render suministra [RENDER_GIT_COMMIT](https://render.com/docs/environment-variables). Exigir también `/health` con `ok` y `connected` y `/` con el contenedor de Vue. Registrar URL, hora, SHA y resultado. Completar luego la comprobación de dos orígenes.

| Dónde | Secreto o variable | Configuración |
|---|---|---|
| GitHub Actions | `GITHUB_TOKEN` | Automático, sin token personal adicional. |
| GitHub Actions | `RENDER_DEPLOY_HOOK` | Secreto de repositorio, solo en el paso que solicita el despliegue. |
| GitHub Actions | `RENDER_PUBLIC_URL` | Variable de repositorio con el origen HTTPS del servicio. |
| Render | `JWT_SECRET`, `CORS_ORIGIN` | Secreto aleatorio de al menos 32 bytes y origen HTTPS exacto. Ambos se proporcionan fuera de Git. |
| Render | `NODE_ENV`, `JWT_EXPIRES_IN`, `COOKIE_SECURE`, `DEMO_MOSTRAR_CODIGO`, `DB_PATH` | Mantener `production`, `30m`, `true`, `false` y `/tmp/savio.db`. |
| Plataforma y build | `PORT`, `RENDER_GIT_COMMIT`, `VITE_API_URL` | Render entrega los dos primeros. El frontend se construye con `/api`. |

Los secretos de los smoke tests son efímeros. `.dockerignore` excluye archivos de entorno, bases locales, dependencias y resultados del host. [Render Free](https://render.com/docs/free) utiliza almacenamiento efímero. Esta entrega solo admite datos ficticios de demostración.
