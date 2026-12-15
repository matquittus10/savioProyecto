# Auditoría y plan de rediseño de dashboards por rol — Fase 3

**Fecha de revisión:** 15 de diciembre de 2026

**Tipo:** auditoría estática del repositorio. No se modificó código, configuración, datos ni contratos; no se inició la aplicación ni se ejecutaron pruebas.

## Convenciones de evidencia

- **[Comprobado]** observado en el código actual del frontend o backend.
- **[Documentado]** requisito o capacidad descrita en los documentos del proyecto. Su presencia documental no prueba por sí sola el comportamiento en producción.
- **[Propuesta]** organización conceptual para una futura implementación. No implica autorización para cambiar lógica, permisos o contratos.
- **[Pendiente]** contradicción o supuesto que requiere definición institucional, técnica o validación con usuarios.

Las referencias a vistas y rutas se dan con archivo y líneas aproximadas del estado inspeccionado. Esta evaluación no incluye reproducción visual en navegador, medición, pruebas con usuarios, contraste automatizado ni pruebas de API. Los únicos cambios del repositorio para esta tarea son este informe; se conservaron los cambios preexistentes.

## 1. Objetivo y alcance

Preparar el rediseño posterior de los seis paneles privados para que cada persona llegue a una experiencia orientada a sus responsabilidades, con bienvenida contextual, información prioritaria y acceso claro a sus tareas frecuentes. La auditoría contrasta las vistas actuales con los requisitos, el contrato API y las autorizaciones visibles en backend.

No se implementó ningún cambio. Se preservan las funciones, reglas de negocio, endpoints, modelos y restricciones por rol. Si un objetivo requiere datos o funciones que hoy no están expuestos en una vista o contrato, se identifica como dependencia, no se simula.

## 2. Documentos consultados

- `AUDITORIA_MVP.md`: arquitectura, inventario estático, riesgos y estado histórico del MVP.
- `AUDITORIA_UX_ROLES.md`: análisis UX previo por perfil, hallazgos y recomendaciones anteriores.
- `docs/dominio.md`: actores, responsabilidades, reglas RN-01 a RN-07 y casos de uso CU-01 a CU-11.
- `docs/api.md`: endpoints, roles declarados, datos y operaciones disponibles.
- `AGENTS.md`: límites de arquitectura, privacidad, RBAC, anti-IDOR, cero rankings y reglas institucionales.
- `README.md`: resumen de módulos y arquitectura declarada.
- `FASE_2_CAMBIOS.md`: alcance declarado de la Fase 2 y verificaciones reportadas.
- Como contexto adicional: `docs/qa-plan.md`, `docs/security-plan.md` y `docs/operaciones.md`.
- Código actual: `frontend/src/App.vue`, `frontend/src/router/index.js`, stores y cliente Axios, seis vistas por rol, estilos globales y rutas/controladores/servicios/modelos de los módulos involucrados.

**[Comprobado]** No se encontró un documento separado que defina arquitectura frontend o requisitos de producto más completo que `docs/dominio.md`, `docs/api.md`, `README.md` y `AGENTS.md`. Las necesidades de presentación se contrastaron con las vistas existentes.

**[Pendiente]** `AUDITORIA_MVP.md` y partes de `AUDITORIA_UX_ROLES.md` describen una versión anterior a las fases 1, 1.1 y 2. Por ejemplo, la auditoría MVP dice que `/` redirige a `/login`; hoy el router presenta la portada pública en `/`. Para esta fase prevalece el código actual; esos documentos se usan como historial y no como descripción vigente cuando hay discrepancia.

## 3. Arquitectura frontend y backend relevante

### Frontend

- **[Comprobado]** Vue 3 + Vite monta una SPA desde `frontend/src/main.js`; Vue Router declara una ruta para portada, login y cada rol en `frontend/src/router/index.js:12-21`.
- **[Comprobado]** El guard de `router/index.js:29-50` restaura la sesión mediante `auth.cargarSesion()`, redirige a login si no hay sesión y a la ruta propia si el rol no coincide. Esta navegación de cliente no reemplaza la autorización del backend.
- **[Comprobado]** `authStore.js` expone `rutaInicial` a partir de `RUTAS_POR_ROL`; el token no se administra en una vista. `services/api.js` concentra Axios y credenciales de sesión.
- **[Comprobado]** `App.vue:3-5` deja que la portada use su propio shell. Para login y paneles, `App.vue:6-55` provee marca textual, portada pública, nombre y rol, enlace “Inicio del panel”, logout, aviso global y footer ético. Esto incorpora una parte central de la Fase 2.
- **[Comprobado]** El enlace “Inicio del panel” dirige a la ruta inicial del rol (`App.vue:19-25`), que actualmente es la misma URL que contiene el panel. Como las pestañas se guardan en refs locales, ir a esa misma ruta no garantiza que la vista regrese a su pestaña inicial ni crea una portada interna separada.
- **[Comprobado]** Cada dashboard combina plantilla, estado reactivo, llamadas Axios y manejadores en su propio `.vue`. No se encontró una carpeta de componentes Vue compartidos para navegación de sección, estados de carga o contenido vacío. Las seis vistas reutilizan clases CSS globales (`card`, `tabs`, `stat-card`, botones, tablas, badges).
- **[Comprobado]** Las pestañas son botones con estado visual `.activo`, no rutas internas. No exponen de forma uniforme semántica `tablist`/`tab`/`tabpanel`, estado seleccionado o controles de teclado propios del patrón ARIA.
- **[Comprobado]** El shell y la hoja global ya tienen estilos responsive para la cabecera de Fase 2. Eso no acredita que las tablas, formularios y pestañas de cada dashboard sean utilizables en todos los anchos; no se probó en dispositivos.

### Integración backend

El recorrido normal es vista Vue → `services/api.js` → ruta Express → controlador → servicio → modelo/SQLite. Los routers montados en `backend/src/app.js:45-50` separan autenticación, académico, portal, Regencia, comunicados y gestión. La capa API define `autenticar`/`requerirRoles(...)` y los servicios validan pertenencia/asignaciones en operaciones sensibles. Ocultar una opción en UI no concede ni sustituye permiso.

**Límite importante:** la lista de roles admitidos por una ruta indica qué permite técnicamente el backend; no demuestra que cada una de esas capacidades pertenezca al trabajo diario documentado para ese actor. La propuesta de interfaz se limita a funciones justificadas por requisitos y rutas existentes.

## 4. Rutas y punto de entrada actual

