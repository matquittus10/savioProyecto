# Auditoría UX/UI de acceso, navegación y tableros IDS

**Fecha:** 14 de diciembre de 2026

**Tipo de revisión:** auditoría estática; no se modificó código, no se ejecutaron pruebas, ni se inició la aplicación.

**Estado inicial de Git:** `frontend/src/views/PublicHomeView.vue` estaba modificado y `frontend/public/images/` sin seguimiento. Ambos cambios preexistentes se conservaron.

## Convenciones de evidencia

- **Comprobado:** aparece en la implementación inspeccionada.
- **Documentado:** figura en requisitos, contrato API o guía del proyecto; no demuestra ejecución correcta.
- **Observación UX:** problema visible en estructura/copy o flujo estático.
- **Recomendación:** propuesta para una fase futura, sin implementar.
- **Pendiente:** requiere prueba ejecutable, validación con usuarios o definición institucional.

La revisión no inspeccionó secretos ni datos persistidos. No se reprodujeron pantallas en navegador; las valoraciones visuales y de navegación son estáticas. El informe evita reproducir datos de demostración identificables o credenciales que aparecen en el login.

## 1. Resumen ejecutivo

El MVP tiene seis perfiles implementados en Vue: dirección, Secretaría, Regencia, docente, estudiante y familia/apoderado. Cada ruta privada muestra una vista operativa protegida por un guard de cliente y cada grupo de endpoints aplica roles en backend. Los tableros están organizados con pestañas locales dentro de una sola URL; comparten el encabezado, cierre de sesión, aviso global y estilos CSS de `App.vue`/`styles.css`, pero no componentes Vue de navegación o de sección reutilizados.

La experiencia actual prioriza iniciar tareas directamente. El director entra a la bandeja de aprobación; Secretaría, a exportación SIE y riesgo; Regencia, al registro de portería; docente, a notas; estudiante, a notas; familia, a su resumen. La cabecera identifica la plataforma y, si hay sesión, a la persona y el rol, pero no ofrece navegación para volver a la portada, al inicio del panel o a otros módulos. Las pestañas son el único acceso interno entre áreas.

Hallazgos principales:

1. **El login mezcla acceso real y herramientas de demo.** Hay accesos rápidos y una contraseña de demostración visibles en la página. El rótulo los declara ficticios, pero deben quedar separados o desactivados en cualquier entorno público con cuentas reales.
2. **Hay una discrepancia en recuperación.** El campo permite ingresar “usuario, CI o celular”, pero el servicio usa una búsqueda por CI o teléfono; la recuperación por nombre de usuario no está acreditada por el backend.
3. **La interfaz no ofrece orientación global.** No hay navegación a portada ni un menú del panel; las pestañas no tienen URL propia, no persisten al recargar y no se pueden compartir como enlaces a un módulo.
4. **Los tableros muestran datos y acciones sensibles con poco contexto de bienvenida.** Solo Familia presenta un saludo explícito. Los resúmenes utilizables existen en respuestas actuales de API para algunos perfiles, pero faltan resúmenes por rol y una parte de las funciones documentadas no tiene acceso en la vista.
5. **Los estados de carga/error están incompletos.** Varias cargas iniciales rechazan sin manejo local y dejan los datos vacíos; no existe un patrón visual unificado de carga, reintento y error.
6. **Hay elementos de demo/editoriales en espacios operativos.** El control “Modo ahorro de datos” no encuentra elementos `.ocultar-en-ahorro` en las vistas actuales; el tablero docente incluye simulación de Wi-Fi, datos de prueba y etiqueta “Guardado en la nube”; el pie de foto público contiene “imagen completa, sin recorte”.
7. **Hay necesidades de accesibilidad/navegación móvil.** Las pestañas de dashboards no exponen semántica de tabs ni estado activo accesible; la hoja global no incluye breakpoints. Hay tablas anchas con scroll horizontal, texto auxiliar menor a 16 px y varios controles de 40–44 px.

La propuesta de rediseño mantiene reglas, endpoints y permisos actuales. Los resúmenes se deben componer solo con información devuelta por rutas existentes; cualquier nueva métrica o flujo queda como propuesta pendiente de fuente de datos y aprobación, sin inventar endpoints ni datos.

## 2. Documentación y archivos inspeccionados

### Requisitos y arquitectura

- `AUDITORIA_MVP.md`: auditoría técnica previa. Sus secciones sobre rutas, frontend y seguridad sirven de referencia, pero algunas observaciones iniciales quedaron desactualizadas tras Fase 1 y 1.1. En particular, ya existe una portada pública y archivos de imagen en `frontend/public/images/ids/`.
- `docs/dominio.md`: fuente principal disponible para actores, RBAC conceptual, reglas de negocio, casos de uso, `RF-01` a `RF-10`, `RNF-01` a `RNF-06` e `IT-01` a `IT-06`. RF-11 está diferido.
- `docs/api.md`: contrato de roles, rutas, respuestas funcionales y familias de endpoints.
- `AGENTS.md`, `README.md`: stack, separación de capas, guardrails de privacidad y resumen de módulos.
- `docs/security-plan.md`, `docs/qa-plan.md`, `docs/operaciones.md`: controles declarados, pruebas existentes y condiciones de operación. Se leyeron como documentación, no como evidencia de que sus afirmaciones pasen actualmente.
- No se encontró un catálogo independiente y exhaustivo de requisitos RF/RNF ni un documento aparte de arquitectura frontend; el dominio, API y `AGENTS.md` son las fuentes disponibles. Las responsabilidades de presentación se infieren de código.

### Implementación frontend y backend relacionada

