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
- **Ingreso familiar simulado.** Solo el valor literal `DEMO_MOSTRAR_CODIGO=true` permite devolver `codigoDemo` a las familias autorizadas de la semilla, también en producción. Verificar la variable ausente, valores distintos, caducidad, uso único, cuentas nuevas y teléfonos reasignados. La prueba de recuperación obtiene el código exclusivamente de SQLite en memoria. La respuesta y la interfaz siempre lo ocultan.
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

---

## 6. Guía desde cero: Qué hacen las pruebas del proyecto y cómo se conectan con CI/CD

### 6.1 ¿Para qué sirven las pruebas automatizadas?
Una prueba automatizada es un pequeño script que simula usar la aplicación (llamando a una función o haciendo peticiones HTTP como si fuera el navegador) y **comprueba automáticamente** que el resultado sea el esperado.
- **Sin pruebas automatizadas**: cada vez que alguien cambia una línea de código, tendría que abrir el navegador y probar manualmente los 6 roles, las notas, las asistencias, los permisos y la seguridad.
- **Con pruebas automatizadas**: ejecutando `npm test`, **Vitest** verifica en segundos que nada de lo que ya funcionaba se haya roto (*regresión*). En el backend se usa además **Supertest** para simular peticiones HTTP reales (`GET`, `POST`, `PATCH`) contra una base de datos SQLite temporal en RAM (`:memory:`) que se crea y destruye en cada prueba para no ensuciar datos reales.

### 6.2 Inventario detallado de pruebas del Backend (`backend/tests/`)
En el backend existen **7 archivos** (24 casos de prueba):

| Archivo | Tipo | Qué prueba exactamente | Para qué sirve |
|---|---|---|---|
| `validadores.test.js` | Unitaria pura | Topes de dimensiones bolivianas (`Ser 0..5`, `Saber 0..45`, `Hacer 0..40`, `Decidir 0..5`, `Autoevaluación 0..5`), detección de alerta `< 51`, tolerancia de ingreso (`07:40` y falta tras `08:00`), retención fuera de horario laboral docente, validación de teléfonos/CI bolivianos, sanitización XSS y escape CSV. | Garantiza que las fórmulas y reglas del colegio funcionen bien de forma aislada, sin depender de base de datos ni red. |
| `auth.test.js` | Integración API | `GET /health` (`200 OK` con SQLite), ingreso inclusivo de apoderado sin correo (celular + código de 6 números), login institucional, SSO M365 simulado, cierre de sesión con revocación del token (`jti`) y recuperación autónoma de contraseña. | Asegura que las familias sin correo puedan entrar y que nadie pueda seguir usando una sesión después de cerrar sesión. |
| `academico.test.js` | Integración API | Guardado de notas respetando topes y alerta `< 51`, rechazo de puntajes fuera de rango (ej. Saber `50` sobre `45`), importación masiva CSV validando códigos RUDE activos sin sobrescribir si hay errores, y exportación SIE excluyendo estudiantes retirados. | Protege la integridad de las calificaciones y evita desfases de filas al exportar al sistema oficial SIE del Ministerio de Educación. |
| `portalFamiliar.test.js` | Integración API | Selector multihijo para una madre, distinción entre permiso de retiro (`puede_retirar`) y solo consulta para padre separado, acceso de apoderada no parental (abuela), bloqueo IDOR cruzado a otros estudiantes y resumen personal del estudiante sin rankings. | Verifica la privacidad (Ley N.° 548) y evita que se mezclen permisos familiares o se muestren comparativas/rankings entre menores. |
| `regenciaComunicadosGestion.test.js` | Integración API | Asistencia con tolerancia `07:40`, falta `> 08:00`, citación automática al 3.° atraso mensual y botón de deshacer; difusión de licencias médicas a docentes; aprobación de comunicados por Dirección y constancia de lectura; calendario, mensajería encolada fuera de horario sin exponer teléfonos y trámites. | Cubre de extremo a extremo la operación diaria de Regencia, Secretaría, Dirección y comunicación colegio–familia. |
| `tddRetiroTemporal.test.js` | TDD (Integración) | Impide que un tutor de solo consulta solicite retiro temporal (`403`), permite a madre autorizada crearlo, rechaza solicitudes duplicadas el mismo día (`409 Conflict`) y valida que Regencia lo vea al instante. | Demuestra ciclo TDD para una regla crítica de seguridad física en portería/regencia (entrega de menores). |
| `security.test.js` | Seguridad (AppSec) | `SE-01` (JWT expirado/manipulado -> `401`), `SE-02` (bloqueo IDOR/RBAC -> `403` + registro en `audit_logs`), `SE-03` (rechazo/sanitización SQLi y XSS sin `500`), `SE-04` (cabeceras `helmet`, cookies `HttpOnly`/`SameSite=Lax` y rate limiting `429`). | Comprueba automáticamente que los controles de ciberseguridad realmente bloquean ataques comunes. |

