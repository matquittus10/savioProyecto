'use strict';

const { obtenerDb } = require('../db/connection');

function listarEventosCalendario({ cursosIds = null }) {
  const db = obtenerDb();
  if (Array.isArray(cursosIds)) {
    if (cursosIds.length === 0) {
      return [];
    }
    const placeholders = cursosIds.map(() => '?').join(',');
    return db
      .prepare(`
        SELECT ce.*, c.nombre AS curso_nombre, m.nombre AS materia_nombre, u.nombre_completo AS creador_nombre
        FROM calendario_eventos ce
        JOIN cursos c ON c.id = ce.curso_id
        LEFT JOIN materias m ON m.id = ce.materia_id
        JOIN usuarios u ON u.id = ce.creado_por
        WHERE ce.curso_id IN (${placeholders})
        ORDER BY ce.fecha ASC, ce.id ASC
      `)
      .all(...cursosIds);
  }

  return db
    .prepare(`
      SELECT ce.*, c.nombre AS curso_nombre, m.nombre AS materia_nombre, u.nombre_completo AS creador_nombre
      FROM calendario_eventos ce
      JOIN cursos c ON c.id = ce.curso_id
      LEFT JOIN materias m ON m.id = ce.materia_id
      JOIN usuarios u ON u.id = ce.creado_por
      ORDER BY ce.fecha ASC, ce.id ASC
    `)
    .all();
}

