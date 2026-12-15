# Bitácora de Prompts, Decisiones Técnicas e Iteraciones (`docs/prompts-log.md`)

Registro honesto de problemas reales, correcciones aplicadas y reglas incorporadas al Kit de Contexto (`AGENTS.md`, `docs/dominio.md`, `docs/api.md`) durante la construcción del MVP de la Plataforma Educativa IDS.

---

## Iteración 1 — Incompatibilidad nativa de `better-sqlite3@11` con Node.js v26
- **Contexto / Prompt**: Inicializar `backend/package.json` con el stack de referencia (`better-sqlite3@^11.10.0`, Express, Vitest, Supertest) e instalar dependencias en Windows.
- **Qué falló**: `npm install` falló al compilar `better-sqlite3@11.10.0` con MSBuild (`error C2039: "GetPrototype": no es un miembro de "v8::Object"` y `"GetIsolate": no es un miembro de "v8::Context"`), ya que el entorno local ejecuta Node `v26.15.0`.
- **Corrección y regla añadida**: Se consultó el tag `latest` en npm (`13.2.0`), se actualizó `better-sqlite3` a `^13.2.0` y se verificó con `SELECT 1`. Se fijó Node 22 LTS en Docker y GitHub Actions (`ci.yml`, `docker.yml`) para máxima estabilidad de binarios precompilados.

---

## Iteración 2 — Vulnerabilidades críticas en `npm audit` heredadas de `vitest@3`
- **Contexto / Prompt**: Verificar dependencias del backend contra el futuro Security Gate (`npm audit --audit-level=high`).
- **Qué falló**: `vitest@3.1.4` trajo 3 vulnerabilidades (2 críticas en `tinypool <= 2.1.1` y 1 moderada en `@vitest/mocker`), lo cual haría fallar el pipeline de CI.
- **Corrección y regla añadida**: Se actualizó `vitest` a `^5.1.2` en `backend` y `frontend`, logrando `0` vulnerabilidades de severidad `high` o `critical` en ambos módulos. Se mantuvo el comando `npm audit --audit-level=high` documentado explícitamente en `AGENTS.md` y ejecutado en `.github/workflows/ci.yml`.

---

## Iteración 3 — Fuga de separación de capas (acceso directo a `obtenerDb()` en `services/`)
- **Contexto / Prompt**: Implementar los módulos M2 (`calificacionService.js`) y M3 (`portalFamiliarService.js`) respetando la separación estricta de capas.
- **Qué falló**: En la primera escritura, `portalFamiliarService.js` ejecutó consultas `SELECT` directas vía `obtenerDb()` para asistencia/licencias y `calificacionService.js` abrió `db.transaction()` directamente en el servicio.
- **Corrección y regla añadida**: Se extrajeron todas las consultas y transacciones a `backend/src/models/estudianteModel.js` y `backend/src/models/calificacionModel.js`, dejando la capa `services/` 100 % pura (sin SQL ni `req`/`res`). Se reforzó la verificación de esta regla antes de cada commit de módulo.

---

## Iteración 4 — Advertencia de sintaxis ESM en `backend/vitest.config.js`
- **Contexto / Prompt**: Configurar Vitest para ejecutar pruebas en entorno Node en el backend CommonJS.
- **Qué falló**: Al usar `import { defineConfig } from 'vitest/config'` dentro de un paquete sin `"type": "module"`, Vitest 5 emitió advertencia de configuración ESM en archivo CommonJS.
- **Corrección y regla añadida**: Se reescribió `backend/vitest.config.js` con `module.exports = { ... }`, eliminando la advertencia y dejando la salida de pruebas completamente limpia.

---

## Iteración 5 — Regla TDD `IT-04`: duplicación de autorizaciones temporales de retiro
- **Contexto / Prompt**: Aplicar el ciclo estricto Red–Green–Refactor (`.opencode/commands/tdd.md`) para la regla `IT-04` (permiso temporal de retiro válido por el día actual).
- **Qué falló (Fase Red)**: La primera versión de `regenciaService.solicitarRetiroTemporal` permitió insertar dos autorizaciones pendientes para el mismo estudiante y CI en la misma fecha (`201 Created` en lugar de `409 Conflict`).
- **Corrección y regla añadida (Fase Green)**: Se escribió primero la prueba `backend/tests/tddRetiroTemporal.test.js` confirmando el fallo (`201 != 409`), luego se agregó `buscarRetiroTemporalActivoMismoDia` en `regenciaModel.js` y la validación `409 RETIRO_TEMPORAL_DUPLICADO` en `regenciaService.js`. Se documentó en `docs/qa-plan.md`.

---

## Iteración 6 — Migración de autenticación segura a cookies `HttpOnly` y eliminación de jerga `OTP`
- **Contexto / Prompt**: Endurecer autenticación frente a la demo educativa de referencia (que guardaba JWT en `localStorage`) y aplicar la mejora de usabilidad `IT-01` para adultos mayores.
- **Qué falló / riesgo detectado**: Guardar el JWT en `localStorage` expone la sesión a XSS, y usar la sigla `"OTP"` confundió a apoderados mayores en la simulación de usabilidad (`SIM-06`).
- **Corrección y regla añadida**: Se implementó emisión de JWT corto (`30m`) exclusivamente en cookie `HttpOnly` + `SameSite=Lax` con tabla `tokens_revocados` (`jti`), se renombró la interfaz a *"Código de 6 números enviado a tu celular"* (verificado en `frontend/tests/LoginView.test.js`) y se añadió la sección `## Guardrails de Seguridad` a `AGENTS.md`.
