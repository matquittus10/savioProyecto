# Bitácora de Prompts, Decisiones Técnicas e Iteraciones (`docs/prompts-log.md`)

Registro estructurado y verificable del **Desarrollo Asistido por IA (Prompt-Driven Development)** del proyecto **Plataforma Educativa Institucional IDS (`savioProyecto`)**. Cada entrada documenta el prompt empleado a partir de las historias de usuario y la arquitectura definida, la herramienta de IA utilizada, el resultado obtenido, lo que el equipo aceptó, lo que corrigió y la justificación técnica o normativa.

---

## 1. Enfoque Metodológico: Prompt-Driven Development + Kit de Contexto

Antes de generar código funcional, el equipo estableció un **Kit de Contexto versionado** (commit `b6acae7`) para que todos los asistentes de IA operaran bajo las mismas restricciones de arquitectura, negocio y seguridad:

- **`AGENTS.md`**: arquitectura estricta en capas (`db/` → `models/` → `services/` → `controllers/` → `routes/` → `middleware/` → `utils/`), prohibición de números mágicos, interfaz 100 % en español sin jerga técnica y *Guardrails de Seguridad*.
- **`docs/dominio.md`**: actores, reglas bolivianas (dimensiones `Ser 5 / Saber 45 / Hacer 40 / Decidir 5 / Autoevaluación 5`, mínimo `51`, asistencia `07:30`/`07:40`/`>08:00`, citación al 3.° atraso, Ley N.° 548) y máquinas de estado.
- **`docs/api.md`**: contrato completo de endpoints REST (`M1` a `M6`), roles autorizados y códigos de estado HTTP.
- **`.opencode/commands/tdd.md` y `.opencode/commands/audit-sec.md`**: guías repetibles para aplicar ciclo Red–Green–Refactor y auditoría OWASP API Top 10.

> **Política de privacidad (Ley N.° 548)**: en ningún prompt ni sesión con asistentes de IA se utilizaron datos reales de estudiantes, padres de familia ni credenciales reales; todas las semillas, capturas y pruebas emplean exclusivamente datos ficticios.

---

## 2. Herramientas de IA por Integrante

| Integrante | Usuario Git | Herramientas de IA utilizadas | Áreas principales en el repositorio |
| :--- | :--- | :--- | :--- |
| **Marco Avila** | `matquittus10` | Gemini | Kit de Contexto, backend `M1`–`M6`, frontend PWA inicial, dashboards (Estudiante, Familia, Secretaría, Dirección), pruebas y Docker base |
| **Josue Bernal** | `Josu Bernal` | ChatGPT y Codex | Portada pública institucional, login UX, rediseño de Regencia y componentes compartidos, pipeline CI/CD, Render Free y Quality Gates |
| **Christian Eguino** | `CHED-FREEMAN` | ChatGPT y Codex | Documentación de arquitectura, ampliación de planes QA y AppSec, corrección de pruebas de Regencia y prebuilds de `better-sqlite3` |
| **Rodolfo Vargas** | `rodolforodrigovargas-ux` | Gemini y Codex | Configuración de ESLint, cobertura V8, SAST (Semgrep), hardening de `JWT_SECRET` / `trust proxy` y revisión independiente asistida por IA |
| **Santiago Muñoz** | *(pendiente commit en Git)* | Gemini | Desarrollo asistido por IA, trazabilidad de historias de usuario y consolidación de la bitácora de prompts |

---

## 3. Resumen de Iteraciones Registradas

