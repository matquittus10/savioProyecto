# Fase 3 — Etapa 2: dashboard docente

**Estado:** implementación frontend y verificaciones automatizadas terminadas. Revisión visual autenticada pendiente.

## 1. Diagnóstico inicial

Se contrastaron `DocenteView.vue` y sus servicios con `AUDITORIA_FASE_3_DASHBOARDS.md`, `AUDITORIA_MVP.md`, `AUDITORIA_UX_ROLES.md`, `FASE_3_ETAPA_1_REGENCIA.md`, `CORRECCIONES_REGENCIA.md`, `docs/dominio.md` y `docs/api.md`.

La vista anterior iniciaba directamente en la planilla, organizaba cuatro tareas como pestañas locales y cargaba una planilla junto con mensajes al iniciar. No tenía una orientación con las asignaciones docentes ni una sección de cursos. El CSV se pegaba en un área de texto y se enviaba directamente, sin paso visible de revisión y confirmación. Los fallos de varias operaciones no se representaban en la vista. La tabla de ocho columnas dependía del desplazamiento horizontal.

El código ya disponía de validación por dimensión, guardado local en `localStorage`, importación transaccional validada en servidor, publicación de eventos y guías, configuración de horario y respuesta a mensajes. La auditoría también advierte que el selector de desconexión es una demostración y que el borrador local no se sincroniza automáticamente.

## 2. Estructura implementada

La vista se organiza con navegación contextual por la query `seccion` de `/docente`, sin cambiar rutas globales:

| Módulo | Contenido |
|---|---|
| Inicio | Bienvenida, cantidad real de asignaciones recibidas, contexto de la planilla elegida y accesos rápidos. |
| Mis cursos | Cursos y materias que devuelve `/academico/cursos`; cada asignación abre su planilla. |
| Calificaciones | Selección de asignación y trimestre, tabla editable, validación, licencia vigente y guardado. |
| Dimensiones | Topes vigentes de Ser, Saber, Hacer, Decidir y Autoevaluación; acceso a la planilla. |
| Importar CSV | Selección de archivo o pegado, vista previa, confirmación explícita, errores del servidor y resultado. |
| Agenda y guías | Listas por curso obtenidas de los endpoints existentes y formularios para publicar evento o guía. |
| Mensajes y horario | Configuración de la franja laboral y bandeja de mensajes con estados vacíos/error y acción de responder. |

No se muestran pendientes, promedios grupales ni actividad inventada. Las asignaciones y filas de la planilla provienen de respuestas existentes.

## 3. Componentes reutilizados y nuevos

Se reutilizan `DashboardPageHeader.vue`, `DashboardModuleNav.vue`, `DashboardMetric.vue`, `DashboardAsyncState.vue` y `DashboardSaveState.vue`. No se crearon componentes compartidos nuevos; los estilos específicos quedan limitados a `DocenteView.vue`.

`DashboardSaveState` diferencia el borrador en el dispositivo, envío en curso, confirmación del servidor y error de confirmación. El aviso de confirmación permanece visible tras guardar y se retira al cambiar la planilla o editar nuevas notas.

## 4. Archivos modificados

- `frontend/src/views/DocenteView.vue`
- `frontend/tests/DocenteView.test.js` (nuevo)
- `FASE_3_ETAPA_2_DOCENTES.md` (nuevo)

## 5. Funcionalidades preservadas

- Consulta de asignaciones y planillas con `GET /academico/cursos` y `GET /academico/cursos/:cursoId/planilla`.
- Guardado con `PUT /academico/calificaciones`, incluidos los campos y dimensiones actuales.
- Validación de topes de nota y uso de borrador local por curso, materia y trimestre.
- Importación con `POST /academico/calificaciones/importar-csv`; el servidor sigue siendo responsable de validar RUDE, topes y aplicación atómica.
- Publicación con `POST /gestion/calendario` y `POST /gestion/guias`; lectura con `GET /gestion/calendario` y `GET /gestion/guias`.
- Configuración con `PUT /gestion/mi-horario`, consulta y respuesta de mensajes con `GET /gestion/mensajes` y `PATCH /gestion/mensajes/:id/responder`.
- Licencias vigentes mostradas individualmente en la fila correspondiente de la planilla.

No se cambiaron payloads, métodos HTTP, rutas ni reglas de evaluación.

## 6. Decisiones de diseño

- El punto de entrada es Inicio; las secciones quedan en la URL para que navegación y recarga mantengan el contexto.
- Mis cursos se construye solo con asignaciones devueltas por la sesión del docente.
- Dimensiones muestra los límites que ya valida el sistema; no calcula ponderaciones distintas ni agrega comparaciones.
- La vista previa CSV es informativa y muestra hasta cinco filas. La confirmación precede a la petición; la validación autoritativa y el detalle de filas rechazadas siguen viniendo del servidor.
- La tabla conserva las ocho columnas y la edición por estudiante; en pantallas estrechas se mantiene dentro de un contenedor desplazable.
- El selector de desconexión conserva su funcionalidad de demostración y queda rotulado como tal. Los textos no prometen sincronización automática.
- Eventos y guías se consultan con los endpoints de lectura existentes y se filtran por el curso elegido.

## 7. Pruebas ejecutadas y resultados

Se añadieron pruebas de componente con respuestas simuladas para navegación, selección de asignaciones, planilla, dimensiones, guardado, validaciones, restauración de borradores, error de guardado, lectura de CSV con `FileReader`, revisión/confirmación, error de importación, calendario, guías, mensajes, horario y estados vacíos/error.

La prueba de adaptación estrecha comprueba que la tabla permanezca dentro de su contenedor desplazable. Esto verifica la estructura responsive en jsdom, no el aspecto en un navegador móvil real.

- `cd frontend && npm test`: 7 archivos, 36 pruebas aprobadas (incluidas 12 pruebas nuevas de Docente).
- `cd frontend && npm run build`: compilación Vite aprobada; 121 módulos transformados.

Las pruebas usan mocks; no son pruebas de API real ni de despliegue.

## 8. Limitaciones

- No existe en el contrato inspeccionado un `GET` para leer la franja laboral guardada del docente. El formulario conserva los valores iniciales de la vista anterior y los envía mediante el `PUT` existente; no puede confirmar al cargar qué horario está actualmente guardado.
- El borrador se guarda en el almacenamiento local del navegador y requiere una acción manual para enviarse. No hay sincronización automática al recuperar conexión.
- La previsualización divide columnas de forma simple para coma o punto y coma; la validación definitiva, incluidos RUDE y rangos, se hace en servidor.
- Si la asignación no tiene datos, la lista muestra el estado vacío correspondiente.

## 9. Pendientes de verificación manual

- Revisar la composición en navegador autenticado en anchuras de escritorio, tableta y móvil, incluida la edición por desplazamiento horizontal de la planilla.
- Revisar teclado y lector de pantalla con la navegación y la tabla editables.
- Confirmar con docentes que el punto de entrada, la terminología de dimensiones y los pasos de importación son claros.
- Confirmar los valores de inicio del horario laboral hasta que exista una lectura del horario persistido.
- Probar integración contra un backend de desarrollo con asignaciones ficticias y archivos CSV representativos.

## 10. Límites arquitectónicos

Se modificó únicamente la vista docente y su prueba. No se alteraron backend, base de datos, autenticación, JWT, sesiones, guards, RBAC, fórmulas, reglas académicas ni contratos API. No se instalaron dependencias ni se modificaron otros dashboards. El dashboard de Estudiantes queda fuera de esta etapa.
