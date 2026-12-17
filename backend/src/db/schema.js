'use strict';

const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre_completo TEXT NOT NULL,
  usuario TEXT UNIQUE,
  correo_institucional TEXT UNIQUE,
  ci TEXT UNIQUE,
  telefono TEXT,
  password_hash TEXT,
  rol TEXT NOT NULL CHECK(rol IN ('docente','secretaria','regente','director','apoderado','estudiante')),
  es_asesor_curso INTEGER NOT NULL DEFAULT 0,
  activo INTEGER NOT NULL DEFAULT 1,
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS cuentas_demo (
  usuario_id INTEGER PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  rol TEXT NOT NULL,
  ci TEXT NOT NULL,
  telefono TEXT NOT NULL,
  usuario TEXT
);

CREATE TABLE IF NOT EXISTS codigos_acceso (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario_id INTEGER NOT NULL,
  codigo TEXT NOT NULL,
  proposito TEXT NOT NULL CHECK(proposito IN ('login','recuperacion')),
  expira_en TEXT NOT NULL,
  usado INTEGER NOT NULL DEFAULT 0,
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS tokens_revocados (
  jti TEXT PRIMARY KEY,
  revocado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS cursos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL UNIQUE,
  nivel TEXT NOT NULL DEFAULT 'Secundaria',
  paralelo TEXT NOT NULL,
  grado INTEGER NOT NULL,
  asesor_docente_id INTEGER,
  FOREIGN KEY (asesor_docente_id) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS materias (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  codigo TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS asignaciones_docente (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  docente_id INTEGER NOT NULL,
  curso_id INTEGER NOT NULL,
  materia_id INTEGER NOT NULL,
  UNIQUE(docente_id, curso_id, materia_id),
  FOREIGN KEY (docente_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  FOREIGN KEY (curso_id) REFERENCES cursos(id) ON DELETE CASCADE,
  FOREIGN KEY (materia_id) REFERENCES materias(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS horarios_docente (
  docente_id INTEGER PRIMARY KEY,
  dias_habiles TEXT NOT NULL DEFAULT '1,2,3,4,5',
  hora_inicio TEXT NOT NULL DEFAULT '08:00',
  hora_fin TEXT NOT NULL DEFAULT '13:00',
  descripcion TEXT NOT NULL DEFAULT 'Lunes a viernes de 08:00 a 13:00',
  actualizado_en TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (docente_id) REFERENCES usuarios(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS estudiantes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  rude TEXT NOT NULL UNIQUE,
  nombres TEXT NOT NULL,
  apellidos TEXT NOT NULL,
  curso_id INTEGER NOT NULL,
  usuario_id INTEGER UNIQUE,
  estado TEXT NOT NULL DEFAULT 'activo' CHECK(estado IN ('activo','retirado')),
  fecha_retiro TEXT,
  FOREIGN KEY (curso_id) REFERENCES cursos(id),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS apoderado_estudiante (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  apoderado_id INTEGER NOT NULL,
  estudiante_id INTEGER NOT NULL,
  parentesco TEXT NOT NULL,
  es_no_parental INTEGER NOT NULL DEFAULT 0,
  puede_retirar INTEGER NOT NULL DEFAULT 0,
  telefono_emergencia TEXT NOT NULL,
  UNIQUE(apoderado_id, estudiante_id),
  FOREIGN KEY (apoderado_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  FOREIGN KEY (estudiante_id) REFERENCES estudiantes(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS autorizados_retiro (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  estudiante_id INTEGER NOT NULL,
  nombre_completo TEXT NOT NULL,
  parentesco TEXT NOT NULL,
  ci TEXT NOT NULL,
  telefono TEXT NOT NULL,
  respaldo_documental TEXT NOT NULL DEFAULT 'Ficha anual de inscripción',
  activo INTEGER NOT NULL DEFAULT 1,
  FOREIGN KEY (estudiante_id) REFERENCES estudiantes(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS retiros_temporales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  estudiante_id INTEGER NOT NULL,
  solicitado_por INTEGER NOT NULL,
  nombre_autorizado TEXT NOT NULL,
  parentesco TEXT NOT NULL,
  ci_autorizado TEXT NOT NULL,
  telefono_autorizado TEXT,
  fecha_valida TEXT NOT NULL,
  motivo TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'pendiente_validacion' CHECK(estado IN ('pendiente_validacion','aprobado','rechazado')),
  validado_por INTEGER,
  validado_en TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (estudiante_id) REFERENCES estudiantes(id) ON DELETE CASCADE,
  FOREIGN KEY (solicitado_por) REFERENCES usuarios(id),
  FOREIGN KEY (validado_por) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS cambios_contacto (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  apoderado_id INTEGER NOT NULL,
  estudiante_id INTEGER NOT NULL,
  telefono_anterior TEXT NOT NULL,
  telefono_nuevo TEXT NOT NULL,
  motivo TEXT,
  estado TEXT NOT NULL DEFAULT 'pendiente_validacion' CHECK(estado IN ('pendiente_validacion','aprobado','rechazado')),
  validado_por INTEGER,
  validado_en TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (apoderado_id) REFERENCES usuarios(id),
  FOREIGN KEY (estudiante_id) REFERENCES estudiantes(id),
  FOREIGN KEY (validado_por) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS calificaciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  estudiante_id INTEGER NOT NULL,
  curso_id INTEGER NOT NULL,
  materia_id INTEGER NOT NULL,
  trimestre INTEGER NOT NULL CHECK(trimestre IN (1,2,3)),
  ser REAL NOT NULL DEFAULT 0,
  saber REAL NOT NULL DEFAULT 0,
  hacer REAL NOT NULL DEFAULT 0,
  decidir REAL NOT NULL DEFAULT 0,
  autoevaluacion REAL NOT NULL DEFAULT 0,
  total REAL NOT NULL DEFAULT 0,
  recuperacion_pedagogica INTEGER NOT NULL DEFAULT 0,
  es_cierre_trimestral INTEGER NOT NULL DEFAULT 0,
  actualizado_por INTEGER NOT NULL,
  actualizado_en TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(estudiante_id, materia_id, trimestre),
  FOREIGN KEY (estudiante_id) REFERENCES estudiantes(id) ON DELETE CASCADE,
  FOREIGN KEY (curso_id) REFERENCES cursos(id),
  FOREIGN KEY (materia_id) REFERENCES materias(id),
  FOREIGN KEY (actualizado_por) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS asistencia (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  estudiante_id INTEGER NOT NULL,
  fecha TEXT NOT NULL,
  hora TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK(tipo IN ('presente','atraso','falta')),
  falta_dos_primeros_periodos INTEGER NOT NULL DEFAULT 0,
  observacion TEXT,
  registrado_por INTEGER NOT NULL,
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (estudiante_id) REFERENCES estudiantes(id) ON DELETE CASCADE,
  FOREIGN KEY (registrado_por) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS citaciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  estudiante_id INTEGER NOT NULL,
  mes_referencia TEXT NOT NULL,
  motivo TEXT NOT NULL,
  numero_atrasos INTEGER NOT NULL,
  leido_por_apoderado INTEGER NOT NULL DEFAULT 0,
  leido_en TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (estudiante_id) REFERENCES estudiantes(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS licencias_medicas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  estudiante_id INTEGER NOT NULL,
  fecha_inicio TEXT NOT NULL,
  fecha_fin TEXT NOT NULL,
  observacion TEXT NOT NULL,
  registrado_por INTEGER NOT NULL,
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (estudiante_id) REFERENCES estudiantes(id) ON DELETE CASCADE,
  FOREIGN KEY (registrado_por) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS historial_disciplinario (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  estudiante_id INTEGER NOT NULL,
  fecha TEXT NOT NULL,
  categoria TEXT NOT NULL,
  descripcion TEXT NOT NULL,
  medida_pedagogica TEXT,
  registrado_por INTEGER NOT NULL,
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (estudiante_id) REFERENCES estudiantes(id) ON DELETE CASCADE,
  FOREIGN KEY (registrado_por) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS comunicados (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  titulo TEXT NOT NULL,
  contenido TEXT NOT NULL,
  curso_id INTEGER,
  estado TEXT NOT NULL DEFAULT 'pendiente_aprobacion' CHECK(estado IN ('borrador','pendiente_aprobacion','devuelto','publicado')),
  es_urgente_preaprobado INTEGER NOT NULL DEFAULT 0,
  copia_direccion_enviada INTEGER NOT NULL DEFAULT 0,
  creado_por INTEGER NOT NULL,
  revisado_por INTEGER,
  comentario_revision TEXT,
  publicado_en TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (curso_id) REFERENCES cursos(id),
  FOREIGN KEY (creado_por) REFERENCES usuarios(id),
  FOREIGN KEY (revisado_por) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS lecturas_comunicado (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  comunicado_id INTEGER NOT NULL,
  usuario_id INTEGER NOT NULL,
  leido_en TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(comunicado_id, usuario_id),
  FOREIGN KEY (comunicado_id) REFERENCES comunicados(id) ON DELETE CASCADE,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS calendario_eventos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  curso_id INTEGER NOT NULL,
  materia_id INTEGER,
  titulo TEXT NOT NULL,
  descripcion TEXT,
  tipo TEXT NOT NULL CHECK(tipo IN ('examen','entrega','acto_civico','cierre_trimestral')),
  fecha TEXT NOT NULL,
  creado_por INTEGER NOT NULL,
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (curso_id) REFERENCES cursos(id) ON DELETE CASCADE,
  FOREIGN KEY (materia_id) REFERENCES materias(id),
  FOREIGN KEY (creado_por) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS guias_academicas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  curso_id INTEGER NOT NULL,
  materia_id INTEGER NOT NULL,
  titulo TEXT NOT NULL,
  descripcion TEXT NOT NULL,
  archivo_nombre TEXT NOT NULL,
  tamano_kb INTEGER NOT NULL DEFAULT 120,
  contenido_texto TEXT NOT NULL,
  creado_por INTEGER NOT NULL,
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (curso_id) REFERENCES cursos(id) ON DELETE CASCADE,
  FOREIGN KEY (materia_id) REFERENCES materias(id),
  FOREIGN KEY (creado_por) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS mensajes_citas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  apoderado_id INTEGER NOT NULL,
  docente_id INTEGER NOT NULL,
  estudiante_id INTEGER NOT NULL,
  remitente_rol TEXT NOT NULL CHECK(remitente_rol IN ('apoderado','docente')),
  asunto TEXT NOT NULL,
  contenido TEXT NOT NULL,
  es_solicitud_cita INTEGER NOT NULL DEFAULT 0,
  fecha_cita_propuesta TEXT,
  estado TEXT NOT NULL CHECK(estado IN ('entregado','encolado_fuera_horario','respondido')),
  notificar_desde TEXT NOT NULL,
  respuesta TEXT,
  respondido_en TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (apoderado_id) REFERENCES usuarios(id),
  FOREIGN KEY (docente_id) REFERENCES usuarios(id),
  FOREIGN KEY (estudiante_id) REFERENCES estudiantes(id)
);

CREATE TABLE IF NOT EXISTS tramites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  apoderado_id INTEGER NOT NULL,
  estudiante_id INTEGER NOT NULL,
  tipo TEXT NOT NULL CHECK(tipo IN ('certificado_estudios','reposicion_boleta','constancia_inscripcion','traslado','pre_reinscripcion')),
  detalle TEXT,
  estado TEXT NOT NULL DEFAULT 'solicitado' CHECK(estado IN ('solicitado','en_proceso','listo_retiro','entregado_pdf')),
  observacion_secretaria TEXT,
  comprobante_codigo TEXT,
  actualizado_por INTEGER,
  actualizado_en TEXT NOT NULL DEFAULT (datetime('now')),
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (apoderado_id) REFERENCES usuarios(id),
  FOREIGN KEY (estudiante_id) REFERENCES estudiantes(id),
  FOREIGN KEY (actualizado_por) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario_id INTEGER,
  rol TEXT,
  accion TEXT NOT NULL,
  recurso TEXT NOT NULL,
  resultado TEXT NOT NULL,
  detalle TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_estudiantes_curso ON estudiantes(curso_id, estado);
CREATE INDEX IF NOT EXISTS idx_calificaciones_lookup ON calificaciones(curso_id, materia_id, trimestre);
CREATE INDEX IF NOT EXISTS idx_asistencia_est_fecha ON asistencia(estudiante_id, fecha);
CREATE INDEX IF NOT EXISTS idx_licencias_est_rango ON licencias_medicas(estudiante_id, fecha_inicio, fecha_fin);
CREATE INDEX IF NOT EXISTS idx_comunicados_estado ON comunicados(estado, curso_id);
CREATE INDEX IF NOT EXISTS idx_audit_fecha ON audit_logs(creado_en);
`;

module.exports = { SCHEMA_SQL };