- Shell y navegación: `frontend/src/App.vue`, `frontend/src/router/index.js`, `frontend/src/main.js`.
- Sesión, UI y HTTP: `frontend/src/stores/authStore.js`, `frontend/src/stores/uiStore.js`, `frontend/src/services/api.js`.
- Acceso: `frontend/src/views/LoginView.vue`, `backend/src/routes/authRoutes.js`, `backend/src/services/authService.js`, `backend/src/models/usuarioModel.js`.
- Perfiles: `frontend/src/views/DirectorView.vue`, `SecretariaView.vue`, `RegenteView.vue`, `DocenteView.vue`, `EstudianteView.vue`, `ApoderadoView.vue`.
- Permisos y contratos: `backend/src/routes/calificacionRoutes.js`, `portalFamiliarRoutes.js`, `regenciaRoutes.js`, `comunicadoRoutes.js`, `gestionRoutes.js` y módulos equivalentes de `backend/src/services/`.
- Presentación y pruebas visibles: `frontend/src/assets/styles.css`, `frontend/src/views/PublicHomeView.vue`, `frontend/tests/LoginView.test.js`, `frontend/tests/stores.test.js`.

## 3. Estado actual del login

### Flujo comprobado

`LoginView.vue` ofrece tres pestañas: familia/apoderado, cuenta institucional y recuperación. El modo familiar solicita CI o celular, luego código de seis números y al validar navega a la ruta devuelta según rol. El acceso institucional solicita usuario y contraseña; el flujo Microsoft 365 se presenta expresamente como simulado. La recuperación solicita un identificador, código y contraseña nueva cuando corresponda. `authStore.js` usa `/api/auth/login`, `/api/auth/sso-m365`, `/api/auth/codigo/solicitar`, `/api/auth/codigo/verificar` y `/api/auth/recuperar`; el token lo gestiona la cookie HttpOnly del servidor, no el store.

La respuesta de error se muestra sobre el formulario y los botones de envío quedan deshabilitados mientras `enviando` es verdadero. Tras autenticación se usa `RUTAS_POR_ROL`; el guard de `router/index.js` impide el acceso visual a una ruta de otro rol. Para sesión ya autenticada, `/login` vuelve al panel propio. La ruta `/` muestra `PublicHomeView.vue` y permite permanecer en la portada aun con sesión activa.

### Problemas y riesgos UX

| Prioridad | Hallazgo | Evidencia / efecto |
|---|---|---|
| Alta | Accesos de demo y credencial compartida aparecen dentro del login general. | `LoginView.vue` renderiza un bloque con nueve accesos rápidos y contraseña de demostración. Aunque se etiqueta como ficticio, ocupa gran parte de la pantalla y siembra acceso de un toque. En producción puede inducir uso de credenciales demo o exposición si la configuración de datos cambia. Requiere decisión de producto y un límite claro por entorno. |
| Alta | Recuperación ofrece un identificador que no coincide del todo con la búsqueda backend. | El label acepta usuario, CI o celular; `authService.js` deriva recuperación a `buscarPorCiOTelefono` en `usuarioModel.js`. No se verificó búsqueda por username. El usuario puede seguir un camino que la API no reconoce. |
| Alta | La familia ve “código enviado” aunque el envío real es simulado en MVP. | `docs/dominio.md` declara código simulado; `authService.js` genera localmente el código demo y no se encontró proveedor SMS. El aviso de éxito no comunica con precisión cuándo el número es de demo o cuándo habrá entrega real. |
| Media | No hay enlace explícito entre login y portada. | El encabezado común de `App.vue` no enlaza `/`; LoginView tampoco ofrece “Volver al inicio”. La única vía indirecta es Atrás/URL. |
| Media | Tres pestañas largas compiten por jerarquía. | La recuperación comparte peso visual con métodos de acceso y el tab familiar contiene texto largo. En móvil aumenta el alto y la complejidad visual. |
| Media | Semántica de pestañas incompleta. | Se usan `role="tablist"`, `role="tab"` y `aria-selected`, pero no hay `tabpanel` asociado ni gestión de foco/teclas del patrón ARIA de tabs. |
| Media | Validación básica, con poca guía del proceso. | `required`, `maxlength` e `inputmode` están presentes; no se muestra una secuencia de pasos explícita, vencimiento/reenvío o ayuda ante código vencido. El error aparece en bloque, no asociado al campo. |
| Media | Autocompletado familiar puede ser ambiguo. | Campo admite CI o móvil pero usa `autocomplete="tel"`; puede activar un autocompletado inadecuado al ingresar CI. |
| Media | Flujo público de cuenta puede filtrar existencia. | Contrato/API distingue cuenta no encontrada; se debe revisar la consistencia del mensaje de cara a privacidad y seguridad. No se intentó enumerar cuentas. |
| Baja | No se presenta carga textual cambiante. | El botón se deshabilita, pero el texto permanece igual; no hay indicador de actividad con anuncio para lector de pantalla. |

La suite existente `frontend/tests/LoginView.test.js` verifica el copy del código familiar y navegación a `/apoderado`; no cubre recuperación, SSO, sesión existente, fallos, accesibilidad de tabs ni modo móvil. No se ejecutó en esta auditoría.

### Relación visual con la portada

La portada usa un encabezado propio, marca textual, navegación, fotografía y footer (`PublicHomeView.vue`). En cambio, Login usa la barra verde operativa común de `App.vue`, no tiene composición editorial o retorno a la portada y finaliza con el aviso ético de todas las vistas privadas. La paleta es compatible, pero la jerarquía, composición y navegación no continúan claramente la experiencia de bienvenida.

## 4. Inventario de roles y dashboards