| Perfil | Ruta | Vista | Estado/pestaña inicial comprobada |
|---|---|---|---|
| Dirección | `/director` | `DirectorView.vue` | `comunicados`; bandeja de revisión |
| Secretaría Académica | `/secretaria` | `SecretariaView.vue` | `sie`; exportación y filtro académico |
| Regencia | `/regente` | `RegenteView.vue` | `porteria`; registro de asistencia |
| Docente | `/docente` | `DocenteView.vue` | `notas`; planilla de calificaciones |
| Estudiante | `/estudiante` | `EstudianteView.vue` | `notas`; avance propio |
| Familia/apoderado | `/apoderado` | `ApoderadoView.vue` | `resumen`; información del primer representado |

Las rutas y componentes se importan en `frontend/src/router/index.js:3-20`; los refs iniciales aparecen en los scripts de cada vista. No existe rol separado de administración. La “portada pública” `/` no debe confundirse con la futura bienvenida privada de un dashboard.

## 5. Análisis individual por perfil

### 5.1 Dirección General

**Actual — [Comprobado].** `DirectorView.vue:4-15` muestra el título y tres pestañas: Comunicados, Reportes de lectura y Riesgo. Inicia en la bandeja de aprobación (`tab = 'comunicados'`). La vista consume `GET /comunicados` y `GET /academico/riesgo`; al seleccionar, permite `PATCH /comunicados/:id/revision` y `GET /comunicados/:id/reporte-lectura` (`:117-158`). No tiene saludo personal ni panel inicial agregado.

- **Qué necesita consultar y tareas frecuentes [Documentado]:** aprobar o devolver comunicados con comentario, revisar constancias de lectura y consultar alerta interna de rezago `< 51` (`docs/dominio.md`, actor director; `docs/api.md`, módulos M2/M5). La cola de aprobación es la acción inmediata de mayor prioridad; después, reportes y seguimiento.
- **Módulos que corresponden:** revisión de comunicados, reporte de lectura, seguimiento de riesgo. El backend también autoriza a Dirección para historial disciplinario, resumen/directorio de Regencia, cursos/planillas y creación de calendario, pero la vista actual no presenta esas áreas y no todas son responsabilidades primarias explícitas en el perfil.
- **Información restringida:** identificadores y calificaciones de estudiantes, detalle de lecturas por familia y, en particular, historial disciplinario. No resumir ni convertir los datos en comparativas entre menores. La disciplina debe tener un acceso explícito y conservar el permiso actual.
- **Bien implementado:** separación funcional de comunicados, lectura y riesgo; se distingue “pendiente” de “publicado”; la bandeja tiene estado vacío para pendientes (`DirectorView.vue:19-58`); la cifra de riesgo es interna.
- **A reorganizar:** tres áreas tienen el mismo patrón de pestaña y no hay contexto de bienvenida ni prioridad visible fuera de seleccionar pestaña. La aprobación se muestra como trabajo inmediato sin una portada que anticipe pendientes; el reporte requiere abrir comunicado para consultar detalle. La carga inicial y acciones de carga no muestran estados locales uniformes de error/espera.
- **Capacidades documentadas sin acceso visible:** Dirección tiene consulta/registro de historial disciplinario en el contrato (`GET/POST /regencia/disciplina`), pero no en `DirectorView.vue`. Es una ausencia de UI, no una autorización para incorporarla sin revisar manejo confidencial. El acceso a cursos y planillas que aparece en el RBAC no es requisito de dashboard demostrado en el dominio.
- **Resumen seguro posible:** cantidad de comunicados en `pendiente_aprobacion` calculada de los datos ya cargados; accesos directos al reporte elegido y filtro `<51`. No añadir totales generales de estudiantes, porcentajes no solicitados o ranking.

**Propuesta — [Propuesta].** Encabezado “Dirección General” con persona autenticada; primera sección compacta de pendientes de aprobación y acción “Revisar”; debajo, accesos separados a lectura y seguimiento interno. La cuenta de pendientes puede derivarse del arreglo existente tras carga exitosa. Mantener disciplina fuera del resumen y solo dentro de un módulo confidencial si se aprueba su presencia en UI.

### 5.2 Secretaría Académica

**Actual — [Comprobado].** `SecretariaView.vue:4-16` muestra “Gestión Administrativa y Cierre SIE” y cuatro pestañas: SIE, Trámites, Comunicados y Validaciones. Inicia en SIE. `cargarTodo()` solicita cursos, trámites, cambios de contacto y retiros temporales en paralelo (`:179-185`); el riesgo se carga por separado (`:193-198`). Las acciones incluyen CSV SIE, estados de trámite, redacción de comunicado, validación de teléfono y retiro (`:82-155, :200-255`).

- **Qué necesita consultar y tareas frecuentes [Documentado]:** tramitar solicitudes, redactar avisos oficiales/urgentes, validar cambios de teléfono y retiros del día, registrar licencias, consultar alertas internas y exportar consolidado SIE sin retirados. La cola pendiente debe priorizarse según urgencia operativa; la exportación es una tarea importante pero no necesariamente una bienvenida diaria.
- **Módulos que corresponden:** trámites, validaciones, comunicados, riesgo y exportación SIE. La API también permite crear eventos de calendario y registrar licencias para este rol; la vista no tiene entrada para calendario ni licencia (`gestionRoutes.js`, `regenciaRoutes.js`).
- **Información restringida:** RUDE, identidad/contactos de menores y familias, calificaciones, solicitudes y observaciones. No llevar esos datos a tarjetas visibles en zonas compartidas ni a una portada pública.
- **Bien implementado:** cuatro dominios de trabajo están diferenciados; se filtra riesgo por curso/trimestre y la interfaz comunica que el SIE excluye retirados; trámites, comunicados y validaciones conservan acciones específicas.
- **A reorganizar:** inicia en exportación y lista de riesgo, mientras las bandejas de trámite/validación requieren cambio de pestaña. No hay resumen priorizado de pendientes ni estados de carga/error comunes. La carga en `Promise.all` hace que un fallo inicial pueda impedir que se asignen todos los datos, sin alternativa visual de reintento.
- **Capacidades documentadas sin acceso visible:** `docs/dominio.md` asigna administración del padrón RUDE y registro de licencias a Secretaría. La ruta de licencias permite `POST`, pero no hay formulario en `SecretariaView.vue`. No se encontró endpoint CRUD de padrón RUDE en `docs/api.md` ni en routers actuales; por tanto, esa gestión requiere especificación y trabajo API separados. La creación de eventos de calendario está permitida por `gestionRoutes.js`, pero no figura en el panel de Secretaría.
- **Resumen seguro posible:** conteos de trámites/contactos/retiros pendientes derivados de respuestas ya cargadas, con texto “pendiente” y filtro visible. No mostrar totales de riesgo de toda la institución como KPI sin acordar audiencia y denominador.