function insertarEventoCalendario({ cursoId, materiaId, titulo, descripcion, tipo, fecha, creadoPor }) {
  const res = obtenerDb()
    .prepare(`
      INSERT INTO calendario_eventos (curso_id, materia_id, titulo, descripcion, tipo, fecha, creado_por)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .run(cursoId, materiaId || null, titulo, descripcion || null, tipo, fecha, creadoPor);
  return obtenerDb().prepare('SELECT * FROM calendario_eventos WHERE id = ?').get(res.lastInsertRowid);
}

function listarGuias({ cursosIds = null }) {
  const db = obtenerDb();
  if (Array.isArray(cursosIds)) {
    if (cursosIds.length === 0) {
      return [];
    }
    const placeholders = cursosIds.map(() => '?').join(',');
    return db
      .prepare(`
        SELECT g.*, c.nombre AS curso_nombre, m.nombre AS materia_nombre, u.nombre_completo AS docente_nombre
        FROM guias_academicas g
        JOIN cursos c ON c.id = g.curso_id
        JOIN materias m ON m.id = g.materia_id
        JOIN usuarios u ON u.id = g.creado_por
        WHERE g.curso_id IN (${placeholders})
        ORDER BY g.id DESC
      `)
      .all(...cursosIds);
  }
  return db
    .prepare(`
      SELECT g.*, c.nombre AS curso_nombre, m.nombre AS materia_nombre, u.nombre_completo AS docente_nombre
      FROM guias_academicas g
      JOIN cursos c ON c.id = g.curso_id
      JOIN materias m ON m.id = g.materia_id
      JOIN usuarios u ON u.id = g.creado_por
      ORDER BY g.id DESC
    `)
    .all();
}

function insertarGuia({ cursoId, materiaId, titulo, descripcion, archivoNombre, tamanoKb, contenidoTexto, creadoPor }) {
  const res = obtenerDb()
    .prepare(`
      INSERT INTO guias_academicas (curso_id, materia_id, titulo, descripcion, archivo_nombre, tamano_kb, contenido_texto, creado_por)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(cursoId, materiaId, titulo, descripcion, archivoNombre, tamanoKb, contenidoTexto, creadoPor);
  return obtenerDb().prepare('SELECT * FROM guias_academicas WHERE id = ?').get(res.lastInsertRowid);
}

function listarHorariosDocentes() {
  // Nunca incluir columna telefono personal del docente (RF-07)
  return obtenerDb()
    .prepare(`
      SELECT u.id AS docente_id, u.nombre_completo AS docente_nombre,
             hd.dias_habiles, hd.hora_inicio, hd.hora_fin, hd.descripcion
      FROM usuarios u
      JOIN horarios_docente hd ON hd.docente_id = u.id
      WHERE u.rol = 'docente' AND u.activo = 1
      ORDER BY u.nombre_completo ASC
    `)
    .all();
}

function obtenerHorarioDocente(docenteId) {
  return obtenerDb()
    .prepare(`
      SELECT u.id AS docente_id, u.nombre_completo AS docente_nombre,
             hd.dias_habiles, hd.hora_inicio, hd.hora_fin, hd.descripcion
      FROM usuarios u
      JOIN horarios_docente hd ON hd.docente_id = u.id
      WHERE u.id = ? AND u.rol = 'docente'
    `)
    .get(docenteId);
}

function guardarHorarioDocente({ docenteId, diasHabiles, horaInicio, horaFin, descripcion }) {
  obtenerDb()
    .prepare(`
      INSERT INTO horarios_docente (docente_id, dias_habiles, hora_inicio, hora_fin, descripcion, actualizado_en)
      VALUES (?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(docente_id) DO UPDATE SET
        dias_habiles = excluded.dias_habiles,
        hora_inicio = excluded.hora_inicio,
        hora_fin = excluded.hora_fin,
        descripcion = excluded.descripcion,
        actualizado_en = datetime('now')
    `)
    .run(docenteId, diasHabiles, horaInicio, horaFin, descripcion);
  return obtenerHorarioDocente(docenteId);
}

function insertarMensaje({
  apoderadoId,
  docenteId,
  estudianteId,
  remitenteRol,
  asunto,
  contenido,
  esSolicitudCita,
  fechaCitaPropuesta,
  estado,
  notificarDesde
}) {
  const res = obtenerDb()
    .prepare(`
      INSERT INTO mensajes_citas (
        apoderado_id, docente_id, estudiante_id, remitente_rol,
        asunto, contenido, es_solicitud_cita, fecha_cita_propuesta, estado, notificar_desde
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      apoderadoId,
      docenteId,
      estudianteId,
      remitenteRol,
      asunto,
      contenido,
      esSolicitudCita ? 1 : 0,
      fechaCitaPropuesta || null,
      estado,
      notificarDesde
    );
  return obtenerDb().prepare('SELECT * FROM mensajes_citas WHERE id = ?').get(res.lastInsertRowid);
}

function listarMensajesPorApoderado(apoderadoId) {
  return obtenerDb()
    .prepare(`
      SELECT mc.*, u.nombre_completo AS docente_nombre,
             e.nombres || ' ' || e.apellidos AS estudiante_nombre
      FROM mensajes_citas mc
      JOIN usuarios u ON u.id = mc.docente_id
      JOIN estudiantes e ON e.id = mc.estudiante_id
      WHERE mc.apoderado_id = ?
      ORDER BY mc.id DESC
    `)
    .all(apoderadoId);
}

function listarMensajesPorDocente(docenteId) {
  return obtenerDb()
    .prepare(`
      SELECT mc.*, u.nombre_completo AS apoderado_nombre,
             e.nombres || ' ' || e.apellidos AS estudiante_nombre
      FROM mensajes_citas mc
      JOIN usuarios u ON u.id = mc.apoderado_id
      JOIN estudiantes e ON e.id = mc.estudiante_id
      WHERE mc.docente_id = ?
      ORDER BY mc.id DESC
    `)
    .all(docenteId);
}

function buscarMensajePorId(id) {
  return obtenerDb().prepare('SELECT * FROM mensajes_citas WHERE id = ?').get(id);
}

function responderMensaje({ id, respuesta }) {
  obtenerDb()
    .prepare(`
      UPDATE mensajes_citas
      SET respuesta = ?, estado = 'respondido', respondido_en = datetime('now')
      WHERE id = ?
    `)
    .run(respuesta, id);
  return buscarMensajePorId(id);
}

function insertarTramite({ apoderadoId, estudianteId, tipo, detalle, comprobanteCodigo }) {
  const res = obtenerDb()
    .prepare(`
      INSERT INTO tramites (apoderado_id, estudiante_id, tipo, detalle, comprobante_codigo)
      VALUES (?, ?, ?, ?, ?)
    `)
    .run(apoderadoId, estudianteId, tipo, detalle || null, comprobanteCodigo);
  return buscarTramitePorId(res.lastInsertRowid);
}

function buscarTramitePorId(id) {
  return obtenerDb()
    .prepare(`
      SELECT t.*, u.nombre_completo AS apoderado_nombre,
             e.nombres || ' ' || e.apellidos AS estudiante_nombre, c.nombre AS curso_nombre
      FROM tramites t
      JOIN usuarios u ON u.id = t.apoderado_id
      JOIN estudiantes e ON e.id = t.estudiante_id
      JOIN cursos c ON c.id = e.curso_id
      WHERE t.id = ?
    `)
    .get(id);
}

function listarTramites({ apoderadoId = null }) {
  const params = [];
  let filtro = '';
  if (apoderadoId) {
    filtro = 'WHERE t.apoderado_id = ?';
    params.push(apoderadoId);
  }
  return obtenerDb()
    .prepare(`
      SELECT t.*, u.nombre_completo AS apoderado_nombre,
             e.nombres || ' ' || e.apellidos AS estudiante_nombre, c.nombre AS curso_nombre
      FROM tramites t
      JOIN usuarios u ON u.id = t.apoderado_id
      JOIN estudiantes e ON e.id = t.estudiante_id
      JOIN cursos c ON c.id = e.curso_id
      ${filtro}
      ORDER BY t.id DESC
    `)
    .all(...params);
}

function actualizarTramite({ id, estado, observacionSecretaria, actualizadoPor }) {
  obtenerDb()
    .prepare(`
      UPDATE tramites
      SET estado = ?, observacion_secretaria = ?, actualizado_por = ?, actualizado_en = datetime('now')
      WHERE id = ?
    `)
    .run(estado, observacionSecretaria || null, actualizadoPor, id);
  return buscarTramitePorId(id);
}

module.exports = {
  listarEventosCalendario,
  insertarEventoCalendario,
  listarGuias,
  insertarGuia,
  listarHorariosDocentes,
  obtenerHorarioDocente,
  guardarHorarioDocente,
  insertarMensaje,
  listarMensajesPorApoderado,
  listarMensajesPorDocente,
  buscarMensajePorId,
  responderMensaje,
  insertarTramite,
  buscarTramitePorId,
  listarTramites,
  actualizarTramite
};