| Rol | Ruta | Componente | Inicio actual |
|---|---|---|---|
| Director general | `/director` | `DirectorView.vue` | Revisar comunicados pendientes |
| Secretaría | `/secretaria` | `SecretariaView.vue` | Exportación SIE y filtro de riesgo |
| Regencia | `/regente` | `RegenteView.vue` | Seguimiento del día / portería |
| Docente | `/docente` | `DocenteView.vue` | Planilla de notas |
| Estudiante | `/estudiante` | `EstudianteView.vue` | Mis notas |
| Familia/apoderado | `/apoderado` | `ApoderadoView.vue` | Hola, familia / resumen del primer representado |
| Administración independiente | — | — | No se encuentra rol, ruta ni tablero admin en requisitos o código. No se debe inventar como perfil existente. |

**Componentes compartidos reales:** `App.vue` es el único shell común. Los stores Pinia (`authStore`, `uiStore`) y `services/api.js` ofrecen estado/sesión y cliente compartido, no elementos visuales. Las tarjetas, tabs, tablas, botones, grillas y alertas se repiten mediante clases de `styles.css`; no hay componentes Vue compartidos identificados para navegación, encabezados, cards, tablas o estados.

## 5. Auditoría individual por rol

### 5.1 Director general

- **Ruta/componente:** `/director`, `frontend/src/views/DirectorView.vue`.
- **Componentes reutilizados:** shell de `App.vue`; clases `tabs`, `card`, `badge`, `stat-card`, `tabla-wrapper`, `btn`; no componentes Vue propios.
- **Funcionalidades y acciones visibles:** pestaña de comunicados (aprobar/publicar o devolver con comentario), reportes de lectura y seguimiento interno de riesgo `<51`.
- **Datos presentados:** título/contenido/curso/autor de comunicados; cuenta y porcentaje de lectura y detalle por familia; estudiantes, RUDE, curso, materia y totales en seguimiento. Son datos sensibles y el área debe conservar visibilidad exclusivamente institucional autorizada.
- **Servicios/endpoints consumidos:** `GET /api/comunicados`; `GET /api/academico/riesgo?trimestre=1`; `PATCH /api/comunicados/:id/revision`; `GET /api/comunicados/:id/reporte-lectura`.
- **Permisos documentados:** revisión de comunicados y reportes de lectura para `director`; riesgo interno. Backend además permite a Dirección, entre otras rutas, consultar disciplina, resumen/directorio de Regencia, cursos/planillas y crear eventos de calendario; esos flujos no están en esta vista.
- **UX/UI:** entra directamente a bandeja de decisión sin bienvenida ni resumen; tres tabs sin navegación persistente; no se ve estado de carga inicial ni error de `cargarDatos`; reporte se solicita al abrirlo, sin feedback de carga explícito; comentario aparece incluso antes de decidir; las tablas pueden requerir scroll en móvil.
- **Debe preservarse:** aprobación/devolución y comentario; lectura exacta por comunicado; indicadores de riesgo internos sin ranking; privacidad de los registros; acciones autorizadas por rol. El historial disciplinario es confidencial y no debe convertirse en contenido de portada/resumen general.

### 5.2 Secretaría

- **Ruta/componente:** `/secretaria`, `SecretariaView.vue`.
- **Funcionalidades y acciones visibles:** exportar CSV SIE filtrado por curso/trimestre; consultar riesgo; cambiar estado de trámites; redactar y enviar comunicados a aprobación o publicar aviso urgente; aprobar/rechazar cambios de contacto y retiros temporales.
- **Datos presentados:** cursos, estudiantes bajo umbral, trámites y observaciones, comunicados y solicitudes de cambio de teléfono/autorizaciones temporales. Son registros operativos con información personal.
- **Endpoints consumidos:** `GET /api/academico/cursos`; `GET /api/gestion/tramites`; `GET /api/regencia/cambios-contacto`; `GET /api/regencia/retiros-temporales`; `GET /api/academico/riesgo`; `GET /api/academico/exportar-sie`; `PATCH /api/gestion/tramites/:id`; `POST /api/comunicados`; `PATCH /api/regencia/cambios-contacto/:id`; `PATCH /api/regencia/retiros-temporales/:id`.
- **Permisos documentados:** Secretaría exporta SIE, consulta riesgo, gestiona trámites, registra licencias, redacta comunicados, administra padrón RUDE y valida cambios/retiros. El backend permite registrar/licenciar y crear eventos/calendario para Secretaría, pero la vista actual no ofrece controles de licencias, padrón o calendario. El contrato API no muestra CRUD de padrón RUDE.
- **UX/UI:** aterriza en exportación y lista de riesgo; cuatro tabs de distinta frecuencia y urgencia; alto volumen de trabajo; acciones de transición se presentan sin confirmación contextual; la nota fija de horario de ventanilla y textos de notificación están codificados en el cliente; la carga inicial en Promise.all no tiene manejo local de error/recuperación visible.
- **Debe preservarse:** excluir retirados del CSV SIE; filtro de riesgo preventivo no comparativo; flujo oficial de aprobación y urgentes; registro y seguimiento de trámites; revisión de datos de contacto/retiro; privacidad RUDE y de menores. La falta de UI para licencias/padrón no debe resolverse inventando campos ni endpoints.

### 5.3 Regencia

