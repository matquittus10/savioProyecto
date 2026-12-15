# Auditoría técnica integral del MVP — Plataforma Educativa IDS

**Fecha de inspección:** 14 de diciembre de 2026  
**Alcance:** inspección estática de archivos versionados y documentación del repositorio. No se inició la aplicación, no se ejecutaron pruebas ni mediciones y no se modificó código.  
**Estado Git observado al inicio:** `backend/package-lock.json` y `frontend/package-lock.json` ya aparecían modificados; estos cambios preexistentes se conservaron.

## Criterio de evidencia

- **Comprobado:** observado directamente en archivos del repositorio.
- **Documentado:** afirmado por la documentación del proyecto; no equivale por sí solo a una verificación operativa.
- **Inferencia:** conclusión razonable basada en código estático, pendiente de validación en ejecución.
- **No verificable:** requiere ejecutar flujos, mediciones, revisar infraestructura externa o disponer de requisitos completos que no están en el repositorio.

La revisión no incluyó `node_modules`, `.git`, artefactos compilados ni archivos de entorno. No se inspeccionaron valores de secretos. El informe evita incluir credenciales de demostración presentes en algunos documentos.

## 1. Resumen ejecutivo

El repositorio contiene un MVP monolítico por capas: frontend Vue 3 servido como SPA, API REST Express y persistencia SQLite con `better-sqlite3`. Se distinguen rutas, controladores, servicios, modelos y utilidades en backend; el frontend reúne seis vistas privadas por rol, un router, stores Pinia y una hoja CSS global. La aplicación usa cookies HttpOnly para la sesión y valida permisos de objeto en varios servicios sensibles. La documentación de dominio y API es extensa y define flujos por rol, dimensiones de evaluación y reglas escolares.

La interfaz observable en código es principalmente un portal funcional de acceso y tableros, no un sitio institucional de presentación: `/` redirige a `/login`, no hay página pública de bienvenida, imágenes institucionales ni navegación pública con secciones. Los tableros contienen numerosas funciones y formularios, pero la revisión estática no permite afirmar que todos los recorridos estén libres de errores en ejecución. Hay vistas extensas con estilos en línea y componentes específicos de rol, sin carpeta de componentes reutilizables.

Hallazgos prioritarios para cualquier preparación posterior del rediseño:

1. **Riesgo de configuración de sesión:** `backend/src/middleware/authMiddleware.js` contiene un secreto JWT fijo de reserva si falta `JWT_SECRET`. El despliegue debe impedir iniciar con esa reserva; es un asunto de seguridad independiente del rediseño.
2. **Integraciones simuladas:** SSO M365 se resuelve contra datos locales sin flujo de identidad externo; el código OTP se genera y, fuera de producción, puede devolverse en la API como código demo. No se observó proveedor de SMS/correo ni integración SIE real.
3. **PWA y trabajo sin conexión limitados:** el service worker hace fallback de recursos de navegación estáticos, omite `/api/`, y las notas guardadas localmente usan `localStorage`. No se pudo demostrar sincronización automática al recuperar conectividad ni cumplimiento del límite de 1 MB/4 s en 3G.
4. **Accesibilidad visual por comprobar:** la tipografía base es 16 px, pero hay textos secundarios menores; controles suelen medir 40–44 px (aunque regencia declara 48 px), no hay reglas `@media` observadas y no hay auditoría de contraste WCAG AA.
5. **Confidencialidad en avisos:** el esquema registra lecturas por usuario, mientras el dominio documenta una constancia única por familia/comunicado. Hay diferencia de modelo que debe aclararse antes de modificar dicha experiencia.

Las afirmaciones sobre cobertura de requisitos, seguridad y rendimiento se limitan a evidencia estática. No se ejecutaron suites ni auditorías dinámicas. El proyecto parece un MVP con lógica real en varios módulos, no únicamente un prototipo visual, aunque la operación de servicios externos y algunos casos de uso no está implementada o no se puede verificar.

## 2. Tecnologías y stack

