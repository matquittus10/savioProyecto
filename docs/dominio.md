# Dominio del Sistema — Plataforma Educativa Institucional IDS (Nivel Secundario)

## 1. Contexto e Identidad
- **Institución**: Instituto Domingo Savio — La Paz, Bolivia (Nivel Secundario, turno mañana, ingreso 07:30).
- **Propósito**: Proveer una Plataforma Web Progresiva (PWA) liviana, inclusiva y segura que complemente (sin reemplazar) al **SIE** del Ministerio de Educación de Bolivia, resolviendo el rezago en el seguimiento académico, la doble transcripción trimestral, la desinformación en grupos informales de WhatsApp, la demora en portería/licencias médicas y la sobrecarga de Secretaría y docentes.
- **Marco Ético y Legal (Ley N.° 548)**: Todas las cuentas, códigos RUDE y registros usados en desarrollo, demostración y pruebas son **100 % ficticios (mocks)**. Queda estrictamente prohibido mostrar rankings públicos, promedios de curso o comparativas entre estudiantes.
- **Alcance V1 (MVP)**: Requisitos `RF-01` a `RF-10`, `RNF-01` a `RNF-06` y mejoras post-testeo `IT-01` a `IT-06`. El requisito `RF-11` (pagos QR y facturación electrónica SIAT/SIN) queda explícitamente diferido a Fase 2.

---

## 2. Actores y Roles (RBAC)

| Rol técnico | Actor | Responsabilidades principales |
|---|---|---|
| `docente` | Docente de Secundaria | Registrar calificaciones por dimensiones bolivianas (5/45/40/5/5), marcar recuperación pedagógica, importar CSV validado por RUDE, ver licencias médicas del curso el mismo día, gestionar calendario/guías y atender mensajería/citas dentro de su franja laboral. |
| `secretaria` | Secretaría Académica | Administrar padrón RUDE único, consultar alerta `< 51` (IT-05), exportar centralizador CSV compatible con SIE sin retirados, registrar licencias médicas, redactar comunicados y avisos urgentes preaprobados, gestionar bandeja de trámites, validar cambios telefónicos y aprobar retiros temporales. |
| `regente` | Regente de Secundaria | Registrar asistencia diaria, atrasos y faltas en portería (con deshacer en 5s), registrar licencias médicas, consultar contactos de emergencia y autorizados de retiro en `< 5s`, y gestionar el historial disciplinario confidencial. |
| `director` | Director General | Aprobar o devolver con comentario comunicados redactados por Secretaría, consultar reportes de constancia de lectura, revisar alertas de riesgo académico (`< 51`) y consultar el historial disciplinario. |
| `apoderado` | Padre / Madre / Apoderado Legal | Ingresar sin correo obligatorio (CI o celular + código de 6 dígitos), alternar entre múltiples hijos en una sola sesión, ver resumen semanal (`En proceso / recuperable`), ver permisos diferenciados (`consulta` vs. `retiro`), leer comunicados (registrando constancia exacta), solicitar trámites, proponer cambios de teléfono, emitir autorizaciones temporales de retiro (si tiene permiso de retiro) y usar mensajería/citas acotada. |
| `estudiante` | Estudiante de Secundaria | Ingresar con credenciales institucionales o SSO M365 opcional (simulado en V1), consultar sus propias calificaciones parciales (`En proceso / recuperable`, sin rankings), ver su asistencia/licencias justificadas y acceder al calendario y guías livianas. |

---

## 3. Reglas de Negocio Obligatorias

### RN-01: Evaluación por Dimensiones Bolivianas (RF-01, RF-09)
- Topes obligatorios por dimensión (todos enteros o decimales `>= 0`):
  - `Ser`: `0` a `5`
  - `Saber`: `0` a `45`
  - `Hacer`: `0` a `40`
  - `Decidir`: `0` a `5`
  - `Autoevaluación`: `0` a `5`