- **Ruta/componente:** `/regente`, `RegenteView.vue`.
- **Funcionalidades y acciones visibles:** métricas diarias; buscar y marcar presente/atraso/falta; deshacer el último registro durante cinco segundos; consultar autorizados/contactos; registrar licencia; consultar y registrar historial disciplinario.
- **Datos presentados:** totales diarios; registros recientes; nombres/curso/contactos/autorizados de retiro; fechas/observaciones médicas; anotaciones disciplinarias confidenciales.
- **Endpoints consumidos:** `GET /api/regencia/resumen-dia`; `GET /api/regencia/directorio?q=`; `POST /api/regencia/asistencia`; `DELETE /api/regencia/asistencia/:id`; `POST /api/regencia/licencias`; `GET /api/regencia/disciplina/:estudianteId`; `POST /api/regencia/disciplina`.
- **Permisos documentados:** Regencia registra asistencia/licencias, accede a directorio e historial. Rutas disciplinarias permiten `regente` y `director`; `AGENTS.md` confirma esas dos funciones, mientras `docs/dominio.md` también menciona docentes asesores asignados. Esa diferencia documental requiere decisión de producto/seguridad; la interfaz no debe cambiar permisos.
- **UX/UI:** hay una orientación funcional clara hacia portería, pero no una bienvenida; un horario de registro predeterminado (07:47) parece valor de demo y podría confundirse con hora real; el título de tab promete consulta “< 5s” sin medición; el directorio y la disciplina comparten la misma página, por lo que deben distinguirse visualmente y mantenerse confidenciales. La búsqueda, estados de carga/error y lista vacía necesitan guía visible.
- **Debe preservarse:** ventana de deshacer; reglas de 07:40/08:00 y citación al tercer atraso; directorio rápido; licencia médica visible a docentes; privacidad del historial disciplinario; auditoría de acciones. La velocidad de consulta debe medirse, no afirmarse solo en el botón.

### 5.4 Docente

- **Ruta/componente:** `/docente`, `DocenteView.vue`.
- **Funcionalidades y acciones visibles:** planilla con notas por dimensión, borrador local y guardado; importación CSV; crear calendario/entrega y guía; definir horario laboral; consultar y responder mensajes/citas.
- **Datos presentados:** cursos/asignaciones, estudiantes activos, RUDE, notas y licencias vigentes; archivo CSV; eventos y guías; horario propio; mensajes recibidos/respuestas.
- **Endpoints consumidos:** `GET /api/academico/cursos`; `GET /api/academico/cursos/:cursoId/planilla`; `PUT /api/academico/calificaciones`; `POST /api/academico/calificaciones/importar-csv`; `POST /api/gestion/calendario`; `POST /api/gestion/guias`; `PUT /api/gestion/mi-horario`; `GET /api/gestion/mensajes`; `PATCH /api/gestion/mensajes/:id/responder`. Backend también permite licencias y lista de riesgo al rol docente; la vista no ofrece una consulta separada de riesgo/licencias.
- **Permisos documentados:** las calificaciones y edición/importación deben limitarse a la asignación curso/materia del docente; consultas y respuestas solo de los mensajes asignados. El servicio académico valida asignación.
- **UX/UI:** es una vista extensa de cinco dominios operativos en tabs; comienza en notas, sin saludo ni resumen; muestra dos accesos a simular desconexión; el CSV contiene una fila ejemplo; el badge “Guardado en la nube” sugiere infraestructura cloud que no está acreditada en el stack (backend SQLite); el editor ancho de dimensiones puede desbordarse y exige navegar una tabla horizontal. El borrador por cambios queda en almacenamiento local, pero el usuario necesita distinguirlo del guardado servidor y de sincronización pendiente.
- **Debe preservarse:** topes Ser 5/Saber 45/Hacer 40/Decidir 5/Auto 5; validación por fila, importación sin aplicación parcial; excluir retirados; marca pedagógica parcial “En proceso / recuperable”; licencias del curso; borrador local; horario de atención y mensajes encolados fuera de jornada. No usar rankings.

### 5.5 Estudiante

- **Ruta/componente:** `/estudiante`, `EstudianteView.vue`.
- **Funcionalidades y acciones visibles:** consultar notas propias; agenda de exámenes/entregas y guías; licencias y asistencia reciente; descargar guía.
- **Datos presentados:** dimensiones y estados pedagógicos, calendario, guías/contenido, licencia y asistencia. No hay edición de información académica.
- **Endpoints consumidos:** `GET /api/portal/mi-resumen`; `GET /api/gestion/calendario`; `GET /api/gestion/guias`.
- **Permisos documentados:** acceso exclusivamente a su información académica, asistencia/licencias y calendario/guías disponibles a su curso; sin comparativas entre estudiantes.
- **UX/UI:** tabs de notas, agenda y licencias; la vista inicia directamente en notas, sin bienvenida personalizada (el nombre aparece en shell global); no hay resumen de próximos hitos destacado ni estados globales para cargas fallidas. El botón “Descargar guía” genera un blob `text/plain` de `contenido_texto`, aunque la documentación también habla de guías PDF; el formato mostrado/entregado necesita aclaración para no prometer otro tipo de recurso.
- **Debe preservarse:** datos propios; estados no punitivos; cero rankings; lectura de calendario y guías de su curso; explicación accesible de notas parciales.

### 5.6 Familias y apoderados