| ID | Fecha | Integrante | Herramienta | Módulo / Alcance | Tipo de corrección humana |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `P-01` | 2026-12-14 | Marco Avila | Gemini | Base Backend (`M1`) | Compatibilidad nativa `better-sqlite3` en Node 26 / fijación Node 22 LTS |
| `P-02` | 2026-12-14 | Marco Avila | Gemini | QA / Dependencias | Eliminación de vulnerabilidades críticas en `vitest@3` → `vitest@5` |
| `P-03` | 2026-12-14 | Marco Avila | Gemini | Académico y Portal (`M2`–`M3`) | Extracción de SQL y transacciones fuera de `services/` hacia `models/` |
| `P-04` | 2026-12-14 | Marco Avila | Gemini | Testing Backend | Reescritura de `backend/vitest.config.js` a CommonJS limpio |
| `P-05` | 2026-12-14 | Marco Avila | Gemini | Regencia TDD (`IT-04`) | Ciclo Red–Green–Refactor para bloquear retiro temporal duplicado (`409`) |
| `P-06` | 2026-12-14 | Marco Avila | Gemini | Auth y Accesibilidad (`M1`, `IT-01`) | Migración de JWT en `localStorage` a cookie `HttpOnly` + eliminación de sigla `OTP` |
| `P-07` | 2026-12-15 | Josue Bernal | ChatGPT y Codex | Frontend Regencia (`M4`, `IT-03`) | Debounce 300 ms, control de respuestas fuera de orden y selección explícita de licencias |
| `P-08` | 2026-12-15 | Marco Avila | Gemini | Dashboards por Rol (Fase 3) | Eliminación de datos simulados y unificación de accesibilidad sin romper contratos API |
| `P-09` | 2026-12-16 | Christian Eguino / Marco Avila | ChatGPT, Codex y Gemini | Docker, QA y AppSec | `.npmrc` con `ignore-scripts=true` y corrección de fecha local en `RegenteView.test.js` |
| `P-10` | 2026-12-16 | Josue Bernal | ChatGPT y Codex | Pipeline CI/CD y Render | Workflow único con `needs`, SHA completo, permisos mínimos y fix de logs Nginx en Render |
| `P-11` | 2026-12-16 | Rodolfo Vargas | Gemini y Codex | Calidad, SAST y AppSec | Eliminación de fallback literal de `JWT_SECRET` y detección de riesgo en `trust proxy` |
| `P-12` | 2026-12-16 | Santiago Muñoz / Marco Avila | Gemini | Trazabilidad y Bitácora | Estandarización de bitácora completa según criterios de auditoría académica |

---

## 4. Detalle de la Bitácora de Prompts

### `P-01` — Inicialización del núcleo backend y compatibilidad nativa de SQLite
- **Fecha / Integrante**: 2026-12-14 · Marco Avila (`matquittus10`)
- **Historia / Módulo**: `M1` — Núcleo backend y base de datos SQLite (`015f5b6`)
- **Herramienta de IA**: Gemini
- **Prompt usado**: *"Inicializa `backend/package.json` y el esquema SQLite siguiendo `AGENTS.md` y `docs/dominio.md` con Express, `better-sqlite3`, Vitest y Supertest, usando exclusivamente datos ficticios en `seed.js`."*
- **Resultado obtenido**: Estructura completa de `backend/src/db/` (`conexion.js`, `esquema.js`, `seed.js`) y `package.json` con `better-sqlite3@^11.10.0`.
- **Qué se aceptó**: Esquema relacional normalizado, consultas parametrizadas, semilla ficticia conforme a la Ley N.° 548 y separación de archivos en `db/`.
- **Qué se corrigió**: Al ejecutar `npm install` en Windows con Node `v26.15.0`, MSBuild falló al compilar `better-sqlite3@11.10.0` (`error C2039: "GetPrototype"`). Se actualizó a `better-sqlite3@^13.2.0` y se fijó Node 22 LTS en Docker y GitHub Actions.
- **Por qué**: Garantizar reproducibilidad multiplataforma con binarios precompilados estables tanto en desarrollo local como en CI/CD.

---

### `P-02` — Endurecimiento de dependencias frente al Security Gate
- **Fecha / Integrante**: 2026-12-14 · Marco Avila (`matquittus10`)
- **Historia / Módulo**: Infraestructura de pruebas y seguridad (`b9e84a1`, `c38b416`)
- **Herramienta de IA**: Gemini
- **Prompt usado**: *"Configura Vitest y Supertest para pruebas unitarias y de seguridad en `backend/` y `frontend/`, asegurando que `npm audit --audit-level=high` pase en cero vulnerabilidades altas o críticas."*
- **Resultado obtenido**: Configuración funcional de suites de pruebas con `vitest@3.1.4`.
- **Qué se aceptó**: Estructura de tests de integración con Supertest y scripts de ejecución en `package.json`.
- **Qué se corrigió**: `npm audit` reportó 3 vulnerabilidades heredadas de `vitest@3.1.4` (2 críticas en `tinypool <= 2.1.1` y 1 moderada en `@vitest/mocker`). Se actualizó `vitest` a `^5.1.2` en ambos paquetes y se documentó el chequeo obligatorio en `AGENTS.md` y `.github/workflows/ci.yml`.
- **Por qué**: Evitar que el pipeline de seguridad falle o acepte dependencias críticas conocidas en el entorno de pruebas.