| Área | Evidencia comprobada | Observación |
|---|---|---|
| Lenguajes | JavaScript; plantillas Vue SFC; CSS; SQL embebido; JSON y YAML de configuración | Backend usa CommonJS (`require`); frontend usa módulos ES. |
| Frontend | Vue `3.5`, Vite `6`, Vue Router `4`, Pinia `3`, Axios | Versiones declaradas en `frontend/package.json`; no se verificó instalación/build. |
| Backend | Node.js, Express `4`, `better-sqlite3`, `jsonwebtoken`, `bcryptjs`, `cookie-parser`, `cors`, `helmet`, `express-rate-limit`, `dotenv` | Dependencias declaradas en `backend/package.json`. |
| Persistencia | SQLite con esquema SQL en `backend/src/db/schema.js`; semilla en `backend/src/db/seed.js` | Conexión y creación en `backend/src/db/connection.js`. No se ejecutó ni abrió la BD. |
| Gestor | npm; existen `package.json` y `package-lock.json` separados | Dos proyectos npm, backend y frontend. Los lockfiles ya tenían cambios antes de esta auditoría. |
| Construcción y ejecución | Vite (`dev`, `build`, `preview`); Node (`start`, `dev`, `seed`); Docker Compose | Declarados en manifests y `docker-compose.yml`; no se ejecutaron. |
| Estilos | CSS propio en `frontend/src/assets/styles.css`, variables CSS y estilos en línea en vistas | No se detectó framework CSS ni biblioteca de componentes. |
| Navegación/estado | Vue Router y Pinia | Una ruta por rol y un store de autenticación y otro de interfaz. |
| Autenticación | JWT en cookie `savio_token` HttpOnly/SameSite Lax; revocación de `jti`; alternativa Bearer aceptada por middleware | El controlador establece `Secure` al estar en producción o configurarse; el middleware también acepta encabezado Authorization. |
| Integraciones | Proxy Vite `/api`, Nginx/Docker descritos en configuración; simulación local SSO M365 y OTP | No se identificó SDK OAuth/MSAL, proveedor de SMS ni cliente de SIE. |
| PWA | `manifest.webmanifest`, `sw.js`, registro de service worker en producción | Instalabilidad se prepara; no se probaron criterios de instalación ni rendimiento. |

## 3. Estructura del proyecto

Árbol simplificado de elementos funcionales observados (se omiten dependencias y artefactos):

```text
.
├── backend/
│   ├── src/
│   │   ├── app.js, server.js
│   │   ├── controllers/     # adaptación HTTP
│   │   ├── db/              # conexión, esquema y semilla
│   │   ├── middleware/      # auth, rate limit y errores
│   │   ├── models/          # consultas SQLite
│   │   ├── routes/          # endpoints Express
│   │   ├── services/        # reglas y casos de uso
│   │   └── utils/           # constantes, validadores, sanitizador, errores
│   └── tests/               # suites Vitest/Supertest declaradas
├── frontend/
│   ├── public/              # service worker y manifest
│   ├── src/
│   │   ├── assets/styles.css
│   │   ├── router/, services/, stores/, utils/
│   │   ├── views/            # login y seis tableros por rol
│   │   ├── App.vue, main.js
│   └── tests/
├── docker/                  # Dockerfiles y configuración Nginx
├── docs/                    # dominio, API, QA, seguridad, operaciones
├── docker-compose.yml
└── README.md
```

Entradas: `backend/src/server.js` inicializa entorno, DB y semilla antes de escuchar; `backend/src/app.js` configura middleware y monta routers; `frontend/index.html` carga `frontend/src/main.js`, que monta Vue, Pinia y router. No se observan directorios separados de componentes compartidos ni de páginas públicas. Las vistas específicas están en `frontend/src/views/`; recursos visuales hallados son CSS, iconos implícitos del navegador y archivos PWA, sin imágenes de marca dentro de `frontend/public` o `frontend/src/assets`.

## 4. Arquitectura implementada

### Comprobado

- Backend Express con routers montados en `/api/auth`, `/api/academico`, `/api/portal`, `/api/regencia`, `/api/comunicados` y `/api/gestion`; `/health` está fuera de `/api` (`backend/src/app.js`).
- Separación por rutas → controladores → servicios → modelos → SQLite. Ejemplos: `calificacionRoutes.js` → `calificacionController.js` → `calificacionService.js` → `calificacionModel.js`; los servicios también consultan modelos de estudiante y auditoría.
- `helmet`, CORS con credenciales, límite JSON de 512 KB, `cookie-parser`, 404 y middleware central de errores se configuran en `backend/src/app.js`.
- La autenticación verifica JWT, revocación en SQLite y estado activo de la cuenta (`authMiddleware.js`). `requerirRoles` registra denegaciones RBAC en `audit_logs`.
- Las rutas de negocio protegidas aplican `autenticar` y roles de forma explícita, ya sea ruta por ruta o con `router.use(autenticar)` seguido de guards.
- Vue Router restaura sesión mediante `/auth/me`, limita páginas por rol y redirige a login o al tablero propio (`frontend/src/router/index.js`). Es protección de navegación cliente; la autorización efectiva debe seguir estando en API.
- El frontend usa Axios con `withCredentials: true`; no hay almacenamiento JWT en `localStorage`/`sessionStorage`. `localStorage` sí contiene preferencias y borradores de notas.
- Los errores de negocio `AppError` se traducen a JSON español; errores inesperados responden mensaje genérico (`errorMiddleware.js`).