- **Ruta/componente:** `/apoderado`, `ApoderadoView.vue`.
- **Funcionalidades y acciones visibles:** selector multihijo; resumen semanal; calificaciones/asistencia/licencias/citaciones; comunicados y constancia de lectura; trámites; solicitud temporal de retiro; cambio de teléfono; mensajes/citas; calendario.
- **Datos presentados:** nombre/curso/parentesco y permiso del estudiante activo; cuatro indicadores semanales; notas parciales individuales; registros de asistencia/observaciones; avisos por curso y leídos; estado de trámites, horarios docentes, mensajes y eventos.
- **Endpoints consumidos:** `GET /api/portal/representados`; `GET /api/portal/estudiantes/:estudianteId/resumen`; `GET /api/comunicados`; `POST /api/comunicados/:id/leer`; `GET/POST /api/gestion/tramites`; `POST /api/regencia/retiros-temporales`; `POST /api/regencia/cambios-contacto`; `GET /api/gestion/docentes-horarios`; `GET/POST /api/gestion/mensajes`; `GET /api/gestion/calendario`.
- **Permisos documentados:** cada representado se filtra por vínculo; acciones para estudiante elegido y tutor actual; pedir retiro solo si `puede_retirar`; el backend verifica pertenencia. Los datos de otros hijos nunca deben filtrarse al cambiar el selector.
- **UX/UI:** es el rol con mayor cobertura, pero cinco tabs producen un panel muy largo; “Hola, familia” no personaliza el saludo aunque el usuario exista en el store global; el cambio de hijo debe permanecer visible y el permiso de retiro necesita persistir junto al selector; demasiados formularios en una sola pestaña; carga inicial encadenada bloquea el resto tras fallar una petición; la lectura del comunicado ejecuta acción al abrir sin un patrón de confirmación separado, conforme a constancia de apertura prevista.
- **Debe preservarse:** multihijo/multitutor, vínculo y parentesco, permiso consulta/retiro, datos individuales y no comparativos, marca de lectura, solicitudes para hijo activo, restricciones horarias de mensajería y autorización de retiro temporal para hoy.

## 6. Auditoría de navegación global

### Comportamiento actual

- `router/index.js`: `/` abre la portada; `/login` sigue siendo pública; seis rutas privadas declaran `meta.rol`; fallback redirige a `/login`.
- `beforeEach` solicita `/auth/me` una vez por sesión local no verificada. Si no hay sesión, una ruta privada vuelve a `/login`. Si el rol no coincide, redirige a la ruta del rol reconocido. La API aplica RBAC de forma independiente.
- Un usuario con sesión que visita `/login` vuelve a su ruta de rol. Un usuario autenticado puede visitar `/` porque se marca como portada pública.
- Pestañas de cada dashboard son variables locales Vue; cambiar tab no cambia URL ni historial. Actualizar o compartir URL abre el tab inicial.
- `App.vue` muestra barra común, toggle de ahorro de datos, nombre/rol y “Cerrar sesión”; no incluye enlace a portada, menú de módulos ni ruta al inicio del panel. El saludo/nombre solo aparece cuando ya hay sesión.
- Al cerrar sesión, el store limpia al usuario en `finally` y la UI usa `router.push('/login')`. Si `api.post('/auth/logout')` falla, la promesa se rechaza; `salir()` no captura el error, por lo que puede no mostrar aviso ni navegar aunque el estado local ya se haya limpiado.
- La tecla Atrás restaura rutas de historial y vuelve a ejecutar el guard. No restaura una pestaña anterior dentro del mismo dashboard, porque la pestaña no se expresa en URL.

### Recomendación para navegación futura

Conservar una identidad persistente con enlace a la portada pública, identificación de persona/rol, acceso al inicio del panel y cierre de sesión. Dentro del panel, mostrar navegación contextual de módulos disponibles para ese rol, estado activo visible y versión compacta en móvil. El inicio del panel puede ser la propia ruta por rol; no se requiere inventar un nuevo backend para navegar las áreas ya presentes. Si se decide que cada pestaña sea una ruta, debe conservar guards y permisos y probar deep links/historial antes de adoptarlo.

El usuario debe poder volver al panel con un control visible, no solo con Atrás. Atrás debe seguir funcionando naturalmente y no debe revelar contenido privado después del logout. Probar explícitamente: acceso directo no autenticado, acceso con rol incorrecto, login ya autenticado, logout con API caída, Atrás tras logout, enlaces internos y recarga en módulo activo.

## 7. Problemas UX/UI priorizados

| Prioridad | Problema comprobado | Justificación |
|---|---|---|
| P0 antes de producción | Login expone atajos y credencial de demo. | Riesgo de acceso accidental en entorno con datos reales y confusión entre demo y operación. |
| P1 | Recuperación ofrece usuario, pero backend lookup es CI/teléfono. | Expectativa de usuario no alineada con capacidad del flujo. |
| P1 | Sin navegación global ni retorno explícito a portada/panel. | Aumenta dependencia de Atrás, desorienta tras acceso directo y deja las pestañas fuera de URL. |
| P1 | Cargas iniciales y fallos de red no tienen estado consistente. | Errores en Promise.all pueden dejar vistas sin explicación ni acción de reintento. |
| P1 | Dashboard por rol abre una tarea operativa; solo familia saluda. | Carece de orientación, prioridad, contexto de estado y explicación de lo importante. |
| P1 | Requisitos documentados no todos aparecen en UI. | Secretaría: padrón RUDE/licencias; Dirección: disciplina y otras consultas autorizadas; Docencia: vista explícita de licencias/riesgo; son huecos de acceso visual, no prueba de que el backend carezca de capacidad en todos los casos. |
| P2 | Toggle “Modo ahorro” parece no tener efecto en las vistas. | `uiStore` cambia persistencia; CSS solo oculta `.ocultar-en-ahorro`, sin uso encontrado en `frontend/src/views/`. Texto promete modo “solo texto ligero” no demostrado. |
| P2 | Simuladores/datos de demo dentro de interfaz docente. | El control de simular Wi-Fi, el CSV de muestra y el copy de nube requieren separación del producto operativo. |
| P2 | Semántica y estado activo de tabs incompletos en dashboards. | Se usan botones visuales, pero no `aria-selected`, `aria-controls`/tabpanel, ruta o estado anunciado. |
| P2 | Layout móvil solo parcialmente adaptativo en pantallas privadas. | `styles.css` usa flex-wrap, auto-fit y scroll de tabla, pero no contiene media queries globales; controles generales 44px y texto auxiliar menor de 16px. No se probó dispositivo real. |
| P2 | Tablas y tarjetas anidadas se repiten mucho. | Reduce escaneo, crea una interfaz CRUD densa y multiplica estilos en línea; no hay componentes Vue compartidos para normalizar. |
| P2 | Copy editorial/técnico en superficie pública. | `PublicHomeView.vue` tiene pie “imagen completa, sin recorte”; navegación “Contacto” lleva a una CTA de ingreso, no a datos o canal de contacto. La portada puede ser institucional, pero esos rótulos prometen algo diferente. |
| P2 | Fotografía de equipo sin señal visible de autorización. | Hay comentario de código que pide confirmar autorización antes de producción, no control de despliegue; debe resolverse antes de publicar. |
| P3 | Footer privado es una nota ética, no navegación institucional. | No ofrece retorno, soporte ni rutas de módulos; se replica de modo fijo al final de cada panel. |
| P3 | Tipografía pequeña y estilos inline. | `styles.css` define base 16px, pero labels/textos auxiliares y badges usan .78–.95rem; las vistas incluyen muchos estilos inline difíciles de armonizar. |

