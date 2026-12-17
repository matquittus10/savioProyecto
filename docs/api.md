# Contrato de API REST — Plataforma Educativa Institucional IDS (`savioProyecto`)

- **Base URL**: `/api` (excepto `/health` en la raíz del servidor).
- **Formato**: `application/json; charset=utf-8` (exportación SIE devuelve `text/csv; charset=utf-8`).
- **Autenticación**: Cookie `HttpOnly`, `SameSite=Lax` (`savio_token`) emitida al autenticarse (también se acepta encabezado `Authorization: Bearer <token>` como alternativa para clientes técnicos/pruebas).
- **Formato estándar de error**:
  ```json
  {
    "error": "Mensaje claro en español para el usuario",
    "codigo": "CODIGO_ERROR",
    "detalles": []
  }
  ```
- **Códigos HTTP usados**: `200 OK`, `201 Created`, `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `409 Conflict`, `422 Unprocessable Entity`, `429 Too Many Requests`, `500 Internal Server Error`.

---

## 1. Salud del Servicio
- **`GET /health`** (Público)
  - Verifica conectividad activa con SQLite (`SELECT 1`).
  - **200**: `{ "status": "ok", "database": "connected", "timestamp": "2026-12-14T..." }`

---

## 2. Módulo M1 — Autenticación Inclusiva y Autoservicio (`/api/auth`)

| Método | Ruta | Roles | Descripción |
|---|---|---|---|
| `POST` | `/api/auth/login` | Público | Login institucional (`usuario`, `password`) para docentes, estudiantes, Secretaría, Regencia y Dirección. Rate-limited. |
| `POST` | `/api/auth/sso-m365` | Público | Inicio de sesión simulado con Microsoft 365 (`correoInstitucional`) para docentes y estudiantes. |
| `POST` | `/api/auth/codigo/solicitar` | Público | Solicita código temporal de 6 dígitos para apoderados ingresando `identificador` (CI o número de celular). Rate-limited. |
| `POST` | `/api/auth/codigo/verificar` | Público | Valida `identificador` y `codigo` (6 dígitos) y emite sesión en cookie `HttpOnly`. Rate-limited. |
| `POST` | `/api/auth/recuperar` | Público | Recuperación autónoma de acceso (`identificador`, `codigo`, `nuevaPassword` o emisión de nueva sesión para apoderado). Rate-limited. |
| `GET` | `/api/auth/me` | Autenticado | Retorna perfil del usuario autenticado, rol y permisos. |
| `POST` | `/api/auth/logout` | Autenticado | Revoca el token actual y limpia la cookie `HttpOnly`. |

### Ejemplos de Payloads M1
- `POST /api/auth/codigo/solicitar`:
  - Request: `{ "identificador": "71520101" }` (celular o CI)
  - Respuesta `200` con `Cache-Control: no-store` y cuerpo `{ "mensaje": "Se generó un código de 6 números para esta cuenta.", "expiraEnSegundos": 300 }`.
  - El campo adicional `codigoDemo` solo aparece en el ingreso familiar (`proposito=login`, predeterminado) de una cuenta activa autorizada por la semilla cuando `DEMO_MOSTRAR_CODIGO=true`, incluso con `NODE_ENV=production`. La verificación exige el código de la misma cuenta y propósito, vigente y sin usar.
  - Para `proposito=recuperacion` nunca se devuelve el código. Tanto la solicitud como `POST /api/auth/recuperar` rechazan con `403` las cuentas ajenas a la demostración. Un propósito desconocido devuelve `400`.
- `POST /api/auth/codigo/verificar`:
  - Request: `{ "identificador": "71520101", "codigo": "123456" }`
  - Response `200`: `{ "usuario": { "id": 6, "nombre": "Patricia Verónica Arce de Flores", "rol": "apoderado" } }`

---

## 3. Módulo M2 — Gestión Académica y Exportación SIE (`/api/academico`)

| Método | Ruta | Roles | Descripción |
|---|---|---|---|
| `GET` | `/api/academico/cursos` | `docente`, `secretaria`, `regente`, `director` | Lista cursos de Secundaria y asignaciones de materias. |
| `GET` | `/api/academico/cursos/:cursoId/planilla` | `docente`, `secretaria`, `director` | Retorna estudiantes activos (excluye retirados), notas por dimensiones del trimestre (`?materiaId=&trimestre=1`) y bandera de licencia médica vigente hoy. |
| `PUT` | `/api/academico/calificaciones` | `docente` | Guarda una o varias calificaciones validando topes `Ser(5)/Saber(45)/Hacer(40)/Decidir(5)/Auto(5)`, calcula total, `alertaRiesgo (<51)` y etiqueta `En proceso / recuperable`. |
| `POST` | `/api/academico/calificaciones/importar-csv` | `docente` | Valida e importa notas desde texto CSV por código RUDE activo y topes. Si hay errores de RUDE o rango, devuelve `422` con lista de filas inválidas sin sobrescribir datos. |
| `GET` | `/api/academico/riesgo` | `secretaria`, `director`, `docente` | Filtro IT-05: lista estudiantes activos con total `< 51` por curso/trimestre (`?cursoId=&trimestre=1`). |
| `GET` | `/api/academico/exportar-sie` | `secretaria`, `director` | Genera descarga CSV compatible con SIE (`?cursoId=&trimestre=1`) excluyendo estrictamente estudiantes retirados. |

### Payload `PUT /api/academico/calificaciones`
```json
{
  "cursoId": 1,
  "materiaId": 1,
  "trimestre": 1,
  "registros": [
    {
      "estudianteId": 1,
      "ser": 4,
      "saber": 28,
      "hacer": 26,
      "decidir": 4,
      "autoevaluacion": 4,
      "recuperacionPedagogica": false,
      "esCierreTrimestral": false
    }
  ]
}
```

---

## 4. Módulo M3 — Portal Familiar Multihijo y Portal Estudiantil (`/api/portal`)

| Método | Ruta | Roles | Descripción |
|---|---|---|---|
| `GET` | `/api/portal/representados` | `apoderado` | Lista todos los hijos/representados vinculados al apoderado con su tipo de vínculo y `puedeRetirar`. |
| `GET` | `/api/portal/estudiantes/:estudianteId/resumen` | `apoderado`, `estudiante` | Resumen semanal consolidado: notas por materia con estado `En proceso / recuperable` (cero rankings), asistencia reciente, atrasos del mes, licencias médicas y permiso de retiro. **Anti-IDOR estricto (`403` si no pertenece)**. |
| `GET` | `/api/portal/mi-resumen` | `estudiante` | Atajo para que el estudiante autenticado consulte su propio avance, licencias y calendario sin rankings. |

---

## 5. Módulo M4 — Regencia Rápida, Licencias y Directorio (`/api/regencia`)

| Método | Ruta | Roles | Descripción |
|---|---|---|---|
| `GET` | `/api/regencia/resumen-dia` | `regente`, `secretaria`, `director` | Contadores del día (presentes, faltas, atrasos, licencias) y registros recientes. |
| `POST` | `/api/regencia/asistencia` | `regente`, `secretaria` | Registra `presente`, `atraso` (aplica reglas `07:40`/`08:00`/citación automática al `3.°` atraso del mes) o `falta`. |
| `DELETE` | `/api/regencia/asistencia/:id` | `regente`, `secretaria` | Permite deshacer un registro reciente por toque accidental (IT-03). |
| `POST` | `/api/regencia/licencias` | `regente`, `secretaria` | Registra licencia médica (`estudianteId`, `fechaInicio`, `fechaFin`, `observacion`), visible el mismo día a todos los docentes del curso. |
| `GET` | `/api/regencia/licencias` | `regente`, `secretaria`, `docente`, `director` | Lista licencias médicas activas o por curso. |
| `GET` | `/api/regencia/directorio` | `regente`, `secretaria`, `director` | Búsqueda rápida (`?q=`) de estudiante, teléfonos de emergencia vigentes, personas autorizadas permanentes y autorizaciones temporales aprobadas para hoy (`< 5s`). |
| `GET` | `/api/regencia/disciplina/:estudianteId` | `regente`, `director` | Consulta historial disciplinario confidencial de un estudiante (`403` para cualquier otro rol). |
| `POST` | `/api/regencia/disciplina` | `regente`, `director` | Registra una anotación o seguimiento disciplinario confidencial. |
| `POST` | `/api/regencia/cambios-contacto` | `apoderado` | Propone cambio de teléfono de contacto; queda en `pendiente_validacion`. |
| `GET` | `/api/regencia/cambios-contacto` | `secretaria`, `apoderado` | Secretaría ve todos los pendientes/históricos; apoderado solo sus solicitudes. |
| `PATCH` | `/api/regencia/cambios-contacto/:id` | `secretaria` | Aprueba o rechaza cambio de teléfono (`estado`: `aprobado` o `rechazado`). |
| `POST` | `/api/regencia/retiros-temporales` | `apoderado` | Solicita permiso temporal de retiro válido solo por hoy (IT-04). Requiere `puede_retirar = true` en el vínculo (`403` si es solo consulta). |
| `GET` | `/api/regencia/retiros-temporales` | `secretaria`, `regente`, `apoderado` | Lista permisos temporales (filtrados según rol). |
| `PATCH` | `/api/regencia/retiros-temporales/:id` | `secretaria` | Aprueba o rechaza autorización temporal de retiro. |

---

## 6. Módulo M5 — Tablero Oficial de Comunicados (`/api/comunicados`)

| Método | Ruta | Roles | Descripción |
|---|---|---|---|
| `GET` | `/api/comunicados` | Autenticado | Familias/estudiantes ven comunicados `publicado` dirigidos a sus cursos (con indicador `leido` y `leidoEn`); Secretaría/Dirección ven también borradores y pendientes. |
| `POST` | `/api/comunicados` | `secretaria`, `regente`, `director` | Crea comunicado (`borrador` o `pendiente_aprobacion`). Si `esUrgentePreaprobado: true` (plantilla urgente), se publica de inmediato con copia auditable a Dirección. |
| `PATCH` | `/api/comunicados/:id/revision` | `director` | Aprueba y publica (`accion: 'aprobar'`) o devuelve con comentario (`accion: 'devolver'`, `comentario`). |
| `POST` | `/api/comunicados/:id/leer` | `apoderado`, `estudiante` | Registra constancia exacta de lectura (fecha y hora ISO) si el comunicado corresponde al curso del usuario. |
| `GET` | `/api/comunicados/:id/reporte-lectura` | `director`, `secretaria` | Reporte ejecutivo con total de familias objetivo, leídos, porcentaje y detalle de fecha/hora por familia. |

---

## 7. Módulo M6 — Calendario, Guías, Mensajería y Trámites (`/api/gestion`)

| Método | Ruta | Roles | Descripción |
|---|---|---|---|
| `GET` | `/api/gestion/calendario` | Autenticado | Lista eventos cronológicos (`examen`, `entrega`, `acto_civico`, `cierre_trimestral`) filtrados por curso permitido (`?cursoId=`). |
| `POST` | `/api/gestion/calendario` | `docente`, `secretaria`, `director` | Crea evento en el calendario académico del curso. |
| `GET` | `/api/gestion/guias` | Autenticado | Lista guías y tareas PDF livianas del curso/materia. |
| `POST` | `/api/gestion/guias` | `docente` | Publica guía liviana de materia (metadatos + contenido textual/enlace descargable). |
| `GET` | `/api/gestion/docentes-horarios` | `apoderado`, `docente` | Lista docentes disponibles y sus franjas horarias de atención (nunca expone teléfono personal). |
| `PUT` | `/api/gestion/mi-horario` | `docente` | Configura días y franja horaria laboral del docente. |
| `GET` | `/api/gestion/mensajes` | `apoderado`, `docente` | Lista mensajes y citas propios (aislamiento anti-IDOR). Docentes solo ven mensajes ya liberados o dentro de su horario; apoderados ven su estado (`entregado` / `encolado_fuera_horario`). |
| `POST` | `/api/gestion/mensajes` | `apoderado`, `docente` | Envía mensaje o solicitud de cita. Si el apoderado escribe fuera de horario laboral del docente (permite `fechaEnvioSimulada` en pruebas/demo), se encola como `encolado_fuera_horario`. |
| `GET` | `/api/gestion/tramites` | `apoderado`, `secretaria`, `director` | Apoderado ve solo sus trámites; Secretaría/Dirección ven toda la bandeja. |
| `POST` | `/api/gestion/tramites` | `apoderado` | Registra solicitud de trámite (`certificado_estudios`, `reposicion_boleta`, `constancia_inscripcion`, `traslado`, `pre_reinscripcion`) para un representado propio. |
| `PATCH` | `/api/gestion/tramites/:id` | `secretaria` | Actualiza estado (`en_proceso`, `listo_retiro`, `entregado_pdf`) y observación/comprobante. |