### Parcial o documentado, no demostrado en su totalidad

- Anti-IDOR aparece en servicios de portal, cambios de contacto, retiro temporal, trámites, mensajes, calendario y comunicados, con comprobación de vínculo/asignación y registros auditables en varios caminos. La inspección focalizada no constituye prueba exhaustiva de cada identificador de ruta o de cada combinación de roles.
- La API admite JWT Bearer además de cookie pese a que el contrato presenta cookie como mecanismo principal. Es una alternativa documentada para clientes técnicos/pruebas y amplía los lugares donde un cliente puede gestionar un token.
- La arquitectura conceptual incluye permisos docentes asesores para historial disciplinario en `docs/dominio.md`, pero la ruta observada limita ese historial a `regente` y `director`; la condición conceptual de docente asesor no está expuesta en esa ruta.
- El servicio de calendario, guías, mensajes y trámites está implementado en `gestionService.js`/`gestionModel.js`; la operación de avisos externos (SMS, push o correo) no se encontró.

### Flujo representativo

El navegador llama con Axios a `/api/...`; Vite reenvía a Express en desarrollo y Docker define proxy de Nginx. Express ejecuta autenticación/RBAC, controlador valida y delega; el servicio aplica reglas, validaciones y auditoría; el modelo ejecuta SQL parametrizado contra SQLite. La ruta de producción concreta depende de Nginx y variables de entorno; no se desplegó para comprobarlo.

## 5. Mapa de páginas y rutas

`frontend/src/router/index.js` define rutas estáticas. La ruta `/` redirige a `/login`. No se encontró página pública independiente ni rutas para administración como rol separado. Todas las rutas de tableros requieren sesión y rol exacto.

| Clasificación | Nombre / ruta | Archivo | Función visible principal | Acceso / estado estático |
|---|---|---|---|---|
| Pública | `/` | router | Redirección a login | Pública solo como redirección; sin bienvenida. |
| Autenticación | `/login` | `frontend/src/views/LoginView.vue` | Login institucional, flujo de código familiar, SSO simulado y recuperación | Pública; llamadas API presentes. OTP/SMS y SSO externo no demostrados. |
| Familia/apoderado | `/apoderado` | `ApoderadoView.vue` | Representados, resumen/notas, asistencia, comunicados, trámites/retiros, cambios de teléfono, mensajes y calendario | `apoderado`; vista y llamadas API implementadas estáticamente. |
| Estudiante | `/estudiante` | `EstudianteView.vue` | Notas propias, asistencia/licencias y guías/calendario | `estudiante`; vista implementada; datos dependen API. |
| Docente | `/docente` | `DocenteView.vue` | Planilla, edición/importación CSV, calendario/guías, horario y respuestas | `docente`; funcionalidad API presente. |
| Regencia | `/regente` | `RegenteView.vue` | Resumen diario, asistencia, deshacer, licencias, directorio e historial | `regente`; funcionalidad API presente. |
| Secretaría | `/secretaria` | `SecretariaView.vue` | Gestión de avisos, calendario, trámites y solicitudes según vista | `secretaria`; funcionalidad API presente. |
| Dirección | `/director` | `DirectorView.vue` | Aprobación de comunicados, reportes de lectura y riesgo académico | `director`; funcionalidad API presente. |
| Administración | — | — | No existe rol/vista/ruta `admin` diferenciada | No implementado como actor independiente. |

Los formularios usan tabs locales dentro de vistas en vez de subrutas; por ello la URL no representa la sección activa. No se encontró navegación pública del sitio ni footer institucional separado; `App.vue` muestra encabezado global y nota ética común.

## 6. Auditoría visual y UX/UI

### Página de entrada

`/` envía al login. `LoginView.vue` ofrece accesos diferenciados para familia y personal, y un acceso SSO rotulado como simulado. La identidad se comunica mediante nombre institucional y paleta verde en el layout global, pero no hay portada, logotipo/imagen observada, secciones informativas con scroll, presentación de servicios, enlaces públicos ni footer de contacto. Por lo tanto, no se percibe como sitio institucional público terminado; funciona como entrada a la aplicación.

### Sistema visual existente

