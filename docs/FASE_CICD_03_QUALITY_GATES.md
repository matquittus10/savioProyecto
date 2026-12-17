# Fase CI/CD 03 — integración de controles de calidad

**Fecha:** 16 de diciembre de 2026  
**Rama inspeccionada:** `feat/ci-cd-deployment`  
**Alcance:** workflow GitHub Actions y documentación del cierre técnico. No incluye cambios de aplicación ni despliegue externo.

## Estado inicial

La rama local estaba limpia y seguía `origin/feat/ci-cd-deployment`. La arquitectura ya estaba consolidada en `.github/workflows/ci.yml`; `.github/workflows/docker.yml` no existe en el estado actual. El workflow ejecutaba pruebas backend/frontend, build PWA, auditorías `npm audit --audit-level=high`, detección de secretos, smoke de Compose y build/smoke de la imagen Render. La publicación GHCR esperaba esos jobs y el despliegue Render esperaba la publicación.

El PR #1 tuvo una ejecución exitosa, run [#49933941901](https://github.com/matquittus10/savioProyecto/actions/runs/49933941901), sobre `c3d34f6`. GitHub muestra estado `Success`, duración de 42 segundos y cinco jobs completados; publicación y despliegue se omitieron al ser un pull request. La ejecución registró advertencias por `checkout@v4` y `setup-node@v4`, que ejecutaban con Node 20. La evidencia muestra la configuración anterior a esta fase; no acredita los nuevos gates.

Al inspeccionar esta rama, ambos `package.json` solo tenían `test: vitest run`, sin `lint` ni `test:coverage`; tampoco estaban `.semgrep.yml` ni las configuraciones ESLint. QA reportó esos cambios en `feat/quality-security`, pero aún no están integrados aquí. No se importó ni modificó ningún archivo de esa rama. Por lo tanto, esta rama de trabajo deja referenciados los comandos de QA como requisitos obligatorios; una ejecución antes de integrar QA deberá fallar visiblemente.

## Problemas detectados

- No había ejecución de ESLint, cobertura ni análisis SAST en el workflow.
- La rama local todavía no contiene los scripts y configuraciones requeridos para esos tres controles.
- No se conservaban reportes de cobertura descargables como artefactos.
- Las acciones `checkout@v4` y `setup-node@v4` generaron avisos de retiro de runtime Node 20 en el run #12.
- El workflow requiere que los nuevos controles sean dependencias explícitas de los jobs que construyen, publican o despliegan.

## Cambios realizados

- Backend y frontend ejecutan `npm run lint` y luego `npm run test:coverage`. Se usa cobertura como ejecución de la suite para evitar repetir `npm test`; no se configura umbral de cobertura.
- Cada job intenta subir `backend/coverage/` o `frontend/coverage/` con `if: always()`, `if-no-files-found: error`, retención de 14 días y nombres separados `cobertura-backend` / `cobertura-frontend`. La ruta es la salida convencional esperada por QA, pero debe confirmarse contra la configuración que se integre. Si no aparece el reporte, el artefacto falla con error visible.
- Se agregó `sast-gate` con Semgrep `1.189.0`, instalado en un entorno Python virtual temporal del runner. Ejecuta el comando acordado:

  ```sh
  semgrep scan --config .semgrep.yml --config p/javascript --config p/owasp-top-ten --severity ERROR --error --exclude node_modules --exclude dist --exclude docs/evidencias backend/src frontend/src
  ```

- `render-image-smoke` depende también de `sast-gate`. `publish-images` y `deploy-render` lo requieren directamente junto con los restantes controles, ambos smoke tests y (para el despliegue) la publicación.
- `checkout` pasa a `v5`, `setup-node` a `v6`, y `upload-artifact` usa `v6`, todos con runtime Node 24 según sus releases/documentación. Los runners GitHub hospedados actuales satisfacen el requisito mínimo de runner señalado por las acciones. No se tocaron las acciones Docker.
- Se conserva `npm audit --audit-level=high`, detección de archivos `.env`/patrones de secretos, SHA completo `sha-<SHA>` de metadata-action, etiquetas semánticas y `latest` en la rama predeterminada.
- Se mantienen permisos globales `contents: read`; solo el publicador recibe `packages: write`. SAST declara `contents: read`. Los PR siguen excluidos de publicación y despliegue.
- No se añadió lint, SAST ni umbrales de cobertura que pretendan funcionar antes de integrar sus fuentes; tampoco se modificó Docker, JWT, pruebas o código de producto.

