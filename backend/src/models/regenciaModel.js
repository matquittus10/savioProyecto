'use strict';

const { obtenerDb } = require('../db/connection');
const { ESTADOS_ESTUDIANTE } = require('../utils/constantes');

function obtenerResumenAsistenciaDia(fechaIso) {
  const db = obtenerDb();
  const conteos = db
    .prepare(`
      SELECT tipo, COUNT(*) AS total
      FROM asistencia
      WHERE fecha = ?
      GROUP BY tipo
    `)
    .all(fechaIso);

  const licenciasHoy = db
    .prepare(`
      SELECT COUNT(DISTINCT estudiante_id) AS total
      FROM licencias_medicas
      WHERE ? BETWEEN fecha_inicio AND fecha_fin
    `)
    .get(fechaIso).total;

  const recientes = db
    .prepare(`
      SELECT a.id, a.estudiante_id, e.nombres, e.apellidos, e.rude, c.nombre AS curso_nombre,
             a.fecha, a.hora, a.tipo, a.falta_dos_primeros_periodos, a.observacion, a.creado_en
      FROM asistencia a
      JOIN estudiantes e ON e.id = a.estudiante_id
      JOIN cursos c ON c.id = e.curso_id
      WHERE a.fecha = ?
      ORDER BY a.id DESC
      LIMIT 30
    `)
    .all(fechaIso);

  return { conteos, licenciasHoy, recientes };
}