- `styles.css` concentra variables de color, fondo, superficies, bordes, tarjetas, badges, formularios, tablas, botones, alertas, grillas y estado offline.
- Paleta principalmente verde, crema, blanco, ámbar y rojo de error; tipografía del sistema. Es una base coherente y ligera.
- Los tableros comparten clases pero no componentes Vue compartidos; cada vista implementa su propia estructura y etiquetas.
- Se observan estilos en línea frecuentes para tamaños, márgenes y colores dentro de `.vue`, lo que duplica decisiones visuales y dificulta un cambio global.
- Los tableros agrupan muchas tareas en pestañas; en particular el portal familiar concentra cinco áreas. No se observó navegación persistente entre secciones fuera de esa vista.
- No hay biblioteca de modales o componente de confirmación reutilizable visible en la estructura; confirmaciones, errores y estados dependen de alertas/toast y textos de cada pantalla.
- `App.vue` presenta toast global con `aria-live`; tablas usan wrapper horizontal; el modo ahorro oculta elementos con clase `.ocultar-en-ahorro`, pero su impacto funcional no es evaluado aquí.

### Accesibilidad, responsive y contenido

- Base de `html/body` en 16 px y formularios de 1 rem; varios textos secundarios bajan a 0.78–0.95 rem. No se satisface de forma uniforme el mínimo visual móvil de 16 px solicitado.
- Botones generales y tabs tienen `min-height: 44px`; campos, 44px; entrada de notas, 40px. Solo botones táctiles de Regencia declaran 48px y separación 12px. El objetivo mínimo de 48x48 no se cumple uniformemente según CSS estático.
- Existe `:focus-visible` de 3px en campos/botones; no se inspeccionó foco por teclado de todas las interacciones ni semántica completa de labels/errores.
- No se encontraron reglas `@media`. Las grillas `auto-fit/minmax`, flex-wrap y tablas con overflow ofrecen adaptación parcial, pero no sustituyen una revisión real en móvil/tablet.
- No se midió contraste WCAG AA. La paleta parece usar tonos oscuros sobre claros en varios elementos; botones con verde/ámbar requieren comprobación formal, especialmente texto pequeño y estados.
- No se encontraron imágenes pesadas ni gráficos; esto favorece sencillez, pero también deja la identidad visual y guía contextual poco desarrolladas.
- Las etiquetas principales y mensajes del UI inspeccionado están en español claro, aunque aparecen términos de producto como SSO y siglas académicas en algunas etiquetas.

### Estados y elementos incompletos detectables

Hay alertas, badges y contadores; el código usa `cargando` en auth store, pero no se observó un patrón visual global uniforme de carga/vacío/error para todas las vistas. Varias llamadas asíncronas se realizan al montar vistas y dependen de API; la inspección no confirmó que todas capturen errores y ofrezcan recuperación coherente. No se detectó contenido ilustrativo, marca gráfica ni microcopy de bienvenida.

## 7. Inventario de funcionalidades y estado del MVP

La clasificación indica lo que puede inferirse de la presencia de UI, rutas y lógica estática, no el resultado real de una ejecución.

| Funcionalidad | Evidencia | Estado estático |
|---|---|---|
| Login institucional/password | `authRoutes`, `authService`, `LoginView` | Implementada; operatividad integral no ejecutada. |
| Código de 6 dígitos para apoderados | generación/validación local, expiración, rate limit; demo-code expuesto en desarrollo | Parcial: flujo local implementado; envío real al celular no encontrado. |
| Recuperación de acceso | endpoint y UI; OTP local | Parcial: requiere canal de entrega real para operar fuera de demo. |
| SSO Microsoft 365 | servicio busca correo local y emite JWT; ruta identificada como simulada | Simulación, no federación de identidad externa. |
| Roles/RBAC | middleware y guards en routers | Implementados en la capa API estática; revisión dinámica pendiente. |
| Portal familiar multihijo y permisos | lista de representados, selector hijo, servicio de resumen y vínculo `puede_retirar` | Implementado estáticamente; multitutor depende de relaciones en datos. |
| Notas por dimensiones y alertas | validadores, servicio, modelo, planilla docente y portal | Implementado; importación CSV lógica valida filas antes de aplicar. No ejecutado. |
| Borrador/autoguardado de notas | `frontend/src/utils/borradorLocal.js`, uso en `DocenteView.vue` | Implementado localmente con `localStorage`; no equivale a sincronización offline API. |
| Exportación SIE | endpoint CSV y filtro de activos en servicio/modelo | Generación CSV implementada; integración directa con SIE no observada. |
| Asistencia/atrasos/citación | servicio de regencia, modelo y UI con hora y ventana deshacer | Implementación estática amplia; reglas deben validarse en ejecución y zona horaria. |
| Licencias médicas | API y tablas; vistas Regencia/Docente/Familia | Implementada en backend/UI; difusión/notificación push no observada, consulta bajo demanda. |
| Comunicados y aprobación | endpoints, máquina de estados y vistas Secretaría/Dirección/Familia | Implementado; lectura se persiste por usuario (ver observación de modelo). |
| Calendario | endpoints CRUD/consulta y UI en vistas | Implementado estáticamente; no se observó sincronización con calendario externo. |
| Guías | registros con `contenido_texto`, UI de descarga en vista estudiante | Parcial: no se encontró almacenamiento/servicio de archivos; en código la guía tiene contenido de texto y metadatos. |
| Trámites | solicitud y transición de estados; vistas Familia/Secretaría | Implementado en API/UI; aviso externo al cambiar estado no observado. |
| Directorio de autorizados | servicio y endpoint de búsqueda | Implementado en backend/UI de Regencia; no se midió tiempo de búsqueda `<5s`. |
| Mensajería/citas | tablas, ventana laboral y estado encolado | Implementación local estática; no se observó worker que entregue mensajes en `notificarDesde` ni notificación externa. |
| Funcionalidades administrativas | no hay rol/ruta admin diferenciada | No implementada como área independiente. |
| Pagos QR/SIAT | dominio difiere RF-11 a fase 2; no hay ruta/modelo observado | No implementada en el MVP observado. |