## Pipeline anterior a esta fase

```mermaid
flowchart TD
  PR[Pull request] --> B[Backend: npm test]
  PR --> F[Frontend: npm test + build PWA]
  PR --> S[Security Gate: npm audit + secretos]
  B --> R[Build y smoke imagen Render]
  F --> R
  S --> R
  PR --> C[Smoke Docker Compose]
  B --> P{Publicación GHCR habilitada solo en main/tag}
  F --> P
  S --> P
  C --> P
  R --> P
  P --> D[Deploy Render solo en push a main]
```

En la versión previa, `container-smoke` corría en paralelo y era dependencia directa de publicación; el diagrama resume esa condición, no una dependencia temporal de los smoke tests respecto a CI.

## Pipeline actualizado

```mermaid
flowchart TD
  E[PR, push main o tag v*.*.*] --> B[Backend: lint + pruebas con cobertura]
  E --> F[Frontend: lint + pruebas con cobertura + build PWA]
  E --> S[Auditorías npm + detección de secretos]
  E --> G[SAST Semgrep obligatorio]
  E --> C[Smoke Docker Compose: API, proxy, frontend, volumen]
  B --> R[Build y smoke imagen Render]
  F --> R
  S --> R
  G --> R
  B --> P{publish-images requiere todos los gates}
  F --> P
  S --> P
  G --> P
  C --> P
  R --> P
  P -->|main/tag, no PR| H[GHCR: backend + frontend]
  P -->|pull request| X[Sin publicación]
  H -->|solo push main| D[Deploy hook con SHA probado]
  D --> V[Smoke público: SHA, /health, frontend]
```

El `needs` de GitHub Actions hace que un fallo o un estado omitido de cualquiera de los prerequisitos evite que la publicación se ejecute normalmente. El despliegue sigue condicionado al evento `push` sobre `main`, y además necesita que GHCR termine con éxito. Tags `v*.*.*` pueden publicar versiones después de pasar los mismos gates, pero no disparan Render.

## Decisiones

- Se conserva un workflow integrado y se usa `needs`: los controles comparten el mismo `github.sha`, el grafo de publicación es legible y no hace falta duplicar workflows reutilizables ni pasar artefactos de código entre ejecuciones.
- `npm run test:coverage` reemplaza `npm test` en CI para medir cobertura en la misma ejecución. QA debe confirmar que dicho script sí invoca la suite completa; el contrato comunicado así lo indica.
- Semgrep es un job bloqueante independiente. Se eligió versión exacta `1.189.0`, publicada en PyPI el 9 de diciembre de 2026, y se instala en `venv` para evitar modificar el Python del runner. Si el comando, la configuración o alguna regla falla, falla el job.
- No se pone un umbral arbitrario de cobertura. Los reportes sirven de evidencia y quedan disponibles por 14 días cuando la ruta configurada existe.
- Se actualizan las acciones que generaron advertencias Node 20 usando releases Node 24. Las versiones mayores se mantienen explícitas; `checkout@v5` y `setup-node@v6` requieren runner 2.327.1 o posterior, disponible en GitHub-hosted runners según las referencias oficiales consultadas.
- No se reduce el umbral npm audit ni se ocultan las cuatro vulnerabilidades moderadas reportadas previamente por QA en frontend. La auditoría sigue fallando a nivel `high` como antes.

## Archivos modificados

- `.github/workflows/ci.yml`
- `docs/FASE_CICD_03_QUALITY_GATES.md`
- `docs/PROMPTS_CICD.md`

No se modificaron los Dockerfiles/Compose, scripts o dependencias de backend/frontend, archivos de prueba, configuración de QA, ni archivos de Render.

## Validaciones y resultados reales