- Total sobre `100` (`ser + saber + hacer + decidir + autoevaluacion`).
- Si algún valor es negativo o excede su tope, el backend rechaza el guardado con `400 Bad Request` detallando la dimensión inválida.
- Si `total < 51`: se activa `alertaRiesgo = true` (solo visible internamente para Docente, Secretaría, Dirección y el propio apoderado/estudiante en forma informativa no punitiva).
- Las notas parciales (`esCierreTrimestral = false`) se muestran siempre con la etiqueta pedagógica **`En proceso / recuperable`** (tono ámbar, nunca rojo alarmista).
- El padrón único excluye estudiantes con `estado = 'retirado'` en la planilla docente y en la exportación consolidada para el SIE (evitando desfases de filas).
- La importación CSV valida cada fila por código RUDE activo en el curso y topes por dimensión; si existen filas con error, rechaza la aplicación parcial y devuelve el detalle exacto de fila y motivo.

### RN-02: Gobernanza Familiar Multihijo y Permisos Diferenciados (RF-02, RF-08, RNF-04)
- Un usuario `apoderado` puede estar vinculado a uno o más estudiantes (hijos o representados no parentales como nietos/sobrinos).
- Cada vínculo `apoderado_estudiante` define explícitamente:
  - `parentesco` (`Madre`, `Padre`, `Abuela apoderada`, `Tutor legal`, etc.)
  - `puede_retirar` (`true` = `Autorizado para retiro escolar`, `false` = `Solo consulta académica`)
- **Aislamiento estricto (anti-IDOR)**: Un `apoderado` solo puede consultar/operar sobre estudiantes vinculados en `apoderado_estudiante`. Un `estudiante` solo puede consultar su propio registro. Cualquier intento de acceder a otro ID retorna `403 Forbidden` y registra un evento en `audit_logs`.

### RN-03: Reglas de Asistencia, Atrasos, Licencias y Disciplina (RF-04, IT-03)
- Horario de referencia: ingreso `07:30`, tolerancia de 10 minutos hasta `07:40`.
- Registro de `atraso` con hora:
  - `<= 07:40`: se considera puntual (no suma atraso).
  - `07:41` a `08:00`: registra `atraso` y suma al contador mensual del estudiante.
  - `> 08:00` sin justificativo: registra `atraso` y activa automáticamente `faltaDosPrimerosPeriodos = true`.
- **Umbral de 3 atrasos mensuales**: Al registrarse el `3.°` atraso (y múltiplos o a partir del 3.° si aún no existe citación para ese hito) en el mismo mes calendario (`YYYY-MM`), el sistema genera automáticamente una **citación** dirigida al apoderado con constancia de lectura y visibilidad para Regencia y Dirección.
- **Deshacer rápido (IT-03)**: Regencia dispone de una ventana operativa para anular un registro recién creado ante toques accidentales.
- **Licencias médicas**: Registradas por `regente` o `secretaria` con `fechaInicio`, `fechaFin` y `observacion`. Son visibles inmediatamente el mismo día en las listas de todos los docentes del curso para evitar notas de `0` injustificadas.
- **Historial disciplinario confidencial**: Visible y gestionable exclusivamente por `regente`, `director` y docentes asesores asignados; estrictamente inaccesible (`403`) para otros roles.

### RN-04: Comunicados Oficiales y Constancia de Lectura (RF-03)
- Flujo regular (redactado por Secretaría): `borrador` -> `pendiente_aprobacion` -> `aprobado` (y publicado) o `devuelto` (con comentario de Dirección).
- Plantillas urgentes preaprobadas (ej. salida temprana, suspensión de jornada): Secretaría o Regencia pueden publicar directamente en estado `publicado` con bandera `esUrgentePreaprobado = true` y copia automática auditable a Dirección.
- En la vista familiar aparece destacado como `No leído` hasta que el apoderado lo abre, registrando `leidoEn` (marca de tiempo ISO exacta) una única vez por familia/comunicado para los reportes ejecutivos de Dirección.

### RN-05: Trámites Escolares, Directorio y Retiro Temporal (RF-05, RF-08, IT-04)
- **Trámites**: Flujo de estados `solicitado` -> `en_proceso` -> `listo_retiro` o `entregado_pdf`. Cuando cambia a `listo_retiro` o `entregado_pdf`, se registra notificación/actualización inmediata para la familia.
- **Actualización telefónica**: Toda solicitud de cambio de teléfono iniciada por un apoderado queda en estado `pendiente_validacion` hasta que `secretaria` la `aprobado` o `rechazado`.
- **Autorización temporal de retiro por el día (IT-04)**: Solo un apoderado con `puede_retirar = true` puede solicitar un retiro temporal válido exclusivamente para la fecha del día actual (`fechaValida = hoy`), indicando nombre, parentesco y CI de la persona autorizada. Queda `pendiente_validacion` hasta que Secretaría la aprueba, haciéndose visible de inmediato en la ficha de Regencia.