## 8. Modelo de datos e integraciones

### Persistencia y entidades

`backend/src/db/schema.js` declara tablas SQLite para `usuarios`, `codigos_acceso`, `tokens_revocados`, `cursos`, `materias`, `asignaciones_docente`, `horarios_docente`, `estudiantes`, `apoderado_estudiante`, `autorizados_retiro`, `retiros_temporales`, `cambios_contacto`, `calificaciones`, `asistencia`, `citaciones`, `licencias_medicas`, `historial_disciplinario`, `comunicados`, `lecturas_comunicado`, `calendario_eventos`, `guias_academicas`, `mensajes_citas`, `tramites` y `audit_logs`. Hay claves foráneas, restricciones `CHECK`, índices y unicidad para notas por estudiante/materia/trimestre y lectura por comunicado/usuario.

Las relaciones principales son: estudiantes a curso y usuario opcional; apoderados a estudiantes mediante tabla de vínculo con parentesco y permiso de retiro; docentes a cursos/materias por asignación; notas/asistencia/licencias/eventos/mensajes ligados a estudiante/curso; usuarios asociados a cambios, comunicados, lecturas y auditoría. La semilla está en `backend/src/db/seed.js` y la documentación la describe como ficticia. No se examinó base persistida.

### API e integraciones

Prefijo `/api`: autenticación (`auth`), académicos y exportación (`academico`), portal (`portal`), Regencia (`regencia`), comunicados (`comunicados`), gestión (`gestion`). Endpoint de salud `/health`. Consultas SQL pertenecen a `backend/src/models/` y usan `better-sqlite3`.

- **Microsoft 365:** SSO expresamente simulado; no se identificó validación de tokens de Microsoft ni biblioteca de identidad.
- **OTP:** códigos de seis dígitos en DB, vida útil según constantes, uso único; envío a celular no está conectado. El código demo se devuelve a clientes si el entorno no es `production` y `DEMO_MOSTRAR_CODIGO` no es `false`.
- **Notificaciones:** no se observó gateway de SMS, correo, web push ni cola externa. Mensajes guardan `notificar_desde`, pero un proceso de entrega programada no quedó verificado en las rutas/código inspeccionados.
- **SIE:** CSV compatible se genera localmente; integración directa/importación a servicio Ministerio no observada.
- **Archivos:** las guías guardan metadatos y contenido de texto; no se encontró almacenamiento de objetos o descarga de archivos en backend.

### Diferencia de modelo por aclarar

La norma de dominio pide constancia por familia/comunicado y `docs/api.md` habla de lectura una vez por familia. El esquema impone unicidad `(comunicado_id, usuario_id)` y las consultas/reportes se hacen por usuario. La aplicación parece registrar lectura individual por cuenta; el criterio de consolidación familiar no queda demostrado.

## 9. Seguridad y privacidad

### Controles comprobados estáticamente

- JWT firmado; cookie HttpOnly, SameSite Lax, Secure en producción; expiración default 30 minutos; logout revoca `jti` en tabla. No se almacena JWT en los stores del navegador.
- `helmet()` global; rate limiter en login, SSO, solicitud/verificación de código y recuperación.
- Rutas de roles sensibles contienen `requerirRoles`; historial disciplinario restringido a Regencia y Dirección en API.
- Servicios consultados verifican vínculo familiar o asignación docente antes de exponer/alterar determinados recursos; auditoría se registra en bloqueos y eventos sensibles.
- SQL se ubica en modelos y el esquema usa placeholders/consultas preparadas en los módulos revisados. Servicios invocan `sanitizarTexto`; exportación usa `escaparCeldaCsv`.
- Perfiles públicos construidos por proyección; la consulta de contraseña con hash está separada en el modelo de usuario. El contrato de respuesta no retorna `password_hash`.
- Datos demo se describen como ficticios en `docs/dominio.md`; no se expusieron secretos ni archivos `.env` en esta revisión.

