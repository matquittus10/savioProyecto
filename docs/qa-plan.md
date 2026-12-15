# Plan de Control de Calidad (QA) y TDD — `savioProyecto`

## 1. Estrategia y Niveles de Prueba
El proyecto valida su calidad funcional, de rendimiento ligero y de seguridad mediante cuatro niveles automatizados con **Vitest** y **Supertest**:

| Nivel | Ubicación | Alcance | Base de datos / Mocks |
|---|---|---|---|
| **Pruebas Unitarias (Backend)** | `backend/tests/validadores.test.js` | Validadores de dimensiones bolivianas (`5/45/40/5/5`), reglas de atraso (`07:40`/`08:00`), ventana laboral docente, teléfonos/CI, sanitizador XSS y escape CSV. | Sin BD (funciones puras). |
| **Pruebas de Integración API** | `backend/tests/auth.test.js`, `academico.test.js`, `portalFamiliar.test.js`, `regenciaComunicadosGestion.test.js` | Flujos completos HTTP (routes -> controllers -> services -> models -> SQLite) para `RF-01` a `RF-10` y `IT-01` a `IT-05`. | SQLite en memoria (`:memory:`) inicializada y poblada con `seed.js` en `beforeEach` (100 % datos ficticios Ley N.° 548). |
| **Pruebas TDD de Regla Crítica** | `backend/tests/tddRetiroTemporal.test.js` | Ciclo Red–Green–Refactor para `IT-04`: autorización temporal de retiro válida solo por el día, restricción `puede_retirar = true`, rechazo de duplicado `409 Conflict` y visibilidad inmediata en Regencia. | SQLite en memoria (`:memory:`). |
| **Pruebas de Seguridad (AppSec)** | `backend/tests/security.test.js` | `SE-01` (JWT expirado/manipulado -> `401`), `SE-02` (IDOR/RBAC -> `403` + `audit_logs`), `SE-03` (SQLi/XSS sin `500`), `SE-04` (Helmet, cookies `HttpOnly/SameSite`, rate limiting `429`). | SQLite en memoria (`:memory:`). |
| **Pruebas Unitarias y Componentes (Frontend)** | `frontend/tests/` | Store Pinia (`authStore`, `uiStore`), utilidades de autoguardado local offline (`IT-02`) y validación en vivo de planilla docente / modo ahorro de datos (`IT-06`). | `jsdom` + mocks de Axios (`vi.mock`). |

---

## 2. Convenciones de Mocks y Datos Ficticios (Ley N.° 548)
- **Prohibición de datos reales**: Toda la suite utiliza códigos RUDE sintéticos (`807300012026001` a `099`) y personas ficticias alineadas a los *User Personas* del documento de requisitos.
- **Aislamiento de pruebas**: Cada `describe` recrea la instancia SQLite `:memory:` en `beforeEach` y cierra la conexión en `afterEach` para garantizar pruebas deterministas e independientes del orden de ejecución.
- **OTP y SSO simulados**: Con `DEMO_MOSTRAR_CODIGO=true` (solo en desarrollo/test), `/api/auth/codigo/solicitar` devuelve `codigoDemo` para validar el flujo de 3 pasos sin depender de pasarelas SMS pagas.
- **Rate limiting en pruebas**: `DISABLE_RATE_LIMIT=true` durante pruebas funcionales; en `SE-04` se activa explícitamente (`false`) para verificar la respuesta `429 Too Many Requests`.

---

## 3. Cómo Ejecutar las Suites
```bash
# Suite completa del backend (unitarias, integración, TDD y seguridad)
cd backend
npm test

# Suite del frontend y compilación de verificación PWA
cd ../frontend
npm test
npm run build
```

---

## 4. Evidencia de Ciclo TDD (Red → Green → Refactor)
- **Requisito**: Regla de negocio `IT-04` — impedir duplicar autorizaciones temporales de retiro pendientes/aprobadas para el mismo estudiante y CI en la fecha actual (`409 Conflict`), bloqueando además a tutores de solo consulta (`403 Forbidden`).
- **Fase Red**: Se escribió `backend/tests/tddRetiroTemporal.test.js` antes de modificar el servicio. Al ejecutar `npx vitest run tests/tddRetiroTemporal.test.js`, falló con `AssertionError: expected 201 to be 409`.
- **Fase Green**: Se añadió la consulta parametrizada `buscarRetiroTemporalActivoMismoDia` en `backend/src/models/regenciaModel.js` y la validación en `backend/src/services/regenciaService.js`. La suite pasó a verde.
- **Fase Refactor**: Se validó que el servicio no acceda directamente a SQL y mantenga mensajes en español claro y registro en auditoría ante accesos sin permiso de retiro.

---

## 5. Bitácora de Defectos y Hallazgos (Test Log)

| ID | Fase | Descripción del defecto / hallazgo | Causa raíz | Solución aplicada | Estado |
|---|---|---|---|---|---|
| `BUG-01` | Fase 2 | Fallo de compilación nativa de `better-sqlite3@11.10.0` bajo Node `v26.15.0` (`v8::Object::GetPrototype`). | Versión antigua de addon nativo incompatible con ABI V8 de Node 26. | Actualización a `better-sqlite3@^13.2.0` y verificación directa con `SELECT 1`. | Resuelto |
| `BUG-02` | Fase 2 | `npm audit` reportó 3 vulnerabilidades (2 críticas en `tinypool`, 1 moderada en `@vitest/mocker`) heredadas de `vitest@3`. | Dependencias transitivas vulnerables en `vitest@3.1.4`. | Actualización a `vitest@^5.1.2` logrando `0 vulnerabilities` en `npm audit --audit-level=high`. | Resuelto |
| `BUG-03` | Fase 2 | Advertencia de Vite al cargar `backend/vitest.config.js` con sintaxis ESM dentro de proyecto CommonJS. | Uso de `export default` sin `"type": "module"`. | Reescritura a CommonJS (`module.exports`), dejando la salida de Vitest sin advertencias. | Resuelto |
| `BUG-04` | Fase 3 | `calificacionService.js` y `portalFamiliarService.js` invocaban `obtenerDb()` directamente rompiendo la separación estricta de capas. | Acceso directo a SQLite en la capa de servicios. | Extracción de las consultas y transacciones a `calificacionModel.js` y `estudianteModel.js`. | Resuelto |
| `BUG-05` | Fase 5 (TDD) | `POST /api/regencia/retiros-temporales` permitía crear solicitudes duplicadas para la misma persona autorizada en el mismo día (`201` en vez de `409`). | Ausencia de verificación previa de duplicado diario por `(estudiante_id, ci_autorizado, fecha_valida)`. | Implementación de `buscarRetiroTemporalActivoMismoDia` y respuesta `409 RETIRO_TEMPORAL_DUPLICADO`. | Resuelto |