**Propuesta — [Propuesta].** Inicio con bandejas pendientes como foco; accesos de primera línea a Trámites y Validaciones; áreas de Comunicados y Académico/SIE separadas. Mostrar conteos solo después de respuestas correctas y calculados de los arreglos existentes. Mantener licencia/calendario como dependencia de vista; RUDE se marca “sin acceso implementado” hasta que exista contrato confirmado.

### 5.3 Regencia

**Actual — [Comprobado].** `RegenteView.vue:4-44` muestra identidad funcional, resumen diario de presentes/faltas/atrasos/licencias y cuatro pestañas, iniciando en Portería. `GET /regencia/resumen-dia` y `GET /regencia/directorio` cargan en `onMounted` (`:208-216, :279-281`). Portería permite buscar y marcar presente/atraso/falta; hay una ventana de deshacer de cinco segundos. Otras vistas muestran directorio/autorizados, registro de licencias e historial disciplinario confidencial (`:48-180`).

- **Qué necesita consultar y tareas frecuentes [Documentado]:** asistencia y atrasos durante recepción, verificar persona autorizada para retiro, registrar licencia y gestionar seguimiento disciplinario con confidencialidad. La búsqueda/registro son acciones de prioridad inmediata; el resumen del día ayuda a orientar, pero no reemplaza la ficha de una consulta.
- **Módulos que corresponden:** Portería, Directorio y retiros, Licencias, Disciplina.
- **Información restringida:** teléfonos de emergencia, CI, autorizados de retiro, observaciones médicas y expedientes disciplinarios. Disciplina solo debe conservar la autorización actual de backend (Regencia y Dirección según `AGENTS.md` y rutas).
- **Bien implementado:** resumen diario visible sobre los módulos; botones táctiles específicos; búsqueda de directorio; permiso de retiro distinguido; deshacer temporal ante toque accidental; licencia y disciplina están en áreas distintas.
- **A reorganizar:** el encabezado no identifica a la persona ni ofrece una bienvenida contextual. `horaRegistro` inicia en `07:47` (`:196`), lo que parece un dato de demostración y puede llevar a marcar con hora incorrecta si no se cambia; debe validarse si el campo representa hora real introducida por el operador o selección deliberada. El nombre de pestaña “< 5s” expresa una meta sin medición actual. Falta un estado de búsqueda/carga/vacío/error uniforme. La vista concentra lista y expedientes sensibles bajo un mismo nivel visual.
- **Capacidades documentadas sin acceso visible:** las tareas centrales del rol sí tienen accesos visibles. No se identificó un hueco de módulo principal de Regencia; la diferencia entre docentes asesores con disciplina en `docs/dominio.md` y límite a Regencia/Dirección en `AGENTS.md`/rutas es una contradicción de requisitos, no un acceso que deba habilitarse desde UI.
- **Resumen seguro posible:** los cuatro contadores existentes de `GET /regencia/resumen-dia`. Mostrar su fecha de referencia/estado de carga si el contrato los entrega; no deducir ausencias, riesgos o rankings no devueltos.

**Propuesta — [Propuesta].** Mantener resumen diario y búsqueda/acciones rápidas de portería arriba; Directorio y Licencias como tareas secundarias; Disciplina en sección separada con aviso de confidencialidad. Conservar el undo existente y evitar cualquier paso adicional en el registro de asistencia. Validar el origen del valor de hora antes de cambiar su presentación.

### 5.4 Docente

**Actual — [Comprobado].** `DocenteView.vue:4-43` abre “Gestión Pedagógica y Seguimiento”, una banda de borrador/desconexión y cuatro pestañas: calificaciones, CSV, calendario/guías y mensajes/horario. La primera es la planilla. El flujo carga asignaciones y planilla y luego mensajes (`:298-324, :440`); utiliza `borradorLocal.js` y `PUT /academico/calificaciones`, importa CSV y crea eventos/guías, configura horario y responde mensajes (`:334-439`).

- **Qué necesita consultar y tareas frecuentes [Documentado]:** seleccionar asignación y trimestre, revisar notas/licencias vigentes, editar/importar calificaciones, publicar guías/eventos y atender mensajes/citas en su horario. Planilla y borradores requieren prioridad; agenda y comunicación son tareas de continuidad.
- **Módulos que corresponden:** Notas, importación CSV, Calendario/Guías, Mensajes/Horario. La lista de riesgo y licencias tienen permisos/visibilidad definidos en documentos/API; licencias vigentes ya aparecen dentro de la planilla, mientras no existe sección propia para ellas.
- **Información restringida:** notas, RUDE, nombres de estudiantes, licencias médicas, mensajes de familias. La planilla debe limitarse a las asignaciones del docente y mantener la autorización backend.
- **Bien implementado:** dimensiones bolivianas y validación en pantalla; estudiantes retirados excluidos en respuesta esperada; borrador local diferenciado del estado local; licencia vigente presentada junto al estudiante; formulario de CSV informa las filas rechazadas; endpoint valida asignación.
- **A reorganizar:** inicia directamente en tabla operativa amplia. La tabla incluye ocho columnas y exige recorrido horizontal en pantallas estrechas. Cuatro áreas funcionales compiten en pestañas de igual peso; no hay saludo ni lista de asignaciones como orientación inicial. Las bandas afirman “Se enviarán al volver la señal” y “sincronizar en la nube”; en el código visible, el borrador se conserva en el dispositivo y hay botón manual “Sincronizar ahora” (`:7-28, :70-78, :350-381`), no se encontró sincronización automática al volver la conexión. El toggle de red es explícitamente de demo y se repite. Debe aclararse el copy antes del rediseño, sin alterar el mecanismo offline en esta auditoría.
- **Capacidades documentadas sin acceso visible:** el contrato da acceso al docente a `GET /academico/riesgo`; no hay un módulo separado para consultar la lista, aunque las notas individuales muestran estado y la planilla muestra licencias vigentes. No debe añadirse una nueva sección sin validar el caso pedagógico y la audiencia.
- **Resumen seguro posible:** asignaciones devueltas por `GET /academico/cursos`; estado del borrador para asignación/trimestre seleccionado; datos de la planilla ya consultada. No mostrar nombre/nota del estudiante en notificaciones o resumen fuera de la pantalla de trabajo.

**Propuesta — [Propuesta].** Bienvenida breve con nombre/rol y asignaciones; botón “Continuar con planilla” para la asignación elegida; estado “borrador en este dispositivo” y acción manual de sincronización, sin prometer envío automático; bloques de Agenda/Guías y Mensajes/Horario como navegación secundaria. La tabla conserva edición y dimensiones, con adaptación accesible por pantalla; no se simplifica quitando datos o reglas.