---

### `P-03` — Separación estricta de capas en módulos Académico (`M2`) y Portal Familiar (`M3`)
- **Fecha / Integrante**: 2026-12-14 · Marco Avila (`matquittus10`)
- **Historia / Módulo**: `M2`–`M3` (`RF-02`, `RF-03` — Calificaciones por dimensiones, SIE y Portal Familiar · `ebaed4b`)
- **Herramienta de IA**: Gemini
- **Prompt usado**: *"Implementa `calificacionService.js` y `portalFamiliarService.js` respetando `docs/dominio.md`, `docs/api.md` y la separación de capas definida en `AGENTS.md`: dimensiones `Ser 5 / Saber 45 / Hacer 40 / Decidir 5 / Auto 5`, alerta `< 51`, exportación SIE sin retirados y cero rankings."*
- **Resultado obtenido**: Servicios funcionales con cálculos pedagógicos correctos y control anti-IDOR, pero `portalFamiliarService.js` ejecutaba `SELECT` directos con `obtenerDb()` y `calificacionService.js` invocaba `db.transaction()` dentro de `services/`.
- **Qué se aceptó**: Validación de rangos de dimensiones, cálculo del total sobre `100`, etiqueta `En proceso / recuperable`, filtro de estudiantes retirados para SIE y ausencia total de promedios comparativos.
- **Qué se corrigió**: Se extrajeron todas las consultas SQL y transacciones hacia `backend/src/models/estudianteModel.js` y `backend/src/models/calificacionModel.js`, dejando la capa `services/` 100 % pura.
- **Por qué**: Cumplir el principio de responsabilidad única (SRP) y la regla arquitectónica del proyecto que prohíbe SQL fuera de `models/`, facilitando auditorías de inyección SQL y pruebas unitarias.

---

### `P-04` — Limpieza de configuración de Vitest en módulo CommonJS
- **Fecha / Integrante**: 2026-12-14 · Marco Avila (`matquittus10`)
- **Historia / Módulo**: Suite de pruebas Backend (`015f5b6`)
- **Herramienta de IA**: Gemini
- **Prompt usado**: *"Agrega `backend/vitest.config.js` para correr pruebas en entorno Node de forma secuencial sobre SQLite en memoria."*
- **Resultado obtenido**: Archivo de configuración funcional usando sintaxis ESM (`import { defineConfig } from 'vitest/config'`).
- **Qué se aceptó**: Opciones de entorno `node` y configuración de pruebas aisladas.
- **Qué se corrigió**: Se reescribió `backend/vitest.config.js` con `module.exports = { ... }` en lugar de `import/export`.
- **Por qué**: El backend utiliza CommonJS (sin `"type": "module"`), por lo que Vitest 5 emitía advertencias en cada ejecución; la corrección dejó la salida de CI limpia y coherente con el resto del backend.

---

### `P-05` — Aplicación estricta de TDD para permisos temporales de retiro (`IT-04`)
- **Fecha / Integrante**: 2026-12-14 · Marco Avila (`matquittus10`)
- **Historia / Módulo**: `M4` — Regencia y retiros autorizados (`IT-04` · `b9e84a1`)
- **Herramienta de IA**: Gemini
- **Prompt usado**: *"Aplica el protocolo de `.opencode/commands/tdd.md` (Red–Green–Refactor) para la regla `IT-04`: impedir duplicar una autorización temporal de retiro pendiente para el mismo estudiante y CI en la misma fecha, devolviendo `409 Conflict`."*
- **Resultado obtenido**: La primera versión de `regenciaService.solicitarRetiroTemporal` insertaba duplicados devolviendo `201 Created`. El asistente generó primero el test `backend/tests/tddRetiroTemporal.test.js` (fase Red) y luego la validación en modelo y servicio (fase Green).
- **Qué se aceptó**: Prueba automatizada que verifica `409 RETIRO_TEMPORAL_DUPLICADO` y persistencia limpia en SQLite.
- **Qué se corrigió**: Se agregó la consulta dedicada `buscarRetiroTemporalActivoMismoDia` en `backend/src/models/regenciaModel.js` y la validación explícita en `regenciaService.js`, documentando el ciclo completo en `docs/qa-plan.md`.
- **Por qué**: Evitar duplicidad operativa en portería durante la salida escolar y dejar evidencia verificable de TDD real.

