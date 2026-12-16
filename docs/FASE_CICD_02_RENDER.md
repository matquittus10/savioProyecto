# Fase CI/CD 02 — Demo de un servicio en Render Free

**Fecha:** 16 de diciembre de 2026  
**Rama:** `feat/ci-cd-deployment`  
**Alcance:** preparar configuración y código; no crear el servicio remoto, desplegar, hacer push ni merge.

## Arquitectura seleccionada

Una imagen Docker específica para Render, construida en `docker/render.Dockerfile`, contiene:

1. El frontend Vue compilado con `VITE_API_URL=/api`.
2. Nginx para servir los archivos, entregar las rutas Vue mediante fallback SPA y hacer proxy a Express.
3. Node/Express en el mismo contenedor, escuchando internamente en `3000`; el proceso supervisor de Node inicia y detiene ambos procesos.
4. Nginx escucha en el valor Render `PORT` (por defecto documentado por Render como `10000`) en `0.0.0.0`, registra sus logs en stdout/stderr y reenvía el protocolo externo que Render comunica. El backend interno usa `3000` para evitar colisión con el puerto público.
5. SQLite en `/tmp/savio.db`, una ruta escribible pero efímera.

Los Dockerfiles originales, Nginx de Compose y `docker-compose.yml` no se cambian. El pipeline construye y prueba la imagen específica de Render antes de publicar imágenes GHCR o iniciar un deploy.

## Justificación técnica