### 5.5 Estudiante

**Actual — [Comprobado].** `EstudianteView.vue:2-16` identifica al estudiante por nombre, curso y RUDE y declara que el seguimiento es privado/sin rankings. Presenta tres pestañas: notas, calendario/guías y asistencia/licencias; abre en notas. El `onMounted` carga en paralelo `/portal/mi-resumen`, `/gestion/calendario` y `/gestion/guias` (`:98-124`). La descarga de guía construye un `Blob` `text/plain` desde `contenido_texto` (`:106-114`).

- **Qué necesita consultar y tareas frecuentes [Documentado]:** avance propio con etiqueta “En proceso / recuperable”, licencias/asistencia y próximas evaluaciones, entregas y guías de su curso. La lectura es personal; no requiere acciones de escritura académica.
- **Módulos que corresponden:** Mi avance, Calendario/Guías y Asistencia/Licencias.
- **Información restringida:** únicamente información académica propia y recursos permitidos del curso. Nada de promedios de grupo, posiciones, nombres/notas de pares ni datos disciplinarios.
- **Bien implementado:** encabezado personal; frase explícita de privacidad; módulos concisos; nota no punitiva; mensajes de ausencia de licencias y guías con detalles de materia.
- **A reorganizar:** no hay bienvenida contextual ni próxima tarea destacada; la tabla de notas domina el primer pantallazo. Los estados vacíos para notas y eventos no son uniformes; fallo de `Promise.all` no se presenta como error recuperable. “Próximos exámenes y entregas” itera el calendario cargado y no se ve una selección/orden temporal en la vista. El contrato habla de guías livianas/PDF, mientras la descarga frontend crea texto plano; validar formato real y extensión antes de prometer PDF.
- **Capacidades documentadas sin acceso visible:** el módulo de comunicados permite a estudiantes consultar y registrar lectura según `docs/api.md` (`GET /comunicados`, `POST /comunicados/:id/leer`), pero `EstudianteView.vue` no consume ese módulo. Confirmar con producto si los estudiantes deben recibir comunicados antes de incorporar acceso.
- **Resumen seguro posible:** próximo evento más cercano del calendario ya cargado, si la respuesta incluye fecha; número de guías disponibles; etiqueta personal de sus notas. No calcular percentiles, promedios comparativos ni alertas entre estudiantes.

**Propuesta — [Propuesta].** Inicio “Hola, [nombre]” con una sección propia de “Lo próximo” solo si existe un evento real cargado, acceso a Mi avance, Agenda/Guías y Asistencia. Tratar comunicados como decisión pendiente de audiencia y mantenerlos separados de datos de otros estudiantes.

### 5.6 Familia / Padre / Madre / Apoderado

**Actual — [Comprobado].** `ApoderadoView.vue:4-50` abre con “Hola, familia”, selector del estudiante vinculado/parentesco/permiso y cinco pestañas: resumen, avisos, trámites, mensajes y calendario. El resumen utiliza cuatro valores semanales y muestra notas, asistencia/licencias y citaciones (`:54-127`). Las demás secciones gestionan comunicados/lectura, trámites, retiro temporal, cambio de teléfono, mensajería/citas y calendario (`:130-274`). `cargarTodo()` obtiene representados y luego resumen/listas de servicios (`:308-339`).

- **Qué necesita consultar y tareas frecuentes [Documentado]:** cambiar entre hijos/representados, leer avisos, revisar avance y asistencia, hacer seguimiento de trámites y próximos eventos, y contactar al docente. Solicitud de retiro temporal únicamente para vínculo con permiso `puedeRetirar`.
- **Módulos que corresponden:** Resumen familiar multihijo, Avisos, Trámites, Mensajes/Citas y Calendario. Las operaciones de cambio de teléfono y retiro aparecen dentro de Trámites.
- **Información restringida:** solo estudiante vinculado seleccionado, su información de notas/asistencia/licencias y avisos de cursos correspondientes. Verificar servidor mediante anti-IDOR; al cambiar de representado no deben quedar visibles datos viejos en formularios o resúmenes. No combinar hijos en cifras ni rankings.
- **Bien implementado:** selector expone parentesco y permiso; datos se presentan para el hijo seleccionado; cuatro resúmenes ya definidos por API; solicitudes de retiro se condicionan al permiso; comunicados permiten marcar lectura; los tabs incluyen un contador de avisos no leídos.
- **A reorganizar:** aunque es el panel con más contexto inicial, “Hola, familia” no personaliza a la persona autenticada. Cinco pestañas contienen flujos diferentes y la pestaña de trámites reúne solicitudes escolares, retiro y contacto. La carga depende primero de representados y luego de varias peticiones; el fallo puede dejar la pantalla sin explicación/reintento. El selector debe quedar claramente asociado a todo dato/acción al cambiar de hijo.
- **Capacidades documentadas sin acceso visible:** no se identificó un hueco central del perfil familiar: el flujo existente incluye resumen, comunicaciones, trámites, retiro, cambio de contacto, mensajes y calendario. Validar si “guías” deben ser visibles a familia; el contrato permite lectura autenticada por curso, pero el panel no las solicita.
- **Resumen seguro posible:** preservar los cuatro indicadores actuales para el representado activo, avisos no leídos, próximas fechas de su calendario y estado de sus trámites; mostrar siempre el nombre/curso del estudiante activo junto al resumen y las acciones.

**Propuesta — [Propuesta].** Encabezado personal y selector persistente de estudiante; resumen de ese representado con avisos/pendientes y calendario cercano; accesos directos a Avisos, Seguimiento, Trámites y Comunicación. Mantener separados datos por hijo y permisos. No crear un resumen familiar acumulado ni añadir acciones a cuentas de solo consulta.

## 6. Matriz comparativa de necesidades y funciones

