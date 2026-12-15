'use strict';

const { obtenerDb } = require('../db/connection');
const { ESTADOS_ESTUDIANTE, NOTA_MINIMA_APROBACION } = require('../utils/constantes');

function listarCalificacionesCursoMateria(cursoId, materiaId, trimestre) {
  return obtenerDb()
    .prepare(`
      SELECT cal.id, cal.estudiante_id, cal.curso_id, cal.materia_id, cal.trimestre,
             cal.ser, cal.saber, cal.hacer, cal.decidir, cal.autoevaluacion, cal.total,
             cal.recuperacion_pedagogica, cal.es_cierre_trimestral, cal.actualizado_en
      FROM calificaciones cal
      JOIN estudiantes e ON e.id = cal.estudiante_id
      WHERE cal.curso_id = ? AND cal.materia_id = ? AND cal.trimestre = ?
        AND e.estado = ?
    `)
    .all(cursoId, materiaId, trimestre, ESTADOS_ESTUDIANTE.ACTIVO);
}

function guardarCalificacion({
  estudianteId,
  cursoId,
  materiaId,
  trimestre,
  ser,
  saber,
  hacer,
  decidir,
  autoevaluacion,
  total,
  recuperacionPedagogica,
  esCierreTrimestral,
  actualizadoPor
}) {
  return obtenerDb()
    .prepare(`
      INSERT INTO calificaciones (
        estudiante_id, curso_id, materia_id, trimestre,
        ser, saber, hacer, decidir, autoevaluacion, total,
        recuperacion_pedagogica, es_cierre_trimestral, actualizado_por, actualizado_en
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(estudiante_id, materia_id, trimestre) DO UPDATE SET
        ser = excluded.ser,
        saber = excluded.saber,
        hacer = excluded.hacer,
        decidir = excluded.decidir,
        autoevaluacion = excluded.autoevaluacion,
        total = excluded.total,
        recuperacion_pedagogica = excluded.recuperacion_pedagogica,
        es_cierre_trimestral = excluded.es_cierre_trimestral,
        actualizado_por = excluded.actualizado_por,
        actualizado_en = datetime('now')
    `)
    .run(
      estudianteId,
      cursoId,
      materiaId,
      trimestre,
      ser,
      saber,
      hacer,
      decidir,
      autoevaluacion,
      total,
      recuperacionPedagogica ? 1 : 0,
      esCierreTrimestral ? 1 : 0,
      actualizadoPor
    );
}

function listarCalificacionesDeEstudiante(estudianteId) {
  return obtenerDb()
    .prepare(`
      SELECT cal.id, cal.materia_id, m.nombre AS materia_nombre, m.codigo AS materia_codigo,
             cal.trimestre, cal.ser, cal.saber, cal.hacer, cal.decidir, cal.autoevaluacion,
             cal.total, cal.recuperacion_pedagogica, cal.es_cierre_trimestral, cal.actualizado_en
      FROM calificaciones cal
      JOIN materias m ON m.id = cal.materia_id
      WHERE cal.estudiante_id = ?
      ORDER BY cal.trimestre DESC, m.nombre ASC
    `)
    .all(estudianteId);
}

function listarEstudiantesEnRiesgo({ cursoId = null, trimestre = 1 }) {
  const parametros = [trimestre, NOTA_MINIMA_APROBACION, ESTADOS_ESTUDIANTE.ACTIVO];
  let filtroCurso = '';
  if (cursoId) {
    filtroCurso = ' AND e.curso_id = ?';
    parametros.push(cursoId);
  }

  return obtenerDb()
    .prepare(`
      SELECT e.id AS estudiante_id, e.rude, e.nombres, e.apellidos,
             c.id AS curso_id, c.nombre AS curso_nombre,
             m.id AS materia_id, m.nombre AS materia_nombre,
             cal.trimestre, cal.ser, cal.saber, cal.hacer, cal.decidir, cal.autoevaluacion,
             cal.total, cal.recuperacion_pedagogica
      FROM calificaciones cal
      JOIN estudiantes e ON e.id = cal.estudiante_id
      JOIN cursos c ON c.id = e.curso_id
      JOIN materias m ON m.id = cal.materia_id
      WHERE cal.trimestre = ? AND cal.total < ? AND e.estado = ? ${filtroCurso}
      ORDER BY c.grado ASC, e.apellidos ASC, m.nombre ASC
    `)
    .all(...parametros);
}

function listarDatosExportacionSie({ cursoId = null, trimestre = 1 }) {
  const parametros = [trimestre, ESTADOS_ESTUDIANTE.ACTIVO];
  let filtroCurso = '';
  if (cursoId) {
    filtroCurso = ' AND e.curso_id = ?';
    parametros.push(cursoId);
  }

  return obtenerDb()
    .prepare(`
      SELECT e.rude, e.apellidos, e.nombres, c.nombre AS curso_nombre,
             m.codigo AS materia_codigo, m.nombre AS materia_nombre,
             cal.trimestre, cal.ser, cal.saber, cal.hacer, cal.decidir, cal.autoevaluacion,
             cal.total, cal.recuperacion_pedagogica
      FROM estudiantes e
      JOIN cursos c ON c.id = e.curso_id
      LEFT JOIN calificaciones cal ON cal.estudiante_id = e.id AND cal.trimestre = ?
      LEFT JOIN materias m ON m.id = cal.materia_id
      WHERE e.estado = ? ${filtroCurso}
      ORDER BY c.grado ASC, c.paralelo ASC, e.apellidos ASC, e.nombres ASC, m.nombre ASC
    `)
    .all(...parametros);
}

function guardarCalificacionesEnTransaccion(lista) {
  const db = obtenerDb();
  const ejecutar = db.transaction((registros) => {
    for (const registro of registros) {
      guardarCalificacion(registro);
    }
  });
  ejecutar(lista);
}

module.exports = {
  listarCalificacionesCursoMateria,
  guardarCalificacion,
  guardarCalificacionesEnTransaccion,
  listarCalificacionesDeEstudiante,
  listarEstudiantesEnRiesgo,
  listarDatosExportacionSie
};