- Rama comprobada: `feat/ci-cd-deployment`; árbol de trabajo limpio antes de los cambios.
- Workflow leído y verificado estructuralmente: el trigger incluye PR a `main`, push a `main` y tags `v*.*.*`; `publish-images` excluye `pull_request`; `deploy-render` requiere `push` y `refs/heads/main`.
- Se comprobó que `publish-images` requiere backend, frontend, seguridad, SAST, Compose y smoke de imagen Render; `deploy-render` requiere esos mismos gates más `publish-images`.
- Se inspeccionaron los scripts reales: `lint` y `test:coverage` no existen todavía en esta rama. `.semgrep.yml` tampoco existe. Por ello no se afirma que lint, cobertura o Semgrep se hayan ejecutado o aprobado.
- GitHub Actions confirmó el run previo #12 como exitoso, commit `c3d34f6`, cinco jobs aprobados y publicación/despliegue omitidos en PR. El run antecede a estos nuevos controles.
- Acciones actualizadas contrastadas con referencias oficiales: `checkout@v5` incorpora runtime Node 24; `setup-node@v6` y `upload-artifact@v6` usan Node 24. Semgrep `1.189.0` verificado como versión publicada al 9 de diciembre de 2026.
- `/tmp/actionlint` versión 1.7.7 aprobó `.github/workflows/ci.yml`, incluyendo sintaxis y expresiones GitHub Actions.
- PyYAML 6.0.1 parseó `.github/workflows/ci.yml` y `docker-compose.yml`. Un chequeo estructural confirmó las dependencias requeridas de `publish-images` y `deploy-render`, la condición de no PR para publicar, la condición de push a `main` para Render, y los comandos/artefactos de ambos proyectos.
- Todos los bloques `run` del workflow pasaron `bash -n`; `git diff --check` pasó.
- Docker no está instalado en este entorno. No se ejecutaron `docker compose config`, builds ni smoke tests localmente. Compose y Render no fueron modificados; esos pasos requieren GitHub Actions.

## Integración con QA y validaciones pendientes

1. Esperar revisión e integración del PR de `feat/quality-security` en `main`. No incorporar manualmente esa rama en este cambio.
2. Confirmar los scripts de ambos `package.json`: `lint` debe ejecutar ESLint; `test:coverage` debe ejecutar todas las pruebas una vez y recolectar cobertura.
3. Confirmar que Vitest emite reportes dentro de `backend/coverage/` y `frontend/coverage/`; ajustar solo esas rutas de artefactos si la configuración aprobada por QA utiliza otra salida.
4. Confirmar `.semgrep.yml` en raíz y ejecutar el comando exacto con Semgrep 1.189.0. El job no tiene condición de omisión: una integración incompleta fallará, como gate obligatorio.
5. Ejecutar el workflow actualizado en PR y verificar que los artefactos se puedan descargar y que GHCR/Render se omitan. Tras aprobar/actualizar PR, verificar publicación en un push a `main` con los gates verdes. No configurar proveedor ni hook externo como parte de esta fase.
6. Resolver con QA la revisión pendiente de `trust proxy`/rate limit antes de habilitar un despliegue público, como quedó registrado en la fase Render.

## Limitaciones

- La rama no incluye aún las piezas de QA; por eso el workflow es una preparación verificable estáticamente, no una ejecución integral aprobada.
- Rutas de cobertura asumidas a partir de la salida convencional de Vitest; falta confirmar contra `vitest.config.*`/configuración QA integrada.
- Semgrep y el análisis de reglas remotas no se ejecutaron localmente. El pin fija la versión del cliente, pero las reglas externas deben poder resolverse desde el runner.
- No hay Docker local: el smoke de Compose y el smoke de Render se mantienen configurados, pero la validación ejecutable depende de Actions.
- No se realizó commit, push, merge, publicación de imágenes ni despliegue externo.

Referencias de versiones verificadas: [releases de actions/checkout](https://github.com/actions/checkout/releases), [documentación de actions/setup-node](https://github.com/actions/setup-node#readme), [releases de actions/upload-artifact](https://github.com/actions/upload-artifact/releases) y [Semgrep en PyPI](https://pypi.org/project/semgrep/).