| Perfil | Prioridad al entrar | Consultas habituales | Tareas frecuentes | Resumen derivable de fuentes existentes | Restricción clave |
|---|---|---|---|---|---|
| Dirección | Aprobaciones pendientes | Reporte de lectura, riesgo interno | Aprobar/devolver, inspeccionar reporte | Pendientes ya incluidos en `GET /comunicados` | Disciplina e información académica solo institucional autorizada; cero ranking |
| Secretaría | Bandejas que requieren acción | Estado de trámites/validaciones, riesgo por filtro, SIE | Actualizar trámite, validar, redactar, exportar | Conteos de respuestas ya cargadas, si llegan correctamente | RUDE, menores, contactos y solicitudes; no hay CRUD RUDE documentado |
| Regencia | Operación de portería | Asistencia del día, autorizaciones | Buscar, registrar, deshacer, licencia | Contadores `GET /regencia/resumen-dia` | Contactos, salud y disciplina confidenciales |
| Docente | Continuar asignación/planilla | Notas propias de curso, licencias vigentes, mensajes | Registrar/importar, publicar guía/evento, responder | Asignaciones, planilla activa y estado local | Asignaciones autorizadas; distinguir borrador local de API |
| Estudiante | Próximo hito + avance propio | Notas, asistencia/licencias, calendario/guías | Consultar/descargar | Próximo evento/guías de respuestas existentes | Solo expediente propio; sin rankings |
| Familia/apoderado | Representado activo, aviso/pendiente | Resumen, comunicados, trámite, agenda | Leer, solicitar, consultar, escribir | Indicadores del estudiante seleccionado y estados propios | Vínculo y `puedeRetirar`; sin datos agregados entre menores |

La misma tarjeta genérica con botones para cada rol no representa estas diferencias: algunas personas trabajan con expedientes y acciones persistentes; otras consultan únicamente su propio avance. Se debe compartir el sistema visual y el shell, no copiar la misma composición o densidad a los seis perfiles.

## 7. Problemas UX/UI comprobados y evidencia

| Prioridad | Hallazgo comprobado | Evidencia y efecto |
|---|---|---|
| Alta | Cinco perfiles aterrizan en una operación/tabla antes de recibir contexto. | `tab` inicial en Dirección, Secretaría, Regencia, Docente y Estudiante apunta a comunicados/SIE/portería/notas; solo Familia abre en resumen. La ruta no tiene un estado separado de bienvenida. |
| Alta | El “Inicio del panel” de Fase 2 comparte la ruta con el panel operativo. | `App.vue:19-25`; pestañas locales no quedan en URL, por tanto el enlace no crea una portada dashboard ni garantiza restablecer tab. |
| Alta | No hay navegación por módulo que persista entre las pestañas. | Las seis vistas usan `ref('…')` y botones con click/clase activa; recargar vuelve al tab por defecto y URL no permite compartir sección. |
| Alta | Estados de error/carga inicial no son coherentes. | `onMounted`/`Promise.all` de las vistas no manejan de forma común rechazo, carga, reintento y vacío. Hay vacíos específicos en Director/Secretaría, pero no un patrón transversal. |
| Alta | Experiencias con datos personales comparten superficie visual con panel inicial. | RUDE/notas/licencias/contactos/discipline aparecen dentro del mismo dashboard; requiere contexto y separación para evitar exposición incidental. |
| Media | Semántica de selección de pestaña es mayormente visual. | Botones `.tab-btn.activo`, sin `aria-selected`, `aria-controls` o panel asociado como patrón de tabs. CSS global da foco visible, pero no resuelve la relación/estado anunciados. |
| Media | Los módulos tienen diferente tamaño y frecuencia, pero igual peso en tabs. | Dirección 3 áreas, Secretaría 4, Regencia 4, Docente 4, Estudiante 3 y Familia 5; no hay jerarquía por pendientes/frecuencia ni orden visible a partir de la actividad. |
| Media | Densidad y tablas son riesgos en móvil. | Planilla Docente tiene ocho columnas y entradas editables; Dirección/Secretaría/Familia también muestran tablas. Existe `.tabla-wrapper` con overflow, pero no se comprobó operación en móvil ni navegación de teclado de la tabla. |
| Media | El borrador docente no debe presentarse como sincronización automática/nube. | `DocenteView.vue:7-28, 70-78, 350-381` guarda localmente y ofrece botón manual “Sincronizar ahora”; el mensaje dice que se enviará al volver la señal y menciona nube. Requiere corregir expectativa en futura capa de presentación o validar infraestructura/proceso. |
| Media | Algunos requisitos del dominio no tienen UI, aunque sí parte del backend. | Licencias para Secretaría, disciplina para Dirección, comunicados para Estudiante y calendario/eventos para Secretaría no aparecen en sus vistas actuales. Padrón RUDE no tiene API visible para implementar desde frontend. |
| Media | Contratos/copy de algunas funciones tienen ambigüedad. | Guías documentadas como descargables/PDF frente a blob `text/plain`; lecturas “por familia” en dominio frente a datos/modelo con lectura por usuario (hallazgo previo de `AUDITORIA_MVP.md`); confirmar antes de presentar métricas. |
| Baja | Consistencia visual de bienvenida, jerarquía y navegación incompleta. | Vistas tienen títulos de rol y clases compartidas, pero no un patrón común de saludo, actividad, pendientes, vacío, carga y navegación local. Fase 2 mejoró shell y footer, no diseñó dashboards. |

No se declara incumplimiento WCAG o desbordamiento visual probado: falta una validación con navegador, teclado, lector de pantalla y tamaños reales. El hallazgo es la ausencia/inconsistencia estática de mecanismos y la necesidad de medir.

## 8. Funcionalidades documentadas sin acceso visible

| Perfil | Función en documentos/API | Estado UI actual | Dependencia antes de diseñarla |
|---|---|---|---|
| Secretaría | Administrar padrón RUDE (`docs/dominio.md`, rol secretaria) | No existe módulo en `SecretariaView.vue`; no aparece CRUD RUDE en `docs/api.md` ni routers inspeccionados | Especificar flujo/contrato con producto y backend; no crear UI falsa |
| Secretaría | Registrar licencia (`docs/dominio.md`; `POST /regencia/licencias` acepta secretaria) | No hay formulario de licencia en la vista | UI futura podría usar ruta existente; validar datos, auditoría y proceso operativo |
| Secretaría | Crear evento/calendario (`POST /gestion/calendario`, rol secretaria) | No hay área calendario en `SecretariaView.vue` | Confirmar uso real y contexto; no ampliar permisos |
| Dirección | Consultar/registrar disciplina (`GET/POST /regencia/disciplina`, rol director) | Sin módulo visible en `DirectorView.vue` | Definir necesidad de acceso y controles de confidencialidad; aclarar discrepancia de asesores |
| Estudiante | Leer comunicados (`GET /comunicados`, `POST /comunicados/:id/leer`, roles apoderado/estudiante) | Sin pestaña ni carga de comunicados en `EstudianteView.vue` | Validar audiencia/flujo y trazabilidad antes de añadir acceso |
| Docente | Consultar listado de riesgo (`GET /academico/riesgo`, rol docente) | Sin módulo de lista de riesgo; la planilla sí refleja estado de notas y licencias vigentes | Confirmar que esta consulta es parte de su flujo; mantener indicador individual, no comparativo |
| Familia | Consultar guías (`GET /gestion/guias`, autenticado/filtrado por curso en contrato) | No carga guías en `ApoderadoView.vue` | Validar si es objetivo de experiencia familiar y resolver formato real de guía |