### 6.3 Inventario detallado de pruebas del Frontend (`frontend/tests/`)
En el frontend existen **11 archivos** ejecutados con **Vitest + `jsdom`** (simula el navegador sin abrir Chrome) y mocks de Axios (simula respuestas del servidor):

| Archivo | Qué prueba exactamente | Para qué sirve |
|---|---|---|
| `LoginView.test.js` | Aviso académico, código familiar de 6 números, verificación previa a la navegación a `/apoderado`, limpieza al cambiar de modo y recuperación sin código visible. | Comprueba que la interfaz explica la simulación sin anunciar un envío al celular. |
| `AppNavigation.test.js` | Navegación global y cierre de sesión (limpieza de estado local y aviso si el servidor no confirma el logout). | Evita que queden datos de sesión visibles en pantalla tras salir. |
| `DashboardComponents.test.js` | Componentes compartidos de paneles: encabezado con identidad/fecha, indicadores accesibles, distinción visual entre guardado local y confirmado por API, estados de carga/vacío/error y persistencia de pestaña activa en la URL. | Garantiza consistencia visual y mensajes claros al usuario (especialmente cuando falla internet). |
| `stores.test.js` | `authStore` (autenticación sin guardar JWT en `localStorage`) y `uiStore` (activación y persistencia del *Modo ahorro de datos*). | Verifica las reglas de seguridad de sesión en navegador y accesibilidad de bajo consumo de datos. |
| `borradorLocal.test.js` | Cálculo local del total sobre `100`, validación de topes de dimensiones y resguardo/recuperación de borradores en `localStorage` ante cortes de Wi-Fi. | Evita que los docentes pierdan notas cargadas si se corta la conexión en el aula. |
| `ApoderadoView.test.js` | Saludo por nombre, cambio entre hijos, habilitación de retiro temporal solo si `puedeRetirar=true`, constancia de lectura de comunicados y manejo de errores. | Valida la experiencia completa de madres/padres/tutores en su portal. |
| `EstudianteView.test.js` | Resumen personal con curso y RUDE, calificaciones por dimensiones con etiqueta no punitiva, guías livianas, licencias y aislamiento sin rankings. | Comprueba la vista del estudiante cumpliendo la prohibición de rankings. |
| `DocenteView.test.js` | Listado de asignaciones, edición de dimensiones con borrador local, previsualización e importación de CSV con errores del servidor, bandeja/horario y publicación de eventos/guías. | Protege el flujo principal de trabajo del profesorado. |
| `RegenteView.test.js` | Búsqueda en directorio con debounce y control de respuestas desordenadas, registro de asistencia con hora editable y deshacer, licencias e historial confidencial. | Asegura que Regencia pueda operar rápido en puerta sin mezclar resultados de búsquedas. |
| `SecretariaView.test.js` | Resumen de trámites y validaciones pendientes, actualización de trámites, validación de contactos/retiros, comunicados oficiales y consulta de riesgo SIE. | Verifica las tareas administrativas de Secretaría sin romper métricas si una fuente falla. |
| `DirectorView.test.js` | Panel de inicio con conteos, aprobación o devolución de comunicados con comentario, reporte de constancia de lectura y seguimiento preventivo interno sin rankings. | Valida la supervisión de Dirección sobre comunicados y riesgo académico. |

### 6.4 Cómo se conecta todo con Construcción, Pipeline (CI/CD) y Docker
- **Construcción (*Build*)**:
  - En el frontend (`npm run build`), **Vite** transforma el código Vue/JS/CSS en archivos estáticos optimizados (`frontend/dist/`) listos para servirse rápido en navegadores y celulares.
  - En Docker ([docker/backend.Dockerfile](file:///c:/Users/usuario/Desktop/proyectoIngenieria/savioProyecto/docker/backend.Dockerfile) y [docker/frontend.Dockerfile](file:///c:/Users/usuario/Desktop/proyectoIngenieria/savioProyecto/docker/frontend.Dockerfile)), se empaqueta la aplicación dentro de **contenedores** (cajas aisladas que ya traen Node.js o Nginx y las dependencias exactas, para que funcione idéntico en cualquier servidor).
- **Pipeline (`.github/workflows/ci.yml` y `docker.yml`)**:
  - Aunque las pruebas existan en tu PC, nadie garantiza que todos los integrantes las corran antes de subir cambios. El pipeline de **GitHub Actions** automatiza en un servidor limpio de GitHub, en cada `push` o `pull request`:
    1. Instalar dependencias desde cero (`npm ci`).
    2. Correr todas las pruebas de backend y frontend (`npm test`).
    3. Comprobar la construcción (`npm run build` y construcción de imágenes Docker en `docker.yml`).
    4. Ejecutar controles de calidad/seguridad (`security-gate`).
  - Actualmente `docker.yml` publica las imágenes resultantes en **GitHub Container Registry (`ghcr.io`)**. Para completar el **despliegue continuo (CD)** hacia un entorno público, faltaría conectar el paso final hacia un proveedor (Render, Railway, Fly.io o una VM con Docker) que descargue esas imágenes y las levante en línea.