## 8. Matriz de funcionalidades que deben preservarse

| Área | Funcionalidad obligatoria | Regla de interfaz futura |
|---|---|---|
| Sesión/roles | Cookie HttpOnly; logout revoca sesión; guards y rol. | No guardar tokens cliente; mantener guards API; errores de autorización no pueden ocultarse ni convertir la UI en permiso implícito. |
| Familia | Multihijo, parentesco, permiso consulta/retiro, resumen, avisos, solicitudes y comunicación. | Mantener estudiante activo visible en cada acción; pedir confirmación contextual antes de operación de retiro; conservar filtros de pertenencia. |
| Notas | Dimensiones 5/45/40/5/5, borrador, import CSV validado, licencias. | No editar la regla en componentes visuales; sin ranking; conservar etiquetas pedagógicas y señal clara de guardado local/servidor. |
| Regencia | Asistencia, regla de atraso, deshacer 5s, licencia, directorio e historial. | Mantener acceso táctil rápido; separar expediente confidencial del resumen general; no cambiar permisos. |
| Secretaría | Exportación sin retirados, riesgo interno, trámites, comunicados y validaciones. | Evitar exposición pública; confirmar operaciones sensibles; cualquier nueva UI debe respaldarse en endpoints ya disponibles o requisitos API aprobados. |
| Dirección | Aprobar/devolver, reportar lectura y consultar riesgo. | Separar tareas pendientes de informes; no convertir riesgo de menores en comparación o ranking. |
| Estudiante | Datos propios, calendario/guías, asistencia/licencias. | Sin acciones de escritura no documentadas, sin comparación con otros alumnos, mantener explicación simple. |
| Mensajería | Horario de atención, cola fuera de horario, sin teléfono personal. | Mostrar a familia el estado de envío en lenguaje sencillo; no mostrar teléfono del docente ni simular notificación entregada. |
| PWA/offline | Borradores locales para planilla. | Distinguir estado local de persistencia en API; no llamar nube/guardado sincronizado sin evidencia. |

## 9. Propuesta de rediseño por rol

Estas propuestas reorganizan información y jerarquía; no añaden métricas ni autorizaciones. Los datos se derivan de rutas existentes indicadas. No es una instrucción para crear endpoints.

### Director general

- **Encabezado:** marca IDS, nombre del usuario y “Dirección General”, atajo a portada, menú de módulos y cerrar sesión.
- **Bienvenida:** saludo por nombre desde el perfil autenticado y fecha; sin frases que afirmen un estado no consultado.
- **Resumen principal:** pendientes de aprobación (`pendientes.length` de comunicados ya cargados); acceso a lectura de reportes y seguimiento preventivo interno.
- **Navegación:** “Comunicados”, “Lectura”, “Seguimiento”; tabs/rutas con estado accesible.
- **Orden:** cola urgente/pendiente primero; reportes y riesgo como tareas separadas; historial disciplinario solo detrás de acceso explícito autorizado.
- **Pie:** volver al panel/portada y marco institucional, no réplica extensa de aviso.

### Secretaría

- **Bienvenida y resumen:** bandeja de trámite; solicitudes pendientes de contacto y retiro; estado del filtro de riesgo según datos cargados. Los conteos se pueden derivar de arrays actuales, si se define que son útiles, sin inventar KPI.
- **Navegación:** “Pendientes”, “Comunicados”, “Académico y SIE”, “Validaciones”; la exportación y el padrón deben etiquetarse como flujos distintos.
- **Accesos rápidos:** tramitar solicitud, redactar comunicado, exportar centralizador; registro de licencias solo al incorporarlo con ruta existente y contrato revisado.
- **Datos faltantes:** el requisito habla de administrar padrón RUDE, pero API no presenta endpoints CRUD; no prometerlo como operativo hasta aprobar e implementar backend.
- **Pie:** resumen de privacidad y navegación, sin datos personales de estudiantes.

### Regencia