El dominio afirma que docentes asesores asignados pueden ver historial disciplinario; `AGENTS.md` declara acceso exclusivo a Regencia y Dirección, y `regenciaRoutes.js` requiere esos dos roles. **No habilitar por diseño**: es contradicción que requiere decisión explícita de seguridad/producto. La interfaz nunca puede ampliar RBAC.

Las autorizaciones adicionales que aparecen en rutas técnicas (por ejemplo curso/planilla de Dirección o Secretaría) no se consideran automáticamente requisitos de navegación. La matriz muestra brechas documentadas con evidencia explícita y señala dónde falta validación.

## 9. Propuesta conceptual por perfil

Estas son composiciones, no nuevos módulos ni contratos. Los conteos solo se proponen cuando pueden derivarse de respuestas ya consumidas; mostrar “sin pendientes” únicamente después de carga exitosa, nunca como sustituto de error.

| Perfil | Composición propuesta | Fuente permitida | Motivo y límites |
|---|---|---|---|
| Dirección | Saludo/rol; bandeja de comunicados pendientes con acción principal; accesos diferenciados a reportes de lectura y seguimiento `<51`; disciplina aparte y confidencial si se valida su lugar en UX | `GET /comunicados`, `/academico/riesgo`, `/reporte-lectura`; disciplina solo ruta autorizada actual | Pone decisión más frecuente primero. No sumar estudiantes/riesgos en una métrica comparativa ni resumir expedientes disciplinarios. |
| Secretaría | Saludo/rol; bandeja de trámites/validaciones con pendientes derivados; accesos a comunicados y área académico/SIE; licencias como tarea solo si se incorpora formulario existente; RUDE se identifica como pendiente de producto/API | Respuestas actuales de trámites, cambios, retiros, cursos, riesgo y endpoint SIE | Separa administración diaria de exportación y evita mostrar padrón como disponible sin contrato. |
| Regencia | Rol/fecha; resumen actual del día; búsqueda y botones de portería arriba; accesos claros a Directorio, Licencias y Disciplina confidencial; undo siempre cercano a la acción | `/regencia/resumen-dia`, `/regencia/directorio`, rutas de asistencia/licencia/disciplina existentes | Optimiza operación rápida y mantiene reversión; proteger teléfonos, observaciones médicas y expedientes. |
| Docente | Saludo; selección de asignación y “Continuar planilla”; estado explícito de borrador local; navegación secundaria a CSV, Agenda/Guías y Mensajes/Horario | `/academico/cursos`, planilla de asignación, borrador local actual, calendario/guías/mensajes ya usados | Reduce carga inicial sin eliminar planilla. No prometer sincronización automática ni mostrar riesgo agregado. |
| Estudiante | Saludo personal; bloque “Lo próximo” solo con evento devuelto; Mi avance propio; Agenda/Guías; asistencia/licencias; comunicados solo tras decidir audiencia | `/portal/mi-resumen`, `/gestion/calendario`, `/gestion/guias`; comunicados si se confirma | Da orientación sin acciones administrativas ni comparación. Mantener el estado pedagógico no punitivo. |
| Familia/apoderado | Saludo por persona autenticada; selector de estudiante fijo y contexto de permiso; avisos y pendientes del estudiante activo; resumen semanal; accesos a trámites, comunicación y calendario | `/portal/representados`, resumen del estudiante activo, comunicados, trámites, mensajes, horarios, calendario existentes | Mantiene explícito qué estudiante se consulta y permite; no agregar métricas entre hermanos ni acciones de retiro a vínculos de solo consulta. |

No todos requieren actividad reciente: puede mostrarse solo donde existe un registro real utilizable y pertinente. Ninguna vista debe completar huecos con datos de muestra presentados como actividad real.

## 10. Navegación compartida propuesta

1. Conservar el shell Fase 2: marca institucional, enlace a `/`, nombre y rol, acción de cierre y acceso al panel propio.
2. Hacer que el panel raíz de cada rol represente de verdad una bienvenida/overview o, si el diseño conserva tabs, que “Inicio del panel” lo seleccione de manera inequívoca. La solución debe respetar el guard actual.
3. Añadir navegación contextual solo con módulos existentes y autorizados para cada rol; misma gramática visual, distinto menú.
4. En escritorio, puede ser navegación lateral compacta o barra de sección; en móvil, opciones visibles/táctiles sin ocultar el contenido activo. No obligar a usar el botón Atrás.
5. Elegir con producto entre tabs accesibles locales (foco/teclado/panel anunciado y estado persistente si se requiere) o subrutas. Subrutas requieren cambiar router; esa decisión no se toma en esta auditoría.
6. Aplicar estados homogéneos de carga, vacío, error recuperable, éxito y guardado local/API, con copy claro en español.
7. Mantener `App.vue` como shell común y la API como autoridad de permisos. El menú es orientación, no mecanismo de autorización.

## 11. Componentes reutilizables posibles

Desarrollar solo al implementar, tras prototipo y revisión de accesibilidad:

- `DashboardShell` / `DashboardHeader`: encabezado del panel, saludo y rol, sin duplicar la cabecera global.
- `RoleSectionNav`: navegación contextual por rol con estado activo anunciado y versión móvil.
- `DashboardIntro`: título, propósito corto y contexto de fecha/estudiante/asignación cuando exista.
- `SummaryMetric`: valor y etiqueta accesibles para datos ya devueltos; no hace consultas ni calcula métricas de dominio.
- `TaskList` o `PrioritySection`: tareas derivadas de registros existentes con acción directa.
- `AsyncState`: carga, error con reintento, vacío confirmado y contenido listo. No absorbe lógica de permisos ni de API.
- `StatusMessage`/`StatusBadge`: estados (por ejemplo borrador local, pendiente, aprobado) con texto y color, nunca solo color.
- `ResponsiveDataTable` o presentación alternativa de filas: proteger tablas existentes y accesibilidad en pantallas pequeñas sin cambiar campos ni payloads.

Evitar una biblioteca genérica que convierta todo en tarjetas o duplique reglas. La primera iteración podría compartir dos o tres patrones que aparezcan realmente en varios perfiles, con las vistas manteniendo su jerarquía particular.

## 12. Archivos potencialmente afectados en una implementación futura