---

### `P-06` — Hardening de sesión con cookies `HttpOnly` y lenguaje inclusivo (`IT-01`)
- **Fecha / Integrante**: 2026-12-14 · Marco Avila (`matquittus10`)
- **Historia / Módulo**: `M1` — Acceso inclusivo y seguridad OWASP (`015f5b6`, `fc8385a`, `b9e84a1`)
- **Herramienta de IA**: Gemini
- **Prompt usado**: *"Implementa la autenticación multirol (familias sin correo obligatorio + personal institucional) y la vista `LoginView.vue` asegurando protección contra XSS/CSRF y usabilidad para adultos mayores (`IT-01`)."*
- **Resultado obtenido**: Flujo inicial funcional, pero con patrón estándar de demostraciones que guardaba el JWT en `localStorage` y mostraba la sigla `"OTP"` en pantalla.
- **Qué se aceptó**: Flujo diferenciado por tipo de actor (CI/celular para familias, usuario/contraseña y SSO simulado para personal) y validación en backend.
- **Qué se corrigió**: Se migró el token JWT (`30m`) exclusivamente a cookie `HttpOnly` (`savio_token`) con `SameSite=Lax` y tabla `tokens_revocados` (`jti`) para cierre de sesión efectivo; se reemplazó toda mención a `"OTP"` por *"Código de 6 números enviado a tu celular"* (verificado en `frontend/tests/LoginView.test.js`) y se fijó como regla permanente en `AGENTS.md`.
- **Por qué**: Eliminar el vector de robo de sesión vía XSS (`localStorage`) y remover barreras de comprensión para abuelos o apoderados no familiarizados con jerga tecnológica.

---

### `P-07` — Rediseño UX de Regencia y corrección de race-conditions en búsqueda y licencias
- **Fecha / Integrante**: 2026-12-15 · Josue Bernal (`Josu Bernal`)
- **Historia / Módulo**: `M4` — Regencia Rápida (`IT-03` · `89cf311`, `54a2adb`, `CORRECCIONES_REGENCIA.md`)
- **Herramienta de IA**: ChatGPT y Codex
- **Prompt usado**: *"Rediseña el dashboard de Regencia introduciendo componentes compartidos (`DashboardAsyncState`, cabecera y tabs accesibles) y corrige dos fallos reproducibles en `RegenteView.vue`: el parpadeo al escribir en la búsqueda y el guardado accidental de licencias sobre el primer estudiante sin selección explícita, sin alterar el contrato `GET /regencia/directorio`."*
- **Resultado obtenido**: Rediseño completo con componentes reutilizables, buscador con debounce de 300 ms, control incremental de peticiones y selector explícito de coincidencias para licencias, respaldado por pruebas en `frontend/tests/RegenteView.test.js`.
- **Qué se aceptó**: Preservación intacta de rutas y contrato backend, control de orden de respuestas asíncronas, botón de guardado bloqueado sin selección válida y pruebas de componente.
- **Qué se corrigió**: Se ajustó el estado de carga para que ocurra dentro de la zona de resultados sin desmontar la lista ni romper el foco del input, pausando acciones de asistencia solo mientras una consulta está pendiente.
- **Por qué**: Prevenir el error grave de registrar una licencia médica al estudiante equivocado en horas pico de portería y garantizar uso fluido con una mano (`IT-03`).

---