### Riesgos y límites

1. **Secreto JWT de reserva fijo:** `obtenerSecretoJwt()` retorna un secreto de desarrollo predeterminado cuando `JWT_SECRET` falta. Si se despliega por error sin configuración, se conoce de antemano la clave de firma. La inspección documental de Compose muestra un `env_file`, pero no demuestra que el secreto exista/sea validado; es riesgo alto a resolver antes de un entorno real.
2. **OTP y enumeración:** fuera de producción se puede devolver código demo; correcto para demo aislada, inadecuado en cualquier entorno accesible públicamente. El endpoint distingue cuenta inexistente por respuesta 404; rate limit reduce abuso pero no elimina enumeración.
3. **Sesión alternativa Bearer:** el middleware acepta `Authorization: Bearer`, aumentando posibilidad de que clientes guarden el token fuera de cookie; revisar si el contrato de cookie exclusiva debe prevalecer en despliegue público.
4. **Aislamiento integral:** existen controles por servicio, pero el informe no afirma cobertura total de todos los ID ni combinaciones. Es especialmente importante auditar filtros de consultas de mensajes, trámites, cambios y reportes por pertenencia.
5. **Privacidad de datos:** registros contienen RUDE, CI, teléfonos, historial disciplinario, notas y observaciones médicas. Se encontró modelo de auditoría, pero no se verificó retención, cifrado en reposo, política de acceso operativo, backups cifrados ni eliminación de datos.
6. **Protección CSRF:** cookie SameSite Lax y CORS restringido figuran en código; no se encontró middleware/token anti-CSRF explícito. El riesgo depende de origen, métodos y configuración de despliegue y requiere evaluación de seguridad específica.
7. **Demo y semilla:** `server.js` llama a `poblarBaseDeDatos()` al iniciar. El comportamiento de no sobrescribir datos y de producción debe validarse revisando configuración operativa antes de un despliegue con datos reales.
8. **Afirmaciones documentales:** `docs/security-plan.md` describe controles y tests; no se ejecutaron tests ni auditoría dinámica en esta intervención, por lo que el documento no se toma como prueba de que estén pasando actualmente.

No se intentó explotar vulnerabilidades ni se accedió a datos reales.

## 10. Rendimiento y responsividad

- La aplicación carga Vue, Router, Pinia y Axios; no hay librería gráfica o UI pesada declarada. No se analizaron tamaños de bundle porque no se generó `dist` ni se corrió build.
- No hay imágenes locales detectadas en directorios públicos/assets, por tanto no se hallaron imágenes de gran tamaño; no se revisaron recursos remotos no referenciados en código.
- Service worker cachea `/`, `/index.html` y manifest; solicitudes GET a `/api/` se excluyen y en fallo de red se responde con el recurso cacheado o `index.html`. No implementa cache de datos ni sincronización en background.
- `borradorLocal.js` mantiene notas en `localStorage`; esto aporta recuperación local pero almacena información académica en el almacenamiento del navegador y no prueba autoguardado local temporal con expiración/limpieza, ni sincronización posterior.
- No se observaron `loading="lazy"`, división explícita de chunks ni importaciones dinámicas de vistas. El router importa todas las vistas estáticamente; el impacto real no fue medido.
- Grillas adaptables, flex-wrap y overflow horizontal son medidas parciales para pantallas pequeñas. Sin `@media` explícito y sin pruebas visuales móviles, responsividad queda parcialmente sustentada.
- No se inventan cifras de transferencia, tiempo de carga, TTI, Lighthouse ni rendimiento en 3G.

## 11. Matriz de cumplimiento de requisitos

