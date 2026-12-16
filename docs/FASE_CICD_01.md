# Fase CI/CD 01 — Integración continua y publicación Docker

**Fecha:** 16 de diciembre de 2026  
**Responsable:** Josué Bernal  
**Rama de trabajo:** `feat/ci-cd-deployment`

## Estado inicial

- El repositorio ya tenía pruebas backend y frontend, build PWA, auditorías `npm audit --audit-level=high` y comprobaciones de secretos en `.github/workflows/ci.yml`.
- Un segundo workflow, `.github/workflows/docker.yml`, publicaba backend y frontend en GHCR con eventos `push` a `main` y tags `v*.*.*`, sin depender del resultado del workflow de CI.
- `docker-compose.yml` construye ambos servicios, asigna las imágenes con `IMAGE_TAG` (por defecto `latest`), monta `savio_sqlite_data` en `/app/data` y comprueba `/health` en backend.
- Nginx sirve el frontend y proxya `/api/` y `/health` a `backend:3000`. El backend expone `GET /health` e inicializa SQLite y la semilla ficticia al arrancar.
- `.env.example` existe. Compose necesita `.env` para ejecutarse localmente; no se debe versionar.

## Problemas detectados

1. Los workflows de CI y Docker eran independientes. Un `push` a `main` podía iniciar la publicación aunque una prueba o auditoría estuviera pendiente o fallara.
2. La publicación también se podía iniciar directamente con un tag Git, igualmente sin gate de CI.
3. `type=sha` de metadata-action no pedía explícitamente formato largo, por lo que la etiqueta no garantizaba el SHA completo.
4. El workflow Docker declaraba `packages: write` en todo el workflow, en vez de limitarlo al job publicador.
5. Compose tiene rutas de health check y un volumen definidos, pero no había una comprobación automatizada que levantara backend y frontend y verificara el proxy y la página servida.
6. La guía operativa y el README describían el workflow separado, y por tanto quedaron desactualizados al consolidar el pipeline.

## Cambios realizados

- Se consolidó CI, smoke test y publicación en `.github/workflows/ci.yml`; se eliminó `.github/workflows/docker.yml` para retirar el disparador independiente.
- CI se ejecuta en pull requests hacia `main`, pushes a `main` y tags de versión `v*.*.*`. Las pruebas y auditorías se ejecutan en todos esos eventos.
- Se agregó `container-smoke`, que construye y ejecuta Compose con `.env` temporal. El secreto JWT se genera con `openssl rand -hex 32` en el runner y nunca se escribe en Git. La semilla existente usa datos ficticios.
- El smoke test verifica que el backend responda `200` y JSON con `status=ok` y `database=connected`; que `/health` pase a través de Nginx; que `/` responda con la aplicación frontend; y que `/app/data` sea un volumen Docker nombrado.
- `publish-images` requiere éxito de `backend-ci`, `frontend-ci`, `security-gate` y `container-smoke`. Se excluyen explícitamente pull requests. El job tiene `packages: write`; los demás conservan solo `contents: read`.
- Las imágenes de frontend y backend conservan etiquetas de rama y versión (`1.2.3`, `1.2`), suman `sha-<SHA completo>` y `latest` para la rama predeterminada. Compose acepta SHA completo por `IMAGE_TAG` sin cambiar su interfaz de operación.
- README y `docs/operaciones.md` ahora describen el workflow consolidado y el estado real de verificación local.

## Diagrama del pipeline anterior

```mermaid
flowchart LR
  PR[Pull request a main] --> CI[CI: pruebas, build, auditorías y secretos]
  Main[Push a main] --> CI
  Main --> Docker[Workflow Docker: build y publicación GHCR]
  Tag[Tag v*.*.*] --> Docker
```

La publicación no dependía del job CI. El mismo push a `main` iniciaba dos workflows independientes; un tag iniciaba solo Docker.

## Diagrama del pipeline actualizado

```mermaid
flowchart TD
  Trigger[PR a main / push a main / tag v*.*.*] --> Backend[Backend: npm ci y npm test]
  Trigger --> Frontend[Frontend: npm ci, npm test y build PWA]
  Trigger --> Security[Secretos + npm audit backend y frontend]
  Trigger --> Smoke[Compose: build, backend, proxy Nginx, frontend y volumen SQLite]
  Backend --> Gate{Todos los controles aprobaron}
  Frontend --> Gate
  Security --> Gate
  Smoke --> Gate
  Gate -->|PR| Fin[Sin publicación]
  Gate -->|main o tag de versión| GHCR[Build y publicación backend + frontend en GHCR]
```

## Justificación de decisiones

