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

---

## 4. Guía desde cero: ¿Para qué sirven los análisis y pruebas de seguridad del proyecto?

### 4.1 ¿Qué es el análisis de seguridad y por qué importa aquí?
En un sistema escolar con datos de menores de edad (protegidos por la **Ley N.° 548**), no basta con que la aplicación "funcione cuando el usuario hace todo bien". El análisis y las pruebas de seguridad sirven para comprobar que **la aplicación resiste cuando alguien intenta abusar de ella**, ya sea un atacante externo o un usuario curioso cambiando URLs o parámetros.

### 4.2 Análisis de seguridad que YA existen en el proyecto
El proyecto combina **dos capas** automáticas de verificación de seguridad:

1. **Pruebas dinámicas de seguridad en el backend (`backend/tests/security.test.js`)**  
   Simulan ataques reales contra la API y verifican que el servidor los bloquee:
   - **`SE-01` (Sesión falsa o caducada)**: envía tokens JWT expirados o firmados con otra clave y exige respuesta `401 Unauthorized`. Sirve para impedir que alguien falsifique su identidad.
   - **`SE-02` (Acceso a datos de otros — IDOR y RBAC)**:
     - Una apoderada (abuela de otro alumno) intenta pedir `/api/portal/estudiantes/1/resumen` -> debe recibir `403 Forbidden`.
     - Un estudiante intenta ver las notas de un compañero -> `403 Forbidden`.
     - Una apoderada intenta abrir historial disciplinario (`/api/regencia/disciplina/3`) o un docente intenta exportar el padrón SIE (`/api/academico/exportar-sie`) -> `403 Forbidden`.
     - Además verifica que los 4 intentos bloqueados queden grabados en la tabla `audit_logs` para dejar rastro.
   - **`SE-03` (Inyección SQL y XSS)**:
     - Envía `' OR '1'='1` en login y `DROP TABLE estudiantes` en el buscador para confirmar que las consultas parametrizadas de `better-sqlite3` impiden romper o leer la base de datos.
     - Envía `<script>alert(1)</script>` e `<img src=x onerror=alert(1)>` al crear un comunicado y verifica que `sanitizarTexto` los neutralice sin provocar errores `500`.
   - **`SE-04` (Defensas de navegador y fuerza bruta)**:
     - Revisa que `helmet` agregue cabeceras protectoras (`x-content-type-options: nosniff`, `x-frame-options`).
     - Comprueba que la cookie de sesión sea `HttpOnly` y `SameSite=Lax` (el JavaScript del navegador no puede leerla si hubiera un XSS, protegiendo el JWT).
     - Envía 27 intentos seguidos de contraseña incorrecta a `/api/auth/login` para comprobar que el limitador de velocidad responde `429 Too Many Requests` y frena ataques de fuerza bruta.

2. **Análisis automático de seguridad en el Pipeline (`.github/workflows/ci.yml`, job `security-gate`)**  
   Se ejecuta en GitHub Actions en cada `push` o `pull request` y bloquea el avance si detecta:
   - **Archivos `.env` versionados**: revisa con `git ls-files` que nadie haya subido por error archivos `.env` con contraseñas o secretos reales (solo permite `.env.example`).
   - **Secretos hardcodeados en código fuente**: escanea `backend/src` y `frontend/src` buscando patrones como claves AWS (`AKIA...`), claves privadas (`BEGIN RSA PRIVATE KEY`) o tokens de GitHub (`ghp_...`).
   - **Auditoría de dependencias (`npm audit --audit-level=high`)**: revisa todas las librerías instaladas en `backend` y `frontend` contra la base de datos de vulnerabilidades conocidas de npm para alertar si alguna librería tiene fallos graves (`high` o `critical`).

### 4.3 Mejoras pendientes (análisis estático SAST / Linter)
Lo que actualmente **no** está configurado todavía en `package.json` ni en `ci.yml` (y puede añadirse como siguiente paso) es:
- Un **linter** (como **ESLint**) para detectar malas prácticas de estilo y errores comunes de forma estática sin ejecutar el código.
- Una herramienta **SAST** dedicada (como **Semgrep**, **CodeQL** o **SonarCloud**) que analice todo el código fuente buscando patrones sutiles de vulnerabilidades más allá de los tests y del `grep` de secretos.