| Área de futura fase | Archivos probables | Motivo/límite |
|---|---|---|
| Shell, navegación visual y responsive | `frontend/src/App.vue`, `frontend/src/assets/styles.css`; nueva carpeta `frontend/src/components/` | Agregar navegación contextual/estados reutilizables conservando endpoints, role label y logout. |
| Paneles específicos | `frontend/src/views/DirectorView.vue`, `SecretariaView.vue`, `RegenteView.vue`, `DocenteView.vue`, `EstudianteView.vue`, `ApoderadoView.vue` | Reorganizar encabezados y jerarquía; conservar handlers y fuentes; validar por rol. |
| Pruebas de vistas | `frontend/tests/` | Cubrir navegación, datos vacíos/carga/error, acciones y restricciones por perfil; conservar suite actual de stores/login/App. |
| Subrutas profundas, solo si se decide | `frontend/src/router/index.js` y pruebas de router | Requiere prueba de guard, recarga, URL directa, historial y regreso al inicio. No es requisito para mantener una navegación de tabs accesible. |
| Nueva función sin endpoint, solo tras especificación | documentación API/dominio y los archivos correspondientes en `backend/src/routes`, `controllers`, `services`, `models`, tests | Únicamente si producto aprueba brecha como RUDE u otra función inexistente. Fuera del alcance puramente visual. |

No se anticipa necesidad de tocar stores de autenticación, reglas RBAC, modelos o contratos para una reorganización visual con las fuentes actuales. Cualquier dependencia que contradiga esto debe tratarse en una decisión separada.

## 13. Riesgos técnicos y dependencias

1. **Privacidad de menores:** calificaciones, RUDE, contactos, autorizaciones, licencias e historial disciplinario requieren mantener alcance por rol y por objeto. Resúmenes no pueden filtrar ni agregar personas fuera del contexto.
2. **RBAC y anti-IDOR:** Vue Router y menús no son controles de seguridad. No modificar ni duplicar la autoridad del backend al construir navegación.
3. **Selección familiar:** cambio rápido de hijo puede dejar datos o formularios del hijo anterior visibles si el estado no se limpia; la verificación anti-IDOR debe seguir en backend.
4. **Sincronización offline:** la vista docente conserva borrador local y acción manual; el texto actual sugiere sincronización automática. No cambiar la conducta de guardado sin pruebas específicas de `borradorLocal.js` y contrato.
5. **Llamadas y rendimiento:** varios perfiles hacen varias consultas al montar; resumen visual debe componerse con datos ya cargados cuando sea posible. No duplicar llamadas para llenar tarjetas ni crear un endpoint “dashboard” por conveniencia.
6. **Contratos incompletos:** la gestión de padrón RUDE carece de rutas API visibles; no simularla en cliente. Las funciones de licencias/calendario y comunicados de estudiante requieren decisión de experiencia, aunque existan rutas.
7. **Contradicciones de requisitos:** disciplina (docente asesor vs `AGENTS.md`/RBAC), lectura por familia vs lectura por usuario y formato PDF vs blob de texto deben cerrarse antes de representar cifras, controles o permisos.
8. **Estados transaccionales:** aprobar, publicar, marcar lectura, editar nota, marcar asistencia y solicitar retiro producen cambios persistentes. La nueva jerarquía debe conservar confirmaciones, errores y resultados reales.
9. **Accesibilidad/conectividad:** no se midieron contraste, lector de pantalla, teclado, zoom, responsive real, tamaños de tablas ni experiencia en conexión lenta. El criterio debe comprobarse, no presumirse por CSS.
10. **Datos de demostración:** evitar copiar credenciales, expedientes o actividad ficticia a nuevos resúmenes. Demos existentes deben seguir diferenciadas de información real.

## 14. Matriz de trazabilidad: requisito → perfil → propuesta

| Requisito/documento | Perfil(es) | Evidencia o estado actual | Propuesta/criterio de continuidad |
|---|---|---|---|
| RN-01 dimensiones, `<51`, recuperable, sin rankings | Docente, Estudiante, Familia, Secretaría, Dirección | Planilla docente y vistas personales; filtros internos en roles autorizados | Mostrar estado de cada expediente y uso interno autorizado; no comparación, ranking o alarma punitiva |
| RN-02 multihijo, vínculo y `puede_retirar` | Familia/apoderado | Selector y acciones condicionales en `ApoderadoView`; anti-IDOR en dominio/backend | Contexto de hijo activo persistente en resumen y formularios; respetar solo consulta/retiro |
| RN-03 asistencia, tolerancia, falta y citación | Regencia, Familia, Estudiante, Docente (licencia/planilla) | Registro/undo y resumen; datos individuales en portales; licencia visible en planilla | Priorizar portería; mostrar datos personales solo en módulo y rol pertinentes |
| RN-04 aprobación y lectura | Secretaría, Dirección, Familia; estudiante pendiente | Secretaría redacta, Dirección aprueba y Familia lee; estudiante sin UI actual | Separar cola de redacción/revisión/avisos; decidir audiencia estudiante antes de incorporarlo |
| RN-05 trámites, cambio de teléfono y retiro | Secretaría, Familia, Regencia | Familia solicita, Secretaría valida/actualiza; Regencia ve autorizados | Pendientes visibles según rol; permiso de retiro siempre junto al estudiante activo |
| RN-06 calendario, guías y mensajería horaria | Docente, Familia, Estudiante | Docente publica y responde; familia agenda/mensaje; estudiante consume agenda/guía | Reutilizar datos actuales; distinguir texto/formato y encolado; no exponer teléfono personal |
| RN-07 acceso/roles | Los seis | Router y API separan perfiles; shell Fase 2 identifica rol | Mantener guard, salida y rol; bienvenida no cambia autenticación |
| Responsabilidad de padrón RUDE | Secretaría | Documentada; sin ruta CRUD visible | Decisión de contrato/backend antes de prometer la función |
| Navegación global | Los seis | Shell Fase 2 ofrece portada e inicio de ruta del rol; no menú interno | Mantener shell y agregar módulos propios del rol con estado claro |
| Accesibilidad/conectividad limitada (RNF) | Los seis; foco en Docente/Regencia/Familia | Clases CSS y borrador local presentes; validación dinámica pendiente | Pruebas móvil, teclado, estado de red, zoom, anuncio de estado y bajo ancho de banda |

## 15. Plan recomendado para implementar la siguiente fase

### Etapa 0 — Decisiones de producto y prototipo

- Confirmar prioridades diarias con representantes de los seis perfiles.
- Definir qué es la bienvenida privada y qué conteos son realmente útiles por rol.
- Resolver audiencia de comunicados, acceso a disciplina de docentes asesores, modelo de lectura por familia/usuario, formato de guías y texto de sincronización.
- Registrar qué tareas de Secretaría son compromisos de V1 y cuáles requieren nueva API (en particular padrón RUDE).
- Prototipar escritorio/móvil y flujo de tab o subruta sin alterar servicios.