- Se eligió integrar los jobs en un único workflow con `needs`. Para este repositorio pequeño es más fácil de explicar y auditar que un workflow reutilizable, y `needs` garantiza el orden y éxito de los controles dentro de la misma ejecución y SHA.
- Se conservó la publicación por tags semánticos porque la operación ya contempla releases y rollback por versión. Ahora los tags también pasan las mismas pruebas, auditorías y smoke test antes de publicar.
- El SHA completo permite fijar una imagen inmutable relacionada con el commit. Las etiquetas de rama, versión y `latest` siguen siendo referencias convenientes para operación.
- Los pull requests no reciben permiso de escritura a paquetes y además cumplen la condición explícita de no publicar. Esto evita publicación desde contribuciones no integradas.
- JWT de CI es generado al vuelo y tiene alcance solo al smoke test; no requiere un secreto de repositorio compartido ni una credencial real.

## Archivos modificados

- `.github/workflows/ci.yml` — gates CI, seguridad, smoke test y publicación condicionada.
- `.github/workflows/docker.yml` — eliminado por disparador duplicado sin dependencia de CI.
- `README.md` — referencia al workflow consolidado.
- `docs/operaciones.md` — workflow y estado de verificación actualizados.
- `docs/FASE_CICD_01.md` — este informe.
- `docs/PROMPTS_CICD.md` — entrada de bitácora de esta interacción.

`docker-compose.yml`, Dockerfiles, Nginx y `.env.example` se inspeccionaron y se conservan sin cambios; la validación de Compose se ejecutará dentro del smoke test.

## Validaciones ejecutadas y resultados reales

- YAML de `.github/workflows/ci.yml`: parseado localmente con PyYAML sin error.
- `actionlint` 1.7.7: ejecutado sobre `.github/workflows/ci.yml`; sin errores de sintaxis ni expresiones.
- Comprobaciones estructurales: publicador requiere los cuatro gates, excluye PR, restringe `packages: write`, usa SHA completo y no contiene `continue-on-error`; aprobadas.
- Pruebas backend: `npm test`, 7 archivos y 24 pruebas aprobados.
- Pruebas frontend: `npm test`, 11 archivos y 53 pruebas aprobados.
- Build frontend: `npm run build`, completado correctamente.
- Auditoría backend: `npm audit --audit-level=high`, cero vulnerabilidades.
- Auditoría frontend: `npm audit --audit-level=high`, cinco vulnerabilidades moderadas reportadas y ninguna de nivel high; el comando pasó el umbral configurado.
- Compose: PyYAML confirmó servicios, health check, volumen SQLite y uso de `IMAGE_TAG`; Nginx conserva los destinos `/api/` y `/health`. Es una revisión estática, no equivale a `docker compose config` ni a levantar contenedores.
- `git diff --check`: aprobado.
- Docker/Compose no están instalados; no se ejecutaron build ni smoke test reales de contenedores localmente.

## Validaciones pendientes

- Ejecutar `docker compose config` y smoke test con Docker Engine y Compose instalados; esta estación no dispone de `docker`.
- Confirmar en GitHub Actions el resultado real de contenedores y publicación GHCR tras subir esta rama y abrir/actualizar el PR. No se hizo push ni merge en esta etapa.
- Confirmar en GitHub que el runner aplica el workflow; `actionlint` pasó localmente, pero no sustituye la ejecución de Actions.

## Puntos de integración con QA (Rodo)

- **Lint backend/frontend:** agregar los comandos que defina Rodo como pasos en `backend-ci` y `frontend-ci`, inmediatamente después de `npm ci` y antes de `npm test`. Para que bloqueen publicación, deben permanecer en esos jobs requeridos por `publish-images`.
- **SAST:** agregar el comando o acción aprobada por Rodo como paso del job `security-gate`, después del checkout y configuración necesaria, antes de finalizar ese job. `publish-images` ya requiere `security-gate`.
- **Cobertura:** cuando Rodo defina comando y umbral, incorporar la generación/verificación en los jobs backend/frontend junto a las pruebas; mantener el job como requisito de publicación.
- No se añadieron comandos de lint, SAST o cobertura porque todavía no están definidos por QA.

## Limitaciones

- No hay Docker instalado en esta estación; no se pudo construir ni levantar contenedores localmente ni ejecutar `docker compose config`. La validación estática de Compose no prueba su ejecución.
- La publicación remota y los tags de GHCR no pueden verificarse sin ejecutar el workflow en GitHub. No se realizó push ni merge.
- No se eligió ni configuró un proveedor de alojamiento externo.
- Las actions conservan referencias mayores (`@v4`, `@v3`, etc.) existentes/estándar del proyecto; no se fijaron hashes de commit en esta etapa.