| Requisito | Estado | Evidencia y límite |
|---|---|---|
| RNF-01 PWA ligera, inicial <1 MB, <4 s en 3G, autoguardado local | **Parcialmente cubierto** | Manifest/SW y borrador local están presentes. Tamaño y velocidad no medidos; SW no cachea API. El guardado local existe pero no demuestra sincronización o política temporal completa. |
| RNF-04 Seguridad, RBAC, aislamiento familiar, auditoría y cero rankings | **Parcialmente cubierto** | Guards explícitos, checks anti-IDOR y audit model; el alcance completo requiere tests. No se observan rankings en vistas/API consultadas. Se identificó secreto JWT fallback fijo y mecanismos externos simulados. |
| RNF-06 Español, WCAG AA, tipografía móvil mínima 16 px, navegación sencilla | **Parcialmente cubierto** | Interfaz mayormente español y base 16 px; hay texto menor, objetivos de 40/44 px y contraste sin medir. Tabs concentran secciones y no hay navegación pública. |
| RF-02 Portal familiar multihijo y multitutor | **Cubierto y con evidencia (estática)** | Tabla vínculo, selector de representado y filtros de servicio por apoderado. No se probó en navegador ni con todos los casos de tutoría. |
| RF-03 Comunicados con aprobación y constancia | **Parcialmente cubierto** | Modelo/servicios/UI de aprobación y lectura existen. Diferencia familia vs usuario en unicidad de lecturas; notificaciones externas no observadas. |
| RF-06 Calendario académico | **Cubierto y con evidencia (estática)** | Tabla, rutas de lectura/escritura, reglas de cursos y UI. Sin prueba de ejecución o calendario externo. |
| RF-10 Acceso diferenciado | **Cubierto y con evidencia (estática)** | Pantalla de login por tipo de usuario, rutas Vue por rol y RBAC API. SSO/OTP son simulados/locales y recuperación real depende de canal externo. |

`docs/dominio.md` y `docs/api.md` describen otros requisitos RF-01 a RF-09, IT-01 a IT-06, incluyendo reglas de asistencia, disciplina, citas y trámites. Esta matriz se limita a los requisitos solicitados expresamente en la pauta y no declara conformidad normativa o de operación real.

## 12. Oportunidades de mejora visual (para una futura fase)

Sin implementar ni proponer cambios de negocio:

- Dar identidad pública separada al login mediante bienvenida institucional, información de propósito y accesos claros por actor; actualmente no existe esa página.
- Definir tokens y patrones de UI en CSS para encabezados, superficies, espaciado, alertas, estados vacíos y tablas; `styles.css` ya ofrece un punto de partida.
- Identificar patrones realmente compartidos entre vistas (tabs, encabezados de sección, estado vacío, carga, error, badge, formulario) para evitar duplicación visual futura.
- Reducir dependencias de estilos en línea, concentrando tipografía, márgenes y colores en clases/tokens reutilizables.
- Revisar jerarquía y carga cognitiva de vistas extensas; el portal familiar combina muchas funciones dentro de una ruta y tabs.
- Validar contraste WCAG AA, zoom, foco, lector de pantalla y targets táctiles, especialmente en tablas/notas y formularios.
- Diseñar tabla docente para pantallas estrechas preservando edición; hoy existe scroll horizontal en tablas.
- Incorporar guía de estados vacío, carga, error recuperable, éxito y confirmación de acciones en todos los roles.
- Recursos disponibles: paleta y componentes CSS actuales; no se hallaron recursos gráficos institucionales en assets públicos.

Estas son áreas observadas, no una especificación de rediseño ni aprobación para cambios.

## 13. Riesgos técnicos del rediseño

- Vistas Vue contienen lógica de negocio de interfaz junto con marcado y estilos; una sustitución estructural puede romper llamadas, bindings, cálculos, filtros, temporizadores o acciones.
- `DocenteView.vue` incluye validación y borradores de notas, importación, horario y comunicaciones; conservar las reglas de nota y accesos API.
- `RegenteView.vue` contiene temporizador de cinco segundos para deshacer y formularios disciplinarios/licencias; no cambiar semántica por motivos visuales.
- `ApoderadoView.vue` integra selección de hijo, permiso de retiro, confirmación de lectura, trámites, mensajería y calendario; las relaciones por estudiante son sensibles a anti-IDOR.
- Router, stores y cliente API gestionan sesión, cookies y navegación por rol; modificaciones pueden degradar seguridad aunque la pantalla parezca correcta.
- Los borradores de calificaciones en `localStorage` son datos sensibles y su forma de guardar/restaurar debe permanecer compatible hasta decidir una política de almacenamiento.
- Acciones de comunicados, asistencia, notas, trámites y retiros modifican registros reales en SQLite en entornos con DB persistente; separar claramente ajustes visuales de cambios de payload/flujo.
- El flujo OTP/SSO es de demo; cambiar el texto visual no lo convierte en integración real.

## 14. Archivos y componentes que deberían protegerse

Protección funcional sugerida durante el futuro rediseño; no implica que estos archivos sean inmodificables.