- Express no se modifica: así se mantienen intactos API, autenticación, reglas y el trabajo de QA.
- Mantener Nginx conserva el mismo comportamiento de proxy y fallback de la aplicación empaquetada originalmente.
- El `render-entrypoint.js` es específico de la imagen Render. Valida el secreto JWT antes de iniciar, genera la configuración Nginx solo sustituyendo `PORT`, expone el SHA de Render en una ruta estática operativa y supervisa ambos procesos.
- Las rutas `/api` y `/api/*` siempre pasan al backend. Un 404 de API conserva el JSON Express y no recibe el `index.html` de Vue.
- `/`, archivos estáticos, `/sw.js`, `/manifest.webmanifest` y rutas SPA reciben Nginx. `/health` conserva el endpoint del backend.
- En `NODE_ENV=production`, el controlador existente emite `savio_token` con `HttpOnly`, `SameSite=Lax` y `Secure`; Render termina HTTPS en el borde y el frontend usa API relativa del mismo origen.
- La imagen requiere `JWT_SECRET` de 32 bytes o más al arrancar. No modifica el servicio de autenticación ni su secreto de respaldo; impide que esta imagen específica se inicie con el valor de respaldo de desarrollo.
- Render proporciona `RENDER_GIT_COMMIT`; Nginx sirve ese SHA en `/__version` con `Cache-Control: no-store`. El smoke test público compara el contenido con `github.sha`, por lo que una página antigua o una aceptación HTTP del hook no bastan para declarar éxito.
- El build de Render recibe variables como argumentos Docker según el comportamiento de Render; el Dockerfile nunca declara ni usa `JWT_SECRET` como `ARG` ni lo consume durante el build. Solo el proceso de runtime recibe el secreto. [Docker secrets en Render](https://render.com/docs/docker-secrets)
- **Bloqueo de QA detectado:** Express conserva `trust proxy=false` y el rate limiter usa la IP de `req.ip`. Detrás de Nginx interno, los clientes podrían compartir la IP loopback y el límite común de autenticación sería 25 intentos en 15 minutos. Además, Nginx reenvía `X-Forwarded-For`; `express-rate-limit` advierte sobre proxy sin configurar. No voy a cambiar el proxy de confianza ni el rate limiter sin que Rodo valide la cadena real Render → Nginx → Express y su configuración segura. [Express detrás de proxies](https://expressjs.com/guide/behind-proxies/), [guía de express-rate-limit](https://github.com/express-rate-limit/express-rate-limit/blob/main/docs/guides/troubleshooting-proxy-issues.mdx)

## Archivos modificados

- `docker/render.Dockerfile` — build multietapa y runtime único Nginx + Node.
- `docker/render-nginx.conf.template` — `PORT`, proxy API y salud, archivo de versión y fallback Vue.
- `docker/render-entrypoint.js` — valida variables JWT/puerto, prepara Nginx y supervisa backend y Nginx.
- `render.yaml` — servicio web Docker Free, rama `main`, salud y auto-deploy desactivado.
- `.github/workflows/ci.yml` — build/smoke de imagen Render, solicitud al hook y smoke público del SHA.
- `docs/operaciones.md` — se añadió una sección Render sin reemplazar las instrucciones previas de Compose.
- `docs/FASE_CICD_02_RENDER.md` — este informe.
- `docs/PROMPTS_CICD.md` — segunda entrada de esta interacción.

## Variables necesarias

| Lugar | Nombre | Configuración |
| --- | --- | --- |
| Render | `JWT_SECRET` | Secreto generado por Josué fuera de Git, aleatorio de al menos 32 bytes (por ejemplo, 64 caracteres hexadecimales). El entrypoint rechaza ausencia o longitud menor. |
| Render | `CORS_ORIGIN` | URL HTTPS pública exacta del servicio (`https://<nombre>.onrender.com`). |
| Render | `NODE_ENV` | `production`. |
| Render | `COOKIE_SECURE` | `true`. El controlador también fuerza Secure en producción. |
| Render | `DEMO_MOSTRAR_CODIGO` | `false`. |
| Render | `JWT_EXPIRES_IN` | `30m`. |
| Render | `DB_PATH` | `/tmp/savio.db`; efímera en Free. |
| Render | `PORT` | No definir a mano. Render la suministra y Nginx la usa como puerto público. |
| GitHub Actions secret | `RENDER_DEPLOY_HOOK` | URL privada del hook del servicio Render. No ponerla en logs, YAML ni commits. |
| GitHub Actions variable | `RENDER_PUBLIC_URL` | URL pública HTTPS sin ruta, por ejemplo `https://<nombre>.onrender.com`. |
| Build frontend | `VITE_API_URL` | `/api`; argumento de build, no secreto de runtime. |

Las variables JWT y CORS con `sync: false` no tienen valores en el repositorio. El panel solicitará los valores durante la creación del Blueprint. La revisión de QA debe confirmar la política de longitud/rotación JWT y que el secreto no se cambie involuntariamente entre redespliegues.

## Configuración exacta en el panel de Render

Hacerlo después de que esta rama se integre en `main`, para que el Blueprint se lea desde la rama vinculada:

1. En Render, abrir **New → Blueprint** y conectar el repositorio `matquittus10/savioProyecto`.
2. Autorizar la integración GitHub para este repositorio si Render lo solicita. Si la integración no permite elegirlo o instalar la aplicación, pedir al propietario/admin del repo que habilite el acceso de Render a `savioProyecto`.
3. Render detectará [`render.yaml`](../render.yaml). Confirmar el servicio `savioproyecto-render`, branch `main`, runtime `Docker`, `dockerfilePath=./docker/render.Dockerfile`, `dockerContext=.` y plan `Free`.
4. Seleccionar la región Oregon (o la región más cercana disponible en el selector).
5. Cuando Render solicite variables `sync: false`, cargar:
   - `JWT_SECRET`: crear localmente con `openssl rand -hex 32` y pegar el resultado como secreto; nunca guardarlo en Git.
   - `CORS_ORIGIN`: `https://savioproyecto-render.onrender.com`, si ese subdominio queda disponible. Si Render asigna otro, usar la URL exacta asignada.
6. Revisar las variables no secretas: `NODE_ENV=production`, `COOKIE_SECURE=true`, `DEMO_MOSTRAR_CODIGO=false`, `JWT_EXPIRES_IN=30m`, `DB_PATH=/tmp/savio.db`.
7. No añadir disco: el plan Free no lo soporta. No cambiar `PORT`; Render lo inyecta.
8. Verificar **Health Check Path** `/health` y **Auto-Deploy** desactivado (`autoDeployTrigger: off` ya está en el Blueprint).
9. Crear el Blueprint/servicio y dejar que Render realice su despliegue inicial. Esperar un estado de servicio healthy y anotar su URL `https://...onrender.com`.
10. Si el subdominio real difiere del previsto, cambiar `CORS_ORIGIN` al origen exacto y guardar/redeployar desde el panel.

Render Free duerme un servicio tras 15 minutos sin tráfico y el primer acceso puede tardar aproximadamente un minuto en despertarlo. [Límites actuales de Render Free](https://render.com/docs/free)

## Conectar el repositorio y permisos

- El servicio debe estar vinculado al repositorio GitHub y a la rama `main`; el deploy hook usa `ref=<SHA completo>` para pedir el commit que pasó CI. Render documenta que `ref` acepta un SHA y desactiva auto-deploy para ese despliegue específico. [Deploy hooks](https://render.com/docs/deploy-hooks)
- Como Josué es colaborador, puede que no tenga permiso para instalar/autorizar la aplicación GitHub de Render para el repositorio. El propietario u organización admin debe conceder el acceso de lectura que Render necesita para clonar y construir ese repositorio si la autorización individual no lo permite. [Conectar proveedor Git a Render](https://render.com/docs/git-provider)
- En un repositorio personal, GitHub permite que un colaborador gestione secrets/variables de repositorio según sus permisos; si Josué no ve **Settings → Secrets and variables → Actions**, el propietario/admin debe configurarlos. Los secrets de entorno, si se prefiriesen, requieren permisos superiores; el workflow actual consume un secret de repositorio. [Secrets de GitHub Actions](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets)
- El `GITHUB_TOKEN` del workflow solo necesita `contents: read`; únicamente el job existente de publicación GHCR conserva `packages: write`. El job de Render no requiere token de API Render: el deploy hook es su credencial.

## Hook y secrets de GitHub Actions

1. En el servicio, abrir **Settings → Deploy Hook** (la sección Deploy Hook del panel del servicio) y crear/copiar el hook. Tratar la URL como contraseña. Si se expone, regenerarla.
2. En GitHub, entrar a **Settings → Secrets and variables → Actions → Secrets → New repository secret** y crear `RENDER_DEPLOY_HOOK` con la URL completa del hook.
3. En **Variables → New repository variable**, crear `RENDER_PUBLIC_URL` con la URL base HTTPS que entrega Render, sin slash final ni path.
4. No crear `JWT_SECRET` como secret GitHub: solo vive en Render. Los smoke tests de rama/PR generan sus propias claves temporales.

El job hace `GET` al hook con `ref=$GITHUB_SHA`, captura la respuesta en un archivo temporal y nunca imprime el URL ni el cuerpo. Considera HTTP 200 (solicitud iniciada) y 202 (solicitud en cola) como aceptación, no como éxito. Ante otros códigos falla. El smoke público solo pasa si `/__version` sirve el SHA actual, `/health` indica SQLite conectada y `/` sirve Vue; espera hasta 20 minutos, con límite total de job de 30 minutos.

## Flujo automático y validación sin secretos

```mermaid
flowchart TD
  PR[Pull request / push a main] --> CI[Backend + frontend + seguridad]
  CI --> Compose[Smoke de Compose original]
  CI --> RenderImage[Build y smoke de imagen Render]
  Compose --> Gate{Todos los gates aprobados}
  RenderImage --> Gate
  Gate --> GHCR[Publicación GHCR]
  Gate --> Skip[PR: sin publicación ni secretos Render]
  GHCR --> Main{Push a main y publicación correcta}
  Main --> Hook[Deploy hook con ref igual al SHA]
  Hook --> Public[Smoke URL pública y SHA exacto]
```

En pull requests el job `render-image-smoke` construye y levanta localmente la imagen usando un JWT aleatorio creado en el runner. `deploy-render` se limita a `push` en `main`; los secrets no se necesitan para validar la rama ni el PR. El deploy requiere todos los checks, incluida la publicación Docker anterior. Tags de versión publican GHCR tras gates pero no despliegan a Render.

## SQLite y límites del servicio gratuito

- Render Free no permite discos persistentes. Su sistema de archivos se pierde al suspender, reiniciar o redesplegar el servicio; el archivo SQLite y revocaciones de sesiones pueden desaparecer. La semilla ficticia reconstruye una base vacía, no recupera datos editados.
- No se configura respaldo en este flujo ni se afirma persistencia o cumplimiento de RPO/RTO. La disponibilidad y retención de datos no son adecuadas para registros escolares reales.
- Free comparte 750 horas de instancia por workspace y mes; duerme después de 15 minutos sin tráfico y suele tardar cerca de un minuto en volver. También aplica límites de banda de salida y minutos de build. Render advierte que Free no está destinado a aplicaciones de producción. [Free web services](https://render.com/docs/free)
- Usar solo para una presentación/demo y exclusivamente con datos ficticios. No introducir información real de estudiantes o familias.
- Si el requisito futuro incluye conservar datos, habrá que revisar la decisión de SQLite y el proveedor/plan con el equipo; queda fuera de esta etapa.

## Validaciones realizadas y pendientes

### Incidente del primer Pull Request de CI/CD

- **Evidencia:** [PR #1](https://github.com/matquittus10/savioProyecto/pull/1), [ejecución 49932326073](https://github.com/matquittus10/savioProyecto/actions/runs/49932326073), commit probado `21f0651`.
- Backend CI, Frontend CI, Security Gate y smoke de Compose aprobaron. La construcción de la imagen Render terminó, pero su smoke test falló con `ERROR: La imagen de Render no respondió en /health`.
- Los logs del contenedor mostraron que `nginx -t` falló al abrir `/var/log/nginx/error.log`, que es un enlace a `/dev/stderr`, con `ENXIO`.
- **Causa raíz:** `spawnSync('nginx', ['-t'])` usaba el `stdio: 'pipe'` predeterminado de Node. Nginx sigue el enlace `/dev/stderr` (hacia `/proc/self/fd/2`) e intenta abrirlo como archivo; al ser un pipe creado por `spawnSync`, el kernel devuelve `ENXIO`. La posterior ejecución de Nginx ya usaba `stdio: 'inherit'`, por eso el problema estaba específicamente en la comprobación de configuración.
- **Corrección:** `nginx -t` ahora se ejecuta con `stdio: 'inherit'`. Conserva la validación, dirige sus diagnósticos al stderr del contenedor para que aparezcan en `docker logs`, y falla si el proceso no puede iniciar o devuelve un estado distinto de cero.
- **Reproducción local estática:** Node reprodujo `open('/dev/stderr')` con `stdio: 'pipe'` y devolvió `ENXIO`; con `stdio: 'inherit'` abrió correctamente. Docker no está instalado localmente, así que el smoke de imagen corregido aún requiere una nueva ejecución de GitHub Actions.

**Realizadas localmente:**

- Inspección de Express, `server.js`, cookies/JWT, `DB_PATH`, seed ficticio, Vite, service worker, Nginx y Dockerfiles originales.
- Verificada la configuración Render, workflow y Compose con parser YAML; `actionlint` 1.7.7 valida la sintaxis y expresiones GitHub Actions.
- Revisión estática de que el smoke de imagen Render es requisito de `publish-images`; `deploy-render` requiere CI, smoke Compose, smoke Render y publicación, con condición explícita de push a `main`.
- Sintaxis de todos los bloques `run` revisada con `bash -n`; `docker/render-entrypoint.js` revisado con `node --check`; `git diff --check` aprobado.
- Backend local iniciado con SQLite `:memory:` y JWT aleatorio temporal: `/health` respondió 200, el usuario ficticio del seed pudo iniciar sesión con cookie `HttpOnly; Secure; SameSite=Lax`, y una ruta API inexistente respondió 404 JSON.
- El `JWT_SECRET` se valida antes de iniciar el contenedor Render y el frontend usa `/api` del mismo origen.
- El smoke de imagen está configurado para usar solo la cuenta ficticia del seed y comprobar que el login emita `savio_token` con `HttpOnly`, `Secure` y `SameSite=Lax` en `NODE_ENV=production`; falta ejecutar ese contenedor porque no hay Docker local.
- No se tocaron autenticación, aplicación, API, reglas, base de datos, pruebas ni archivos QA.

**Pendientes/bloqueos:**

- No hay Docker instalado en el entorno local: no se construyó ni ejecutó `docker/render.Dockerfile` ni se pudo probar Nginx/supervisor real. Esos pasos están incorporados a GitHub Actions.
- Volver a ejecutar el smoke test de la imagen Render en GitHub Actions para confirmar la corrección dentro del contenedor; el resultado todavía no existe.
- PyYAML interpreta `off` como booleano según YAML 1.1; se corrigió `render.yaml` para escribir `autoDeployTrigger: 'off'` explícitamente como cadena. El esquema del Blueprint todavía debe confirmarse al importarlo en Render.
- La URL, deploy hook y servicio Render no existen todavía; el panel debe configurarlos después de revisar e integrar la rama.
- No se probó terminación TLS ni smoke público contra Render; los atributos de cookie se comprobaron localmente y el acceso HTTPS público se verificará cuando exista URL y hook.
- La configuración inicial del repositorio en Render puede requerir al propietario/admin que habilite el GitHub App. La capacidad para guardar secrets depende de los permisos efectivos de la cuenta.
- **No configurar todavía `RENDER_DEPLOY_HOOK` ni activar el despliegue automático** hasta que Rodo revise el problema de `trust proxy`/rate limit y confirme que no bloquea a todas las familias bajo una sola IP.
- No se hizo push/merge, no se inició un despliegue remoto y no se eligió proveedor de persistencia.
- Pendiente coordinar con Rodo la validación de `JWT_SECRET` del entrypoint y el comportamiento de rate limiting detrás del proxy. No hay una integración de mensajería con Rodo disponible en esta sesión, así que este informe deja el handoff explícito. No se cambió `authMiddleware.js`, `app.js` ni `rateLimitMiddleware.js`, y no se quitó el fallback JWT.