function insertarAsistencia({
  estudianteId,
  fecha,
  hora,
  tipo,
  faltaDosPrimerosPeriodos,
  observacion,
  registradoPor
}) {
  const res = obtenerDb()
    .prepare(`
      INSERT INTO asistencia (estudiante_id, fecha, hora, tipo, falta_dos_primeros_periodos, observacion, registrado_por)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .run(estudianteId, fecha, hora, tipo, faltaDosPrimerosPeriodos ? 1 : 0, observacion || null, registradoPor);
  return buscarAsistenciaPorId(res.lastInsertRowid);
}

function buscarAsistenciaPorId(id) {
  return obtenerDb()
    .prepare(`
      SELECT id, estudiante_id, fecha, hora, tipo, falta_dos_primeros_periodos, observacion, registrado_por, creado_en
      FROM asistencia
      WHERE id = ?
    `)
    .get(id);
}

function eliminarAsistenciaPorId(id) {
  return obtenerDb().prepare('DELETE FROM asistencia WHERE id = ?').run(id);
}

function contarAtrasosEnMes(estudianteId, mesReferencia) {
  return obtenerDb()
    .prepare(`
      SELECT COUNT(*) AS total
      FROM asistencia
      WHERE estudiante_id = ? AND tipo = 'atraso' AND substr(fecha, 1, 7) = ?
    `)
    .get(estudianteId, mesReferencia).total;
}

function buscarCitacionPorHito(estudianteId, mesReferencia, numeroAtrasos) {
  return obtenerDb()
    .prepare(`
      SELECT id FROM citaciones
      WHERE estudiante_id = ? AND mes_referencia = ? AND numero_atrasos = ?
    `)
    .get(estudianteId, mesReferencia, numeroAtrasos);
}

function insertarCitacion({ estudianteId, mesReferencia, motivo, numeroAtrasos }) {
  const res = obtenerDb()
    .prepare(`
      INSERT INTO citaciones (estudiante_id, mes_referencia, motivo, numero_atrasos)
      VALUES (?, ?, ?, ?)
    `)
    .run(estudianteId, mesReferencia, motivo, numeroAtrasos);
  return obtenerDb().prepare('SELECT * FROM citaciones WHERE id = ?').get(res.lastInsertRowid);
}

function insertarLicenciaMedica({ estudianteId, fechaInicio, fechaFin, observacion, registradoPor }) {
  const res = obtenerDb()
    .prepare(`
      INSERT INTO licencias_medicas (estudiante_id, fecha_inicio, fecha_fin, observacion, registrado_por)
      VALUES (?, ?, ?, ?, ?)
    `)
    .run(estudianteId, fechaInicio, fechaFin, observacion, registradoPor);
  return obtenerDb().prepare('SELECT * FROM licencias_medicas WHERE id = ?').get(res.lastInsertRowid);
}

function listarLicenciasMedicas({ cursoId = null }) {
  const params = [];
  let filtro = '';
  if (cursoId) {
    filtro = 'WHERE e.curso_id = ?';
    params.push(cursoId);
  }
  return obtenerDb()
    .prepare(`
      SELECT lm.id, lm.estudiante_id, e.nombres, e.apellidos, e.rude,
             e.curso_id, c.nombre AS curso_nombre,
             lm.fecha_inicio, lm.fecha_fin, lm.observacion, lm.creado_en
      FROM licencias_medicas lm
      JOIN estudiantes e ON e.id = lm.estudiante_id
      JOIN cursos c ON c.id = e.curso_id
      ${filtro}
      ORDER BY lm.fecha_inicio DESC, lm.id DESC
      LIMIT 60
    `)
    .all(...params);
}

function buscarEstudiantesDirectorio(termino = '') {
  const like = `%${termino}%`;
  return obtenerDb()
    .prepare(`
      SELECT e.id, e.rude, e.nombres, e.apellidos, e.curso_id, c.nombre AS curso_nombre
      FROM estudiantes e
      JOIN cursos c ON c.id = e.curso_id
      WHERE e.estado = ?
        AND (LOWER(e.nombres || ' ' || e.apellidos) LIKE LOWER(?)
          OR LOWER(e.apellidos || ' ' || e.nombres) LIKE LOWER(?)
          OR e.rude LIKE ?
          OR LOWER(c.nombre) LIKE LOWER(?))
      ORDER BY c.grado ASC, e.apellidos ASC
      LIMIT 25
    `)
    .all(ESTADOS_ESTUDIANTE.ACTIVO, like, like, like, like);
}

function listarContactosEmergenciaDeEstudiante(estudianteId) {
  return obtenerDb()
    .prepare(`
      SELECT u.nombre_completo, u.ci, ae.parentesco, ae.es_no_parental, ae.puede_retirar, ae.telefono_emergencia
      FROM apoderado_estudiante ae
      JOIN usuarios u ON u.id = ae.apoderado_id
      WHERE ae.estudiante_id = ?
      ORDER BY ae.puede_retirar DESC, u.nombre_completo ASC
    `)
    .all(estudianteId);
}

function listarAutorizadosRetiroDeEstudiante(estudianteId) {
  return obtenerDb()
    .prepare(`
      SELECT id, nombre_completo, parentesco, ci, telefono, respaldo_documental
      FROM autorizados_retiro
      WHERE estudiante_id = ? AND activo = 1
      ORDER BY nombre_completo ASC
    `)
    .all(estudianteId);
}

function listarRetirosTemporalesAprobadosFecha(estudianteId, fechaIso) {
  return obtenerDb()
    .prepare(`
      SELECT id, nombre_autorizado, parentesco, ci_autorizado, telefono_autorizado, fecha_valida, motivo
      FROM retiros_temporales
      WHERE estudiante_id = ? AND fecha_valida = ? AND estado = 'aprobado'
      ORDER BY id DESC
    `)
    .all(estudianteId, fechaIso);
}

function listarHistorialDisciplinario(estudianteId) {
  return obtenerDb()
    .prepare(`
      SELECT hd.id, hd.estudiante_id, hd.fecha, hd.categoria, hd.descripcion,
             hd.medida_pedagogica, hd.creado_en, u.nombre_completo AS registrado_por_nombre
      FROM historial_disciplinario hd
      JOIN usuarios u ON u.id = hd.registrado_por
      WHERE hd.estudiante_id = ?
      ORDER BY hd.fecha DESC, hd.id DESC
    `)
    .all(estudianteId);
}

function insertarHistorialDisciplinario({ estudianteId, fecha, categoria, descripcion, medidaPedagogica, registradoPor }) {
  const res = obtenerDb()
    .prepare(`
      INSERT INTO historial_disciplinario (estudiante_id, fecha, categoria, descripcion, medida_pedagogica, registrado_por)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(estudianteId, fecha, categoria, descripcion, medidaPedagogica || null, registradoPor);
  return obtenerDb().prepare('SELECT * FROM historial_disciplinario WHERE id = ?').get(res.lastInsertRowid);
}

function insertarCambioContacto({ apoderadoId, estudianteId, telefonoAnterior, telefonoNuevo, motivo }) {
  const res = obtenerDb()
    .prepare(`
      INSERT INTO cambios_contacto (apoderado_id, estudiante_id, telefono_anterior, telefono_nuevo, motivo)
      VALUES (?, ?, ?, ?, ?)
    `)
    .run(apoderadoId, estudianteId, telefonoAnterior, telefonoNuevo, motivo || null);
  return obtenerDb().prepare('SELECT * FROM cambios_contacto WHERE id = ?').get(res.lastInsertRowid);
}

function listarCambiosContacto({ apoderadoId = null }) {
  const params = [];
  let filtro = '';
  if (apoderadoId) {
    filtro = 'WHERE cc.apoderado_id = ?';
    params.push(apoderadoId);
  }
  return obtenerDb()
    .prepare(`
      SELECT cc.*, u.nombre_completo AS apoderado_nombre,
             e.nombres || ' ' || e.apellidos AS estudiante_nombre, c.nombre AS curso_nombre
      FROM cambios_contacto cc
      JOIN usuarios u ON u.id = cc.apoderado_id
      JOIN estudiantes e ON e.id = cc.estudiante_id
      JOIN cursos c ON c.id = e.curso_id
      ${filtro}
      ORDER BY cc.id DESC
    `)
    .all(...params);
}

function buscarCambioContactoPorId(id) {
  return obtenerDb().prepare('SELECT * FROM cambios_contacto WHERE id = ?').get(id);
}

function actualizarEstadoCambioContacto({ id, estado, validadoPor }) {
  const db = obtenerDb();
  const transaccion = db.transaction(() => {
    db.prepare(`
      UPDATE cambios_contacto
      SET estado = ?, validado_por = ?, validado_en = datetime('now')
      WHERE id = ?
    `).run(estado, validadoPor, id);

    if (estado === 'aprobado') {
      const solicitud = db.prepare('SELECT * FROM cambios_contacto WHERE id = ?').get(id);
      db.prepare('UPDATE apoderado_estudiante SET telefono_emergencia = ? WHERE apoderado_id = ? AND estudiante_id = ?').run(
        solicitud.telefono_nuevo,
        solicitud.apoderado_id,
        solicitud.estudiante_id
      );
      db.prepare('UPDATE usuarios SET telefono = ? WHERE id = ?').run(solicitud.telefono_nuevo, solicitud.apoderado_id);
    }
  });
  transaccion();
  return buscarCambioContactoPorId(id);
}

function insertarRetiroTemporal({
  estudianteId,
  solicitadoPor,
  nombreAutorizado,
  parentesco,
  ciAutorizado,
  telefonoAutorizado,
  fechaValida,
  motivo
}) {
  const res = obtenerDb()
    .prepare(`
      INSERT INTO retiros_temporales (
        estudiante_id, solicitado_por, nombre_autorizado, parentesco,
        ci_autorizado, telefono_autorizado, fecha_valida, motivo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      estudianteId,
      solicitadoPor,
      nombreAutorizado,
      parentesco,
      ciAutorizado,
      telefonoAutorizado || null,
      fechaValida,
      motivo
    );
  return obtenerDb().prepare('SELECT * FROM retiros_temporales WHERE id = ?').get(res.lastInsertRowid);
}

function listarRetirosTemporales({ solicitadoPor = null }) {
  const params = [];
  let filtro = '';
  if (solicitadoPor) {
    filtro = 'WHERE rt.solicitado_por = ?';
    params.push(solicitadoPor);
  }
  return obtenerDb()
    .prepare(`
      SELECT rt.*, u.nombre_completo AS solicitante_nombre,
             e.nombres || ' ' || e.apellidos AS estudiante_nombre, c.nombre AS curso_nombre
      FROM retiros_temporales rt
      JOIN usuarios u ON u.id = rt.solicitado_por
      JOIN estudiantes e ON e.id = rt.estudiante_id
      JOIN cursos c ON c.id = e.curso_id
      ${filtro}
      ORDER BY rt.id DESC
    `)
    .all(...params);
}

function buscarRetiroTemporalPorId(id) {
  return obtenerDb().prepare('SELECT * FROM retiros_temporales WHERE id = ?').get(id);
}

function buscarRetiroTemporalActivoMismoDia(estudianteId, ciAutorizado, fechaValida) {
  return obtenerDb()
    .prepare(`
      SELECT id, estado
      FROM retiros_temporales
      WHERE estudiante_id = ?
        AND LOWER(TRIM(ci_autorizado)) = LOWER(TRIM(?))
        AND fecha_valida = ?
        AND estado IN ('pendiente_validacion', 'aprobado')
      LIMIT 1
    `)
    .get(estudianteId, ciAutorizado, fechaValida);
}

function actualizarEstadoRetiroTemporal({ id, estado, validadoPor }) {
  obtenerDb()
    .prepare(`
      UPDATE retiros_temporales
      SET estado = ?, validado_por = ?, validado_en = datetime('now')
      WHERE id = ?
    `)
    .run(estado, validadoPor, id);
  return buscarRetiroTemporalPorId(id);
}

module.exports = {
  obtenerResumenAsistenciaDia,
  insertarAsistencia,
  buscarAsistenciaPorId,
  eliminarAsistenciaPorId,
  contarAtrasosEnMes,
  buscarCitacionPorHito,
  insertarCitacion,
  insertarLicenciaMedica,
  listarLicenciasMedicas,
  buscarEstudiantesDirectorio,
  listarContactosEmergenciaDeEstudiante,
  listarAutorizadosRetiroDeEstudiante,
  listarRetirosTemporalesAprobadosFecha,
  listarHistorialDisciplinario,
  insertarHistorialDisciplinario,
  insertarCambioContacto,
  listarCambiosContacto,
  buscarCambioContactoPorId,
  actualizarEstadoCambioContacto,
  insertarRetiroTemporal,
  listarRetirosTemporales,
  buscarRetiroTemporalPorId,
  buscarRetiroTemporalActivoMismoDia,
  actualizarEstadoRetiroTemporal
};