### `P-08` — Auditoría y rediseño de dashboards por rol sin simulación de datos
- **Fecha / Integrante**: 2026-12-15 · Marco Avila (`matquittus10`)
- **Historia / Módulo**: `M2`, `M3`, `M5`, `M6` — Dashboards Estudiante, Familia, Secretaría y Dirección (`AUDITORIA_FASE_3_DASHBOARDS.md`, `f31b744`–`94303e4`)
- **Herramienta de IA**: Gemini
- **Prompt usado**: *"Primero audita estáticamente las 6 vistas por rol contra `docs/dominio.md` y `docs/api.md` sin inventar datos ni endpoints; luego rediseña `EstudianteView`, `ApoderadoView`, `SecretariaView` y `DirectorView` con bienvenida contextual, estados uniformes, accesibilidad WCAG AA y pruebas unitarias por dashboard."*
- **Resultado obtenido**: Documento de auditoría (`AUDITORIA_FASE_3_DASHBOARDS.md`) y rediseño secuencial de las cuatro vistas con sus respectivas suites de pruebas (`94303e4`).
- **Qué se aceptó**: Reorganización orientada a tareas prioritarias por rol (pendientes primero en Dirección y Secretaría; selector multihijo y resumen semanal en Familia; avance propio sin comparativas en Estudiante) y unificación visual.
- **Qué se corrigió**: Se eliminaron elementos visuales simulados que no tenían respaldo en API (`31680de`), se restauró el enlace *"Volver al inicio"* en login (`0aa4422`) y se añadieron pruebas específicas para los cuatro paneles.
- **Por qué**: Mantener honestidad funcional estricta respecto al contrato REST y asegurar coherencia UX y accesibilidad en todos los perfiles.

---

### `P-09` — Estabilización de instalación nativa, pruebas sensibles a zona horaria y planes QA/AppSec
- **Fecha / Integrante**: 2026-12-15 / 2026-12-16 · Marco Avila (`matquittus10`) y Christian Eguino (`CHED-FREEMAN`)
- **Historia / Módulo**: QA, AppSec y reproducibilidad local/Docker (`a417cc4`, `c8b84fa`, `7fb5855`, `e8a55f4`)
- **Herramienta de IA**: ChatGPT y Codex (Christian Eguino) · Gemini (Marco Avila)
- **Prompt usado**: *"Resuelve el fallo de compilación innecesaria de `better-sqlite3` al instalar dependencias, corrige el test de licencias en `RegenteView.test.js` que falla según la fecha del entorno y detalla la evidencia de pruebas, seguridad y CI/CD en `docs/qa-plan.md` y `docs/security-plan.md`."*
- **Resultado obtenido**: Archivo `backend/.npmrc` y Dockerfile ajustados para omitir scripts de compilación y usar prebuilds, actualización del test con fecha local dinámica y ampliación formal de ambos planes técnicos.
- **Qué se aceptó**: Uso de `ignore-scripts=true` acotado para prebuilds, cálculo dinámico de fecha local en `RegenteView.test.js` y documentación detallada de controles QA/OWASP.
- **Qué se corrigió**: Se reemplazó la fecha fija hardcodeada en la prueba de licencias de Regencia por la fecha local actual calculada en tiempo de ejecución.
- **Por qué**: Evitar tests frágiles (*flaky tests*) que se rompen al cambiar de día o zona horaria (UTC vs. `America/La_Paz` `-04:00`) y garantizar builds reproducibles sin depender de herramientas de compilación C++.

---

### `P-10` — Consolidación del pipeline CI/CD, smoke test real y despliegue en Render Free
- **Fecha / Integrante**: 2026-12-16 · Josue Bernal (`Josu Bernal`)
- **Historia / Módulo**: CI/CD, Docker y despliegue (`feat/ci-cd-deployment`: `21f0651`, `c3d34f6`, `d1482a6`, `7cab652`)
- **Herramienta de IA**: ChatGPT y Codex
- **Prompt usado**: *"Consolida CI y publicación Docker en un solo workflow con `needs` en `.github/workflows/ci.yml`, agrega smoke test real con Compose verificando `/health` antes de publicar en GHCR con SHA completo y permisos mínimos, prepara el despliegue gratuito en Render e integra ESLint, cobertura y Semgrep como quality gates sin ocultar fallos con `continue-on-error`."*
- **Resultado obtenido**: Workflow unificado en `.github/workflows/ci.yml`, entrypoint y plantilla Nginx para Render, documentación en `docs/PROMPTS_CICD.md` y `PARTE_VII_CICD_DESPLIEGUE.md`, y validación con `actionlint` 1.7.7.
- **Qué se aceptó**: Encadenamiento estricto con `needs`, JWT efímero solo para el smoke test en Actions, publicación condicionada a aprobación de todos los gates y documentación operativa.
- **Qué se corrigió**: (1) Se corrigió `metadata-action` especificando `format=long` para obtener el SHA completo; (2) se redujo `packages: write` exclusivamente al job `publish-images` y se forzó que los tags Git también pasen los gates; (3) se corrigieron los descriptores de logging de Nginx en `docker/render-entrypoint.js` (`c3d34f6`) para evitar fallos en Render.
- **Por qué**: Aplicar principio de mínimo privilegio en CI/CD, garantizar trazabilidad exacta entre commit validado e imagen publicada y asegurar estabilidad en producción gratuita.