| Área sensible | Archivos | Qué conservar/validar |
|---|---|---|
| Autenticación y sesión | `backend/src/services/authService.js`, `backend/src/controllers/authController.js`, `backend/src/middleware/authMiddleware.js`, `backend/src/routes/authRoutes.js`, `frontend/src/stores/authStore.js`, `frontend/src/router/index.js` | Cookies, expiración/revocación, rutas por rol, flujos de código y límites de seguridad. Revisar el secreto JWT fallback aparte. |
| Reglas académicas | `backend/src/services/calificacionService.js`, `backend/src/utils/validadores.js`, `backend/src/models/calificacionModel.js`, `frontend/src/views/DocenteView.vue`, `frontend/src/utils/borradorLocal.js` | Dimensiones, topes, recuperación, importación atómica, filtro retirados, cálculo y recuperación de borradores. |
| Aislamiento familiar | `backend/src/services/portalFamiliarService.js`, `backend/src/services/gestionService.js`, `backend/src/services/regenciaService.js`, `backend/src/services/comunicadoService.js`, `backend/src/models/estudianteModel.js` | Vínculo usuario-estudiante, puede retirar, verificación anti-IDOR y auditoría. |
| Reglas de Regencia | `backend/src/services/regenciaService.js`, `backend/src/utils/constantes.js`, `frontend/src/views/RegenteView.vue` | Tiempos, citaciones, reversión de asistencia, licencias e historial disciplinario restringido. |
| Comunicados y lectura | `backend/src/services/comunicadoService.js`, `backend/src/models/comunicadoModel.js`, `backend/src/db/schema.js`, `frontend/src/views/SecretariaView.vue`, `DirectorView.vue`, `ApoderadoView.vue` | Estados/aprobación, objetivo de curso, registro de lectura; resolver modelo por familia vs usuario antes de rediseñar reportes. |
| Integración API | `frontend/src/services/api.js`, `backend/src/app.js`, `backend/src/routes/` | Base URL, credenciales de cookie, contratos, roles y compatibilidad de payloads. |
| UI compartida | `frontend/src/App.vue`, `frontend/src/assets/styles.css`, vistas `frontend/src/views/*.vue` | Encabezado, feedback global, focus, estilos base y dependencias de clases CSS existentes. |
| Datos y operación | `backend/src/db/schema.js`, `seed.js`, `connection.js`, `backend/src/server.js`, `docker-compose.yml` | No alterar esquema/datos, semillas ni arranque como parte de un rediseño puramente visual. |

## 15. Recomendaciones y orden sugerido de intervención

1. **Resolver decisiones de seguridad y producto antes de diseñar:** eliminar dependencia del secreto JWT de reserva en entornos desplegados; decidir mecanismo real de OTP/SSO; precisar si los comunicados registran lectura por tutor, estudiante o familia; documentar procesamiento/entrega de mensajes encolados.
2. **Acordar alcance visual:** decidir si el objetivo incluye una portada pública. No existe en el MVP actual; no debe tratarse como un componente ya disponible.
3. **Inventariar contratos y comportamiento de cada rol:** registrar entradas, estados, errores, permisos y datos que ve cada tablero para definir límites de cambios visuales.
4. **Establecer sistema visual y accesibilidad medible:** validar contraste, tamaños, navegación por teclado, pantallas estrechas, estados de interacción y español claro antes de replicar patrones.
5. **Diseñar primero componentes comunes de presentación:** layout, encabezados, navegación de sección, tarjetas, formularios, tablas, badges y estados; mantener servicios/store/router intactos en la primera iteración visual.
6. **Intervenir vistas gradualmente por rol:** validar cada flujo crítico (login, notas, selección de hijo, asistencia/deshacer, comunicados/aprobación, trámites) con su API y permisos antes de extender patrones.
7. **Cerrar con verificación funcional, seguridad y rendimiento:** el presente análisis no ejecutó pruebas, build, accesibilidad automatizada, carga móvil ni auditoría dinámica. Repetir dichas verificaciones en una fase autorizada antes de considerar requisitos cumplidos.

### Pendientes explícitos de esta auditoría

- No se ejecutaron pruebas automatizadas, build, auditoría npm, análisis de bundle, medición de red 3G, pruebas responsive reales, herramientas de contraste, navegadores ni lector de pantalla.
- No se verificaron integraciones de infraestructura o servicios externos, ni contenido de configuración sensible.
- No se comprobó operación real de flujos mediante HTTP ni persistencia en una base de datos desplegada.
- La cobertura exacta del contrato completo RF-01 a RF-10 y de cada endpoint debe confirmarse con pruebas dinámicas en otra fase.

## Validación de alcance y estado del repositorio

- Las quince secciones requeridas están documentadas; las limitaciones y tareas no verificadas están identificadas explícitamente.
- Los hallazgos se vinculan a archivos/documentos concretos o se presentan como no verificables; no se reportan métricas de rendimiento inventadas.
- El estado Git inicial registró cambios existentes en `backend/package-lock.json` y `frontend/package-lock.json`. Se conservaron.
- El único archivo creado por esta auditoría es `AUDITORIA_MVP.md`; no se alteraron código, configuración, base de datos ni documentación preexistente.
