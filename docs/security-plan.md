# Plan de Seguridad Informática y Auditoría AppSec — `savioProyecto`

Evaluación basada en **OWASP API Security Top 10 (2023)** y el marco normativo de la **Ley N.° 548 (Código Niña, Niño y Adolescente de Bolivia)** y Art. 130 CPE.

---

## 1. Matriz de Riesgos (Auditoría AppSec)

| ID | Vulnerabilidad (OWASP / Ley 548) | Archivo / Componente | Prob. / Impacto | Escenario de ataque | Mitigación implementada |
|---|---|---|---|---|---|
| `SEC-01` | **API1:2023 — Broken Object Level Authorization (IDOR)** | `portalFamiliarService.js`, `regenciaService.js`, `gestionService.js`, `comunicadoService.js` | Alta / Crítico | Un apoderado o estudiante altera `:estudianteId` en `/api/portal/estudiantes/:id/resumen` o `/api/gestion/tramites` para leer calificaciones o datos de otro menor. | Verificación obligatoria en servicio contra `apoderado_estudiante` o `estudiante.usuario_id`; bloqueo con `403 Forbidden` y registro en `audit_logs`. |
| `SEC-02` | **API5:2023 — Broken Function Level Authorization (RBAC)** | `authMiddleware.js`, `calificacionRoutes.js`, `regenciaRoutes.js` | Media / Alto | Un apoderado, estudiante o docente intenta invocar `GET /api/regencia/disciplina/:id` (historial confidencial) o `GET /api/academico/exportar-sie`. | Middleware `requerirRoles(...)` en cada endpoint sensible + auditoría `DENEGADO_RBAC`. |
| `SEC-03` | **API2:2023 — Broken Authentication / Robo de JWT en localStorage** | `authController.js`, `authMiddleware.js`, `authService.js` | Alta / Alto | Ataque XSS o acceso compartido a navegador roba un JWT guardado en `localStorage` o reutiliza un token tras cerrar sesión. | JWT de expiración corta (`30m`) almacenado en cookie **`HttpOnly`**, **`SameSite=Lax`**, **`Secure`** (producción) + tabla `tokens_revocados` (`jti`) al hacer `logout`. |
| `SEC-04` | **API4:2023 — Fuerza Bruta en Login y Código de 6 dígitos** | `rateLimitMiddleware.js`, `authRoutes.js` | Alta / Medio | Un atacante prueba miles de combinaciones contra `/api/auth/login` o `/api/auth/codigo/verificar` para adivinar contraseñas o códigos de 6 dígitos. | Rate limiting (`express-rate-limit`: máx. 25 intentos por ventana de 15 min) + invalidación de códigos previos y expiración estricta de 5 minutos. |
| `SEC-05` | **Inyección SQL, XSS Almacenado y CSV Formula Injection** | `models/*.js`, `sanitizador.js`, `calificacionService.js` | Media / Crítico | Envío de `' OR '1'='1` en login/búsqueda, `<script>alert(1)</script>` en comunicados/trámites o `=CMD\|calc` en nombres exportados al CSV del SIE. | 100 % consultas SQL parametrizadas con `better-sqlite3`, sanitización de etiquetas peligrosas/eventos inline en `sanitizarTexto` y prefijo seguro `escaparCeldaCsv`. |
| `SEC-06` | **API3:2023 — Exposición Excesiva de Datos Sensibles (Ley 548 / Privacidad Docente)** | `portalFamiliarService.js`, `gestionModel.js`, `authService.js` | Media / Alto | Filtración de teléfonos personales de docentes en mensajería, exposición de `password_hash` o generación de rankings comparativos entre menores. | Proyecciones explícitas en SQL (nunca `SELECT *` con `password_hash` ni `telefono` en horarios docentes), cero endpoints/campos de rankings públicos y distinción estricta `puede_retirar`. |
| `SEC-07` | **Gestión Insegura de Secretos y Dependencias Vulnerables** | `.gitignore`, `.env.example`, `.github/workflows/ci.yml` | Media / Alto | Commit accidental de `.env` con `JWT_SECRET` o despliegue con paquetes npm con vulnerabilidades críticas. | `.env` excluido en `.gitignore`, `.env.example` sin secretos reales y **Security Gate** en CI con `npm audit --audit-level=high` + escaneo de secretos. |

---

## 2. Controles de Hardening Implementados (4 sobre la base de MedApp)
1. **Control Anti-IDOR y RBAC con Auditoría Persistente**: Validación estricta de pertenencia de familia/estudiante/asignación docente en servicios y middleware, con registro de todo intento bloqueado (`403`) en `audit_logs`.
2. **Cookies `HttpOnly` + `SameSite=Lax` + `Secure` + Expiración Corta + Revocación**: Ningún token JWT se guarda en `localStorage` del navegador; el `logout` revoca el `jti` en SQLite.
3. **Rate Limiting + Cabeceras Seguras (`helmet`)**: Protección de todos los endpoints de autenticación/recuperación (`429 Too Many Requests`) y cabeceras HTTP defensivas (`X-Content-Type-Options`, `X-Frame-Options`, etc.).
4. **Validación y Sanitización Estricta en Backend**: Rechazo o neutralización de XSS, SQLi y fórmulas CSV maliciosas sin generar errores `500`.

---

## 3. Verificación Automatizada (`backend/tests/security.test.js`)
- **`SE-01`**: Verifica `401 Unauthorized` con JWT expirado y JWT manipulado con firma inválida.
- **`SE-02`**: Verifica `403 Forbidden` ante IDOR entre familias, IDOR entre estudiantes, acceso de apoderado a historial disciplinario y acceso docente a exportación SIE, confirmando escritura en `audit_logs`.
- **`SE-03`**: Verifica rechazo/neutralización sin `500` de payloads SQLi (`' OR '1'='1`) y XSS (`<script>alert(1)</script>`, `<img onerror=...>`).
- **`SE-04`**: Verifica cabeceras `helmet`, cookie `HttpOnly` + `SameSite=Lax` y activación de `429 Too Many Requests` en `/api/auth/login`.