### Etapa 1 — Base compartida

- Implementar estados visuales reutilizables y navegación contextual, conservando shell/global nav Fase 2 y guard.
- Probar accesibilidad y diseño responsive en los seis perfiles con datos ficticios y casos de error/vacío.
- Acordar comportamiento del enlace “Inicio del panel” para que tenga un destino funcional inequívoco.

### Etapa 2 — Piloto operativo de Regencia

- Validar con Regencia composición de resumen, búsqueda y acciones de una mano; conservar ventana de undo y confidencialidad.
- Confirmar valor/hora de registro y evitar que una hora precargada parezca un registro real.
- Aceptar solo con prueba de búsqueda, registro, undo, licencia y estados de error/vacío.

### Etapa 3 — Docente y Estudiante

- Reorganizar primero planilla y estados del borrador sin alterar dimensiones, importación o asignación.
- Aclarar y probar reintento/sincronización manual; no afirmar envío automático sin implementación comprobada.
- Después ordenar avance personal y agenda del estudiante, decidiendo si comunicados son parte de su audiencia.

### Etapa 4 — Familia/apoderado

- Prototipar selector persistente y resumen por hijo; probar cambio de representado, permiso solo consulta, permiso retiro, avisos, trámite y mensaje.
- Garantizar vaciado/carga de datos durante cambios de estudiante y cubrir anti-IDOR en integración.

### Etapa 5 — Secretaría y Dirección

- Organizar bandejas de Secretaría y aprobación de Dirección según pendientes reales; separar trabajo de exportación y reportes.
- No incorporar padrón RUDE, accesos disciplinarios ni licencias sin especificación, autorización y fuente API existente/aprobada.
- Evaluar con personal autorizado cómo presentar datos confidenciales en un espacio compartido.

### Etapa 6 — Verificación de entrega

- Ejecutar build y suite frontend tras cada paso; cubrir API/RBAC cuando cambie integración; validar regresiones funcionales.
- Revisar seis roles en móvil/escritorio, teclado/foco/lector, navegación, estados de carga/error/vacío y texto en español.
- Verificar no rankings, aislamiento de menores, permiso de retiro, nota parcial, reglas de asistencia, privacidad disciplinaria y separación borrador local/API.

Las etapas pueden reordenarse por disponibilidad de usuarios y criticidad, pero la base común y las decisiones de permisos preceden cambios de interfaz que expongan información.

## 16. Criterios de aceptación y pruebas necesarias

### Funcionales y navegación

- Cada una de las seis rutas muestra el rol correcto y únicamente sus secciones aprobadas.
- Bienvenida y conteos provienen de los datos disponibles; una respuesta vacía y un fallo de red tienen mensajes diferentes.
- “Inicio del panel”, portada pública, selección de módulo y cerrar sesión llevan a destinos visibles y comprobables; no dependen de Atrás.
- Cambiar pestaña/módulo mantiene estado coherente al recargar o se documenta que la ruta vuelve al inicio.
- Las acciones actuales funcionan sin cambiar método, endpoint, payload ni resultado de negocio.

### Privacidad y arquitectura

- Pruebas de autorización mantienen role matrix, anti-IDOR, registro de auditoría y denegación de disciplina conforme a política final.
- Familia solo ve al representado activo y el control de retiro depende de `puede_retirar`; estudiante solo ve su información.
- Cero rankings/posiciones o comparativas entre estudiantes.
- UI no promete PDF, notificación, nube, envío automático o módulo inexistente sin fuente comprobada.
- No cambian auth store, cookies, guards ni contrato API durante una etapa declarada visual.

### Accesibilidad, responsive y estados

- Operable con teclado; foco visible; pestañas/nav con nombre, estado y relación panel; avisos de carga/éxito/error anunciados.
- Labels conectados a controles, mensajes de error asociados, contraste revisado contra WCAG AA, zoom y lector de pantalla comprobados.
- Vistas verificadas en móvil angosto, móvil grande, tablet y escritorio; sin overflow involuntario; tablas/editables mantienen navegación accesible.
- Tamaño táctil, texto y espacios validados con prueba real; patrón no depende solo de color ni hover.
- Carga, vacío confirmado, error con reintento, acción en curso y borrador local se distinguen entre sí.

### Pruebas por perfil

| Perfil | Flujos críticos mínimos |
|---|---|
| Dirección | Aprobar/devolver; reporte lectura; filtro interno; confidencialidad disciplinaria si se incorpora |
| Secretaría | Exportar sin retirados; transición de trámite; redactar comunicado; validar contacto/retiro; licencias si se añade |
| Regencia | Buscar; marcar presente/atraso/falta; undo dentro/fuera del plazo; registrar licencia; directorio; permiso disciplinario |
| Docente | Asignación autorizada; editar/validar/guardar notas; CSV atómico; borrador local/fallo/recuperación; guía/evento; respuesta horaria |
| Estudiante | Datos propios; estados de nota; calendario/guía; asistencia/licencia; sin datos de terceros |
| Familia | Cambio de hijo; parentesco y permiso; lectura; trámite; retiro aprobado/denegado; mensaje dentro/fuera de horario; calendario |

No se ejecutaron estas pruebas en esta auditoría: quedan como criterios de la siguiente fase de implementación.

## 17. Límites y verificaciones pendientes

- **[Comprobado estáticamente]** rutas, componentes, módulos usados por cada vista, llamadas visibles y roles declarados en rutas de backend.
- **[Documentado, no verificado aquí]** reglas escolares, los datos/estados esperados de cada API, la operación conectada de SQLite y los flujos de producción.
- **[Pendiente]** navegador real, layout móvil, tiempos de carga/búsqueda, pruebas con usuarios, contraste, lector de pantalla, conexión lenta y error real de red.
- **[Pendiente]** confirmar permiso institucional de acceso a disciplina para docentes asesores y la correspondencia entre lecturas por familia y por usuario.
- **[Pendiente]** confirmar política de comunicados a estudiantes, guías a familias, horario/hora precargada de Regencia, tareas de Secretaría y si requieren contratos nuevos.
- **[Pendiente]** probar guard/API con cada sesión real. La inspección de rutas no equivale a una prueba RBAC dinámica.

## Validación de alcance

Se creó únicamente `AUDITORIA_FASE_3_DASHBOARDS.md`. No se ejecutaron build ni suites porque la solicitud prohíbe modificar código y esta entrega es exclusivamente una auditoría estática. El documento identifica evidencia comprobada, requisitos, propuestas y supuestos pendientes, y preserva las fases anteriores.
