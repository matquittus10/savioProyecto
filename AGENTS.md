# AGENTS.md — Reglas del Proyecto Plataforma Educativa Institucional IDS (savioProyecto)

Plataforma Web Progresiva (PWA) liviana, accesible e inclusiva para el seguimiento académico continuo, comunicación colegio–familia y gestión escolar del **Nivel Secundario del Instituto Domingo Savio (La Paz, Bolivia)**, complementaria al sistema oficial SIE del Ministerio de Educación.

## Stack y Arquitectura
- **Backend**: Node.js + Express + SQLite (`better-sqlite3`) en `backend/src/`.
- **Frontend**: Vue 3 + Vite + Pinia + Vue Router + Axios en `frontend/src/`.
- **Tests**: Vitest + Supertest (`backend/tests/`, `frontend/tests/`).
- **Contenedores y CI/CD**: Docker (`docker/`, `docker-compose.yml`) + GitHub Actions (`.github/workflows/ci.yml`, `.github/workflows/docker.yml`).

## Estructura Obligatoria (Separación de Capas)
- `backend/src/db/`: conexión SQLite, esquema/migraciones y semilla con datos ficticios (`seed.js`).
- `backend/src/models/`: únicamente consultas SQL parametrizadas (sin lógica HTTP ni reglas complejas).
- `backend/src/services/`: lógica de negocio pura (**prohibido** recibir `req` o `res` de Express).
- `backend/src/controllers/` y `backend/src/routes/`: manejo HTTP, validación de entrada y enrutamiento.
- `backend/src/middleware/`: autenticación JWT (cookie HttpOnly), autorización por rol (RBAC), validación anti-IDOR, rate limiting, cabeceras seguras (`helmet`) y manejo centralizado de errores.
- `backend/src/utils/`: constantes de dominio, validadores puros, sanitizadores y helpers CSV/horarios.

## Reglas de Código Limpio (Obligatorias)
- Funciones pequeñas con responsabilidad única (SRP).
- **Prohibido usar números mágicos**: declarar constantes con nombres descriptivos en `backend/src/utils/constantes.js` (ej. `MAX_SER = 5`, `MAX_SABER = 45`, `NOTA_MINIMA_APROBACION = 51`, `UMBRAL_ATRASOS_CITACION = 3`).
- Evitar condicionales negativas complejas; usar variables booleanas con prefijo claro (`esValido`, `tienePermiso`, `estaActivo`, `puedeRetirar`).
- **Prohibido mezclar SQL dentro de `controllers/` o `routes/`**.
- Toda la interfaz de usuario, etiquetas y mensajes visibles deben estar **100 % en español claro**, evitando siglas técnicas innecesarias para familias (usar *"Código de 6 números enviado a tu celular"* en lugar de *"OTP"*).

## Reglas Inmutables del Dominio (Ley N.° 548 y Normativa Boliviana)
- **Cero datos reales de menores**: las semillas y pruebas utilizan exclusivamente datos ficticios (mocks).
- **Prohibición absoluta de rankings públicos**: ningún endpoint ni vista puede exponer promedios grupales, posiciones o comparativas entre estudiantes.
- **Dimensiones bolivianas**: Ser (`0..5`), Saber (`0..45`), Hacer (`0..40`), Decidir (`0..5`) y Autoevaluación (`0..5`), total sobre `100`, alerta interna si `< 51`, etiqueta pedagógica `En proceso / recuperable` en parciales.
- **Padrón RUDE único**: la exportación consolidada para SIE excluye estrictamente estudiantes retirados para evitar desfases de filas.
- **Reglamento de asistencia**: ingreso `07:30`, tolerancia `07:40`, llegada `> 08:00` sin justificativo registra falta a 2 primeros períodos, al `3.°` atraso mensual se genera citación automática.
- **Licencias médicas**: al registrarse por Regencia o Secretaría, son visibles el mismo día para todos los docentes del curso.
- **Resguardo horario docente**: mensajes enviados por familias fuera de la ventana laboral del docente se encolan silenciosamente sin exponer teléfonos personales.

## Documentación de Referencia
- Antes de implementar o modificar endpoints o reglas, leer `docs/dominio.md` y `docs/api.md`.
- Consultar `docs/qa-plan.md`, `docs/security-plan.md` y `docs/operaciones.md` para pruebas, hardening y despliegue.
- Ante ambigüedad en los requisitos, preguntar antes de asumir.

## Comandos de Verificación
- Backend tests: `cd backend && npm test`
- Frontend tests: `cd frontend && npm test`
- Frontend build: `cd frontend && npm run build`
- Auditoría de dependencias: `cd backend && npm audit --audit-level=high` y `cd frontend && npm audit --audit-level=high`

## Guardrails de Seguridad (Obligatorios en toda modificación futura)
1. **Nunca almacenar JWT en `localStorage` ni `sessionStorage`**: el token de sesión viaja exclusivamente en cookie `HttpOnly` (`savio_token`) con `SameSite=Lax` y `Secure` en producción; el cierre de sesión debe revocar el `jti`.
2. **Validación anti-IDOR obligatoria**: todo endpoint que reciba `estudianteId`, `cursoId`, `comunicadoId` o `mensajeId` debe validar la pertenencia del usuario autenticado (vínculo `apoderado_estudiante`, coincidencia de `estudiante.usuario_id` o `asignaciones_docente`), devolviendo `403 Forbidden` y registrando el evento en `audit_logs`.
3. **RBAC explícito por ruta**: toda nueva ruta en `backend/src/routes/` debe declararse tras `autenticar` y especificar `requerirRoles(...)`. El historial disciplinario solo es accesible por `regente` y `director`.
4. **Cero SQL dinámico concatenado y cero XSS sin sanitizar**: usar exclusivamente placeholders `?` de `better-sqlite3` dentro de `backend/src/models/` y sanitizar todo texto libre en `services/` con `sanitizarTexto` (y `escaparCeldaCsv` en exportaciones).
5. **Rate limiting y cabeceras defensivas**: mantener `helmet()` global y `crearRateLimitAuth()` en todo endpoint de autenticación o recuperación.
6. **Protección de privacidad (Ley N.° 548)**: nunca exponer `password_hash`, teléfonos personales docentes ni métricas de ranking comparativo entre menores. Nunca versionar archivos `.env` ni secretos reales.