---

### `P-11` — Quality Gates estáticos, hardening de `JWT_SECRET` y revisión independiente con IA
- **Fecha / Integrante**: 2026-12-16 · Rodolfo Vargas (`rodolforodrigovargas-ux`)
- **Historia / Módulo**: Calidad de código y seguridad avanzada (`feat/quality-security`: `d5e9907`, `9fb4008`, `3a01f0b`)
- **Herramienta de IA**: Gemini y Codex
- **Prompt usado**: *"Configura ESLint, cobertura V8 y reglas Semgrep (`.semgrep.yml`) en backend y frontend, elimina cualquier secreto JWT por defecto en `authMiddleware.js` añadiendo la prueba `SE-06` y ejecuta una revisión independiente asistida por IA sobre la rama `feat/quality-security` documentando hallazgos reales sin auto-aplicar parches silenciosos."*
- **Resultado obtenido**: Configuraciones de linting/cobertura/SAST, eliminación del fallback literal de `JWT_SECRET`, prueba de fallo controlado ante ausencia de secreto (`security.test.js`) e informe de hallazgos `docs/REVISION_PR_IA.md` (`REV-01` a `REV-03`).
- **Qué se aceptó**: Obligatoriedad estricta de `JWT_SECRET` en entorno, suite de 26 tests backend + 53 frontend pasando y separación entre hallazgos automáticos y decisión humana.
- **Qué se corrigió**: Se dejó explícitamente abierta para decisión humana del responsable la revisión de `trust proxy` con 2 saltos frente a `X-Forwarded-For` (`REV-01`), la clave del rate limiter (`REV-02`) y la política `max-warnings=0` de ESLint (`REV-03`), evitando aceptar cambios ciegamente.
- **Por qué**: Demostrar criterio crítico humano frente a la salida de la IA, eliminando secretos inseguros por defecto y manteniendo trazabilidad de riesgos residuales.

---

### `P-12` — Estandarización de la bitácora de prompts y matriz de comprensión del equipo
- **Fecha / Integrante**: 2026-12-16 · Santiago Muñoz y Marco Avila
- **Historia / Módulo**: Documentación de Prompt-Driven Development (`docs/prompts-log.md`)
- **Herramienta de IA**: Gemini
- **Prompt usado**: *"Actualiza `docs/prompts-log.md` incorporando las iteraciones de todas las fases del proyecto (MVP, rediseño UX, QA/AppSec y CI/CD) con los campos completos: herramienta, prompt usado, resultado obtenido, qué se aceptó, qué se corrigió y por qué, alineado al historial real de Git."*
- **Resultado obtenido**: Consolidación de 12 iteraciones verificables con trazabilidad directa a commits, pruebas y documentos de auditoría del repositorio.
- **Qué se aceptó**: Estructura auditable por ID (`P-01`–`P-12`), vinculación directa con requisitos (`RF`/`IT`) y registro explícito de correcciones humanas.
- **Qué se corrigió**: Se contrastó cada entrada contra `git log --all` y las bitácoras auxiliares (`docs/PROMPTS_CICD.md`, `CORRECCIONES_REGENCIA.md`, `docs/REVISION_PR_IA.md`) para no incluir afirmaciones no verificables en el repositorio.
- **Por qué**: Garantizar transparencia total durante la defensa técnica y demostrar que cada decisión generada con apoyo de IA fue validada y comprendida por el equipo.