- **Encabezado:** identidad, rol y tarea del día; acceso visible a Inicio y módulos.
- **Resumen principal:** presentes, faltas, atrasos y licencias del día desde `GET /regencia/resumen-dia`; conservar hora de consulta y contexto de fecha.
- **Acciones rápidas:** búsqueda de estudiante, presente/atraso/falta; directorio; licencias; disciplina como área confidencial separada.
- **Contexto:** mostrar confirmación y ventana “Deshacer” con cuenta regresiva actual; sustituir cualquier hora precargada de demo por hora real o selección deliberada según regla aprobada.
- **Responsive:** prioridad a controles de 48×48px y búsqueda; el directorio se resuelve en tarjetas sencillas en móvil; evitar tabla horizontal para portería.

### Docente

- **Bienvenida/resumen:** nombre/rol, asignaciones disponibles y estado del borrador en curso. Fuente: `GET /academico/cursos`, estado local de `borradorLocal.js` y planilla elegida.
- **Acceso principal:** continuar planilla (curso/materia/trimestre); diferenciar “borrador en este dispositivo” de “guardado por API”.
- **Secciones:** “Planillas”, “Agenda y guías”, “Mensajes y horario”; importar CSV disponible desde planilla, no como sección que compita con tarea cotidiana.
- **Indicadores:** cantidad de asignaciones o avisos solo si se calcula sobre respuesta real; riesgo y licencias solo con mensajes internos no comparativos y permiso vigente.
- **Preservación:** conservar operaciones de edición, validación, guardado y horario fuera de la capa visual.

### Estudiante

- **Bienvenida:** nombre desde sesión y texto de orientación breve.
- **Resumen:** sus propias materias/notas (sin ranking), próximo evento si está presente en calendario, estado de licencia y asistencia. Fuentes: `/portal/mi-resumen`, `/gestion/calendario`, `/gestion/guias`.
- **Secciones:** “Mi avance”, “Agenda y guías”, “Asistencia”; guías deben identificarse con el formato real que entrega backend.
- **Estados:** “Aún no hay eventos/guías” solo cuando respuesta exitosa está vacía; distinguir carga y error de ausencia de información.

### Familia/apoderado

- **Encabezado:** saludo por nombre de sesión, indicador de rol; selector del hijo activo y parentesco/permisos en zona persistente.
- **Resumen:** cuatro valores ya existentes (materias con seguimiento, materias bajo umbral, atrasos del mes, licencias) para el estudiante seleccionado; avisos no leídos ya disponibles en la carga de comunicados.
- **Accesos:** avisos, agenda, notas/asistencia, trámites, consultas; solicitudes de retiro solo cuando el vínculo activo permita retirar.
- **Orden:** primero información que requiere atención y calendario próximo; luego trámites y mensajes. No inventar alertas ni agrupar datos entre hijos de forma que pierda contexto.
- **Privacidad:** recalcar estudiante seleccionado en encabezado de formularios; mantener cada request con su ID validado por servicio; no mostrar información de estudiantes no vinculados.

### Acceso y perfiles institucionales compartidos

El portal no modela rol administrativo separado; “personal institucional” del login agrupa docente, Regencia, Secretaría y Dirección con permisos distintos. La futura UI puede ofrecer un único formulario institucional y enrutar por rol, como hoy, sin inventar un nuevo tipo de usuario.

## 10. Propuesta de navegación global

1. **Shell institucional:** logotipo/texto, enlace a `/`, identidad de persona y rol, ayuda institucional solo si se determina un canal real, y acción de salir.
2. **Inicio del rol:** cada usuario obtiene una pantalla de bienvenida/resumen en su ruta ya existente. No se propone una ruta/API nueva como requisito de interfaz.
3. **Navegación por perfil:** solo módulos que ya corresponden al rol; menu lateral en escritorio puede colapsar y convertirse en navegación/tabs visibles en móvil. Backend sigue siendo autoridad.
4. **Pestañas accesibles:** `button` con estado actual (`aria-selected` o `aria-current` apropiado), panel asociado, foco y teclado previsibles; considerar rutas query/subrutas solo si se acuerda soporte a deep links.
5. **Inicio visible:** marca apunta a portada pública; acción “Inicio del panel” regresa a la ruta del rol del store; no depende de Atrás.
6. **Cerrar sesión:** limpiar sesión incluso con fallo de red, mostrar resultado honesto y dirigir a `/login`; al volver hacia atrás no se debe renderizar contenido privado. Mantener revocación de `jti` del API.
7. **Estados:** cada módulo debe distinguir cargando, sin resultados, error de conectividad, error de permisos, guardado local y guardado API. Ofrecer reintento cuando sea seguro.
8. **Indicadores:** emplear solo datos y definiciones que tengan fuente existente y audiencia permitida; jamás promedios/rankings entre menores.

## 11. Riesgos técnicos y arquitectónicos

- Las vistas mezclan estado, requests, formularios y presentación. Rediseñar sin inventariar handlers puede romper payloads y reglas, aunque el HTML siga compilando.
- Router y auth store son sensibles: el store no es token, pero el router usa su sesión para presentar rutas; RBAC real permanece en la API. No usar ocultar menú como sustituto de permiso.
- Varios dashboards consumen varios endpoints en `onMounted` mediante `Promise.all`; introducir resumen visual debe evitar duplicar llamadas/consultas o agregar nuevas rutas solo por conveniencia.
- Datos de notas, asistencia, relaciones familiares, licencias e historial disciplinario requieren aislamiento por objeto y rol. Los paneles resumen no deben sumar o comparar personas fuera del caso autorizado.
- `uiStore` lee `localStorage` al inicializar, pero la UI pública no muestra el ahorro; no confundir preferencia local con política de carga PWA.
- La familia puede registrar lectura, trámites, cambios y solicitudes de retiro desde tarjetas; las acciones de UI son efectos persistentes, no simples controles visuales.
- El modo demo y las imágenes/información pública deben revisarse por entorno antes de producción. `PublicHomeView.vue` incluye fotografía de equipo; el código pide confirmar autorización, pero no impone gate.
- Inconsistencias entre dominio, API y vista: disciplina menciona docente asesor en `docs/dominio.md`, pero RBAC documentado por `AGENTS.md` y las rutas actuales limitan a Regencia/Dirección; aclarar requisitos sin ampliar permisos por decisión de UX.
- El contrato de lectura de comunicados define constancia por familia en dominio, mientras el esquema de auditoría previa describe lecturas por usuario; mantener cautela al resumir “familias leídas”.
- Los estados y valores demo pueden confundirse con datos actuales: hora precargada, simulador Wi-Fi, contraseña demo, código de demo, descarga de guía `text/plain` presentada como guía descargable.