### RN-06: Calendario, Guías y Mensajería Acotada (RF-06, RF-07, RF-09)
- Calendario cronológico por curso con tipos `examen`, `entrega`, `acto_civico`, `cierre_trimestral`, más guías livianas descargables por materia.
- Cada docente configura su ventana de atención laboral (días hábiles `1..5` y horario, ej. `08:00–13:00`).
- Si un apoderado envía un mensaje o solicitud de cita fuera de la ventana laboral (ej. domingo 21:00), el sistema lo almacena con estado `encolado_fuera_horario` y `notificarDesde` apuntando al inicio del siguiente horario hábil configurado, sin emitir alerta inmediata al docente ni exponer jamás su número telefónico personal.

### RN-07: Autenticación Inclusiva y Autoservicio (RF-10, RNF-03, IT-01)
- Familias/Apoderados acceden ingresando **CI o número de celular** (sin correo obligatorio) -> solicitan **Código de 6 números** (simulado en entorno MVP) -> validan el código -> reciben sesión segura en cookie `HttpOnly`.
- Docentes, Estudiantes y Personal acceden con usuario/contraseña o mediante flujo simulado de **SSO Microsoft 365**.
- Recuperación autónoma disponible en `< 2 min` sin tickets manuales a TI.

---

## 4. Máquinas de Estado

### 4.1 Comunicados Oficiales (RF-03)
```
[borrador] ──(enviar a Dirección)──> [pendiente_aprobacion]
                                         │              │
                        (devolver) ◄─────┘              └─────► (aprobar)
                             │                                       │
                             ▼                                       ▼
                        [devuelto] ──(reenviar)──> ...          [publicado]

[plantilla_urgente_preaprobada] ──(Secretaría/Regencia con copia a Dirección)──> [publicado]
```

### 4.2 Trámites Escolares (RF-05)
```
[solicitado] ──> [en_proceso] ──> [listo_retiro]
                              └──> [entregado_pdf]
```

### 4.3 Solicitudes de Cambio de Teléfono y Retiro Temporal (RF-08, IT-04)
```
[pendiente_validacion] ──(Secretaría aprueba)──> [aprobado]
                       └──(Secretaría rechaza)──> [rechazado]
```

### 4.4 Mensajería Docente–Familia (RF-07)
```
(Envío en horario hábil)        ──> [entregado] ──> [respondido]
(Envío fuera de horario hábil)  ──> [encolado_fuera_horario] ──(siguiente horario hábil)──> [entregado] ──> [respondido]
```

---

## 5. Casos de Uso Cubiertos en el MVP
- **CU-01**: Registrar calificaciones parciales/trimestrales por dimensiones (con importación CSV y autoguardado local ante cortes de red).
- **CU-02**: Exportar centralizador consolidado para SIE (sin retirados) y revisar filtro de riesgo `< 51`.
- **CU-03**: Registrar asistencia diaria, atrasos (regla `07:40`/`08:00`/citación al `3.°`) y licencias médicas visibles a docentes.
- **CU-04**: Gestionar trámites escolares, validar cambios de contacto y aprobar retiros temporales.
- **CU-05**: Redactar, aprobar/devolver y publicar comunicados oficiales + reportes de constancia de lectura.
- **CU-06**: Gestionar calendario académico unificado y guías livianas por curso/materia.
- **CU-07**: Mensajería acotada y reserva de citas respetando horario laboral docente.
- **CU-08**: Verificar autorizados de retiro (búsqueda `< 5s`) y consultar historial disciplinario confidencial.
- **CU-09**: Autenticación inclusiva (CI/celular + código 6 dígitos), login institucional/SSO simulado y recuperación autónoma.
- **CU-10**: Portal familiar multihijo con permisos diferenciados y resumen semanal.
- **CU-11**: Portal estudiantil con notas propias (`En proceso / recuperable`, sin rankings), licencias y calendario.
