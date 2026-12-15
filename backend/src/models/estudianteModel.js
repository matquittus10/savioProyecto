'use strict';

const { obtenerDb } = require('../db/connection');
const { ESTADOS_ESTUDIANTE } = require('../utils/constantes');

function listarCursos() {
  return obtenerDb()
    .prepare(`
      SELECT c.id, c.nombre, c.nivel, c.paralelo, c.grado, c.asesor_docente_id,
             u.nombre_completo AS asesor_nombre
      FROM cursos c
      LEFT JOIN usuarios u ON u.id = c.asesor_docente_id
      ORDER BY c.grado ASC, c.paralelo ASC
    `)
    .all();
}

function listarAsignacionesPorDocente(docenteId) {
  return obtenerDb()
    .prepare(`
      SELECT ad.id, ad.curso_id, c.nombre AS curso_nombre, ad.materia_id, m.nombre AS materia_nombre, m.codigo AS materia_codigo
      FROM asignaciones_docente ad
      JOIN cursos c ON c.id = ad.curso_id
      JOIN materias m ON m.id = ad.materia_id
      WHERE ad.docente_id = ?
      ORDER BY c.grado ASC, m.nombre ASC
    `)
    .all(docenteId);
}

function listarTodasLasAsignaciones() {
  return obtenerDb()
    .prepare(`
      SELECT ad.id, ad.docente_id, u.nombre_completo AS docente_nombre,
             ad.curso_id, c.nombre AS curso_nombre, ad.materia_id, m.nombre AS materia_nombre, m.codigo AS materia_codigo
      FROM asignaciones_docente ad
      JOIN usuarios u ON u.id = ad.docente_id
      JOIN cursos c ON c.id = ad.curso_id
      JOIN materias m ON m.id = ad.materia_id
      ORDER BY c.grado ASC, m.nombre ASC
    `)
    .all();
}

function docenteTieneAsignacion(docenteId, cursoId, materiaId) {
  const fila = obtenerDb()
    .prepare(`
      SELECT id FROM asignaciones_docente
      WHERE docente_id = ? AND curso_id = ? AND materia_id = ?
    `)
    .get(docenteId, cursoId, materiaId);
  return Boolean(fila);
}

function buscarCursoPorId(cursoId) {
  return obtenerDb().prepare('SELECT id, nombre, nivel, paralelo, grado FROM cursos WHERE id = ?').get(cursoId);
}

function buscarMateriaPorId(materiaId) {
  return obtenerDb().prepare('SELECT id, nombre, codigo FROM materias WHERE id = ?').get(materiaId);
}

function listarEstudiantesActivosPorCurso(cursoId) {
  return obtenerDb()
    .prepare(`
      SELECT id, rude, nombres, apellidos, curso_id, estado
      FROM estudiantes
      WHERE curso_id = ? AND estado = ?
      ORDER BY apellidos ASC, nombres ASC
    `)
    .all(cursoId, ESTADOS_ESTUDIANTE.ACTIVO);
}

function buscarEstudiantePorId(estudianteId) {
  return obtenerDb()
    .prepare(`
      SELECT e.id, e.rude, e.nombres, e.apellidos, e.curso_id, e.usuario_id, e.estado,
             c.nombre AS curso_nombre
      FROM estudiantes e
      JOIN cursos c ON c.id = e.curso_id
      WHERE e.id = ?
    `)
    .get(estudianteId);
}

function buscarEstudiantePorUsuarioId(usuarioId) {
  return obtenerDb()
    .prepare(`
      SELECT e.id, e.rude, e.nombres, e.apellidos, e.curso_id, e.usuario_id, e.estado,
             c.nombre AS curso_nombre
      FROM estudiantes e
      JOIN cursos c ON c.id = e.curso_id
      WHERE e.usuario_id = ?
    `)
    .get(usuarioId);
}

function listarRepresentadosPorApoderado(apoderadoId) {
  return obtenerDb()
    .prepare(`
      SELECT e.id, e.rude, e.nombres, e.apellidos, e.curso_id, e.estado,
             c.nombre AS curso_nombre,
             ae.parentesco, ae.es_no_parental, ae.puede_retirar, ae.telefono_emergencia
      FROM apoderado_estudiante ae
      JOIN estudiantes e ON e.id = ae.estudiante_id
      JOIN cursos c ON c.id = e.curso_id
      WHERE ae.apoderado_id = ? AND e.estado = ?
      ORDER BY c.grado ASC, e.apellidos ASC
    `)
    .all(apoderadoId, ESTADOS_ESTUDIANTE.ACTIVO);
}

function obtenerVinculoApoderadoEstudiante(apoderadoId, estudianteId) {
  return obtenerDb()
    .prepare(`
      SELECT id, apoderado_id, estudiante_id, parentesco, es_no_parental, puede_retirar, telefono_emergencia
      FROM apoderado_estudiante
      WHERE apoderado_id = ? AND estudiante_id = ?
    `)
    .get(apoderadoId, estudianteId);
}

function listarLicenciasVigentesEnFecha(cursoId, fechaIso) {
  return obtenerDb()
    .prepare(`
      SELECT lm.id, lm.estudiante_id, lm.fecha_inicio, lm.fecha_fin, lm.observacion
      FROM licencias_medicas lm
      JOIN estudiantes e ON e.id = lm.estudiante_id
      WHERE e.curso_id = ? AND ? BETWEEN lm.fecha_inicio AND lm.fecha_fin
    `)
    .all(cursoId, fechaIso);
}

function listarAsistenciaRecienteEstudiante(estudianteId, limite = 15) {
  return obtenerDb()
    .prepare(`
      SELECT id, fecha, hora, tipo, falta_dos_primeros_periodos, observacion
      FROM asistencia
      WHERE estudiante_id = ?
      ORDER BY fecha DESC, id DESC
      LIMIT ?
    `)
    .all(estudianteId, limite);
}

function contarAtrasosMesEstudiante(estudianteId, mesReferencia) {
  return obtenerDb()
    .prepare(`
      SELECT COUNT(*) AS total
      FROM asistencia
      WHERE estudiante_id = ? AND tipo = 'atraso' AND substr(fecha, 1, 7) = ?
    `)
    .get(estudianteId, mesReferencia).total;
}

function listarLicenciasDeEstudiante(estudianteId, limite = 10) {
  return obtenerDb()
    .prepare(`
      SELECT id, fecha_inicio, fecha_fin, observacion
      FROM licencias_medicas
      WHERE estudiante_id = ?
      ORDER BY fecha_inicio DESC
      LIMIT ?
    `)
    .all(estudianteId, limite);
}

function listarCitacionesDeEstudiante(estudianteId, limite = 5) {
  return obtenerDb()
    .prepare(`
      SELECT id, mes_referencia, motivo, numero_atrasos, leido_por_apoderado, creado_en
      FROM citaciones
      WHERE estudiante_id = ?
      ORDER BY id DESC
      LIMIT ?
    `)
    .all(estudianteId, limite);
}

module.exports = {
  listarCursos,
  listarAsignacionesPorDocente,
  listarTodasLasAsignaciones,
  docenteTieneAsignacion,
  buscarCursoPorId,
  buscarMateriaPorId,
  listarEstudiantesActivosPorCurso,
  buscarEstudiantePorId,
  buscarEstudiantePorUsuarioId,
  listarRepresentadosPorApoderado,
  obtenerVinculoApoderadoEstudiante,
  listarLicenciasVigentesEnFecha,
  listarAsistenciaRecienteEstudiante,
  contarAtrasosMesEstudiante,
  listarLicenciasDeEstudiante,
  listarCitacionesDeEstudiante
};