## 12. Plan de implementación por fases

1. **Definición y límites:** validar perfiles, pantallas iniciales por rol, datos que se pueden mostrar, propósito del modo demo, flujo real/futuro de OTP, discrepancia de recuperación y canales de ayuda.
2. **Prototipo de navegación:** diseñar shell y navegación adaptable con estados, foco y destinos. Revisar con dirección, Secretaría, Regencia, docentes, estudiantes y familias sin conectar nuevos datos.
3. **Login:** alinear portada/login; dar jerarquía a método familiar e institucional; esclarecer modo demo; corregir texto/capacidad solo tras decidir el flujo correcto; validar teclado, lector de pantalla y móvil.
4. **Shell por rol:** implementar identificación, bienvenida, inicio visible, navegación por tabs/rutas, estado vacío/error/carga y logout resistente, sin alterar modelos/servicios ni roles.
5. **Rediseño por prioridad:** Regencia (operación rápida), Docencia (planilla y borrador), Familia (multihijo), Secretaría, Dirección, Estudiante. En cada etapa conservar acciones y contratos existentes.
6. **Cerrar huecos de producto/API:** decidir si padrón RUDE y otras funciones faltantes requieren endpoints; derivar un cambio de backend separado y especificado, nunca simularlo con datos de frontend.
7. **Validación:** pruebas funcionales por rol y auth, responsive, accesibilidad, anti-IDOR/RBAC, no rankings, estado de red y contraste; medir rendimiento PWA si se alega RNF-01.

## 13. Criterios de aceptación y pruebas recomendadas

- Login ofrece métodos correctos por tipo de cuenta; copy coincide con canales disponibles; recuperación acepta exactamente identificadores soportados.
- Usuario autenticado obtiene su ruta/rol; rutas privadas directas sin sesión van a login; rol incorrecto no ve contenido privado; endpoints mantienen RBAC y anti-IDOR.
- Navegación visible permite volver a portada, al inicio propio y a módulos permitidos; cambia a patrón móvil usable; Atrás no es la única vía.
- Cada panel muestra saludo y resumen solo con datos de una fuente existente y accesible para ese rol; los conteos coinciden con la API y no calculan comparaciones entre estudiantes.
- Todo módulo cuenta con carga, vacío, error y recuperación diferenciados; errores de guardado no se presentan como confirmación de éxito.
- Logout limpia el estado local y gestiona fallo de API sin dejar al usuario en una falsa sesión visual; la revocación del servidor se verifica en la suite de seguridad.
- Pruebas específicas de permisos familiares para cambio de hijo, permiso `puede_retirar`, notas de estudiante propio, disciplina confidencial y mensajes asignados.
- Accesibilidad: tabs/menús por teclado, nombre/rol anunciado, orden de foco, foco visible, labels y errores asociados, zoom, lector de pantalla, WCAG AA, textos móviles y targets adecuados.
- Responsive en móvil pequeño, móvil grande, tablet y escritorio; tablas, tabs, dialogs y navegación sin overflow horizontal involuntario.
- Pruebas offline distinguen borrador local de persistencia del servidor y no afirman sincronización o nube inexistente.
- La cuenta demo solo está disponible en un entorno aislado previsto; los textos y recursos con autorización pendiente no se publican sin aprobación.

## 14. Aspectos pendientes de verificación

- No se ejecutaron pruebas frontend/backend ni se abrió la app para comprobar comportamiento dinámico; las pruebas recomendadas son propuestas, no resultados.
- No se probó el login con API, OTP, códigos expirados, recuperación institucional, SSO simulado, fallo de red ni cookies.
- No se comprobó que cada respuesta/end-point coincida exactamente con el dataset actual; se describen rutas y campos según contrato/código estático.
- No se realizó evaluación de contraste, teclado, lector de pantalla, móvil real o WCAG automática.
- No se midieron tiempos del directorio, velocidad de carga, ni comportamiento 3G.
- No existe evidencia de autorización institucional para la fotografía del equipo; su publicación debe quedar sujeta a aprobación.
- Se requiere definir si la recuperación debe admitir usuario, cómo se entrega código fuera de demo, cómo se muestra ayuda/contacto institucional, si existe administración de padrón RUDE, si Secretaría necesita pantalla de licencias y qué usuarios acceden al historial como asesor.
- Se requiere reconciliar los términos “lectura por familia” y el registro por usuario antes de diseñar cifras ejecutivas.
- `AUDITORIA_MVP.md` contiene referencias al estado previo a Fase 1/1.1 y debe leerse como registro histórico, no como descripción actual de la portada.

### Verificación de alcance

Este documento contiene las catorce secciones solicitadas. Se creó exclusivamente `AUDITORIA_UX_ROLES.md`; no se modificó código, configuración, base de datos ni documentación previa. Se conservaron `frontend/src/views/PublicHomeView.vue` modificado y `frontend/public/images/` sin seguimiento, observados al inicio.
