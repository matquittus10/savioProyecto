'use strict';

const { obtenerDb } = require('../db/connection');
const { ESTADOS_COMUNICADO } = require('../utils/constantes');

function listarComunicadosTodos() {
  return obtenerDb()
    .prepare(`
      SELECT com.*, c.nombre AS curso_nombre, u.nombre_completo AS creador_nombre,
             rev.nombre_completo AS revisor_nombre
      FROM comunicados com
      LEFT JOIN cursos c ON c.id = com.curso_id
      JOIN usuarios u ON u.id = com.creado_por
      LEFT JOIN usuarios rev ON rev.id = com.revisado_por
      ORDER BY com.id DESC
    `)
    .all();
}

function listarComunicadosPublicadosParaCursos(cursosIds, usuarioId) {
  const db = obtenerDb();
  const placeholders = cursosIds.length > 0 ? cursosIds.map(() => '?').join(',') : '-1';
  const params = [usuarioId, ESTADOS_COMUNICADO.PUBLICADO, ...cursosIds];

  return db
    .prepare(`
      SELECT com.*, c.nombre AS curso_nombre, u.nombre_completo AS creador_nombre,
             lc.leido_en
      FROM comunicados com
      LEFT JOIN cursos c ON c.id = com.curso_id
      JOIN usuarios u ON u.id = com.creado_por
      LEFT JOIN lecturas_comunicado lc ON lc.comunicado_id = com.id AND lc.usuario_id = ?
      WHERE com.estado = ?
        AND (com.curso_id IS NULL OR com.curso_id IN (${placeholders}))
      ORDER BY com.publicado_en DESC, com.id DESC
    `)
    .all(...params);
}

function buscarComunicadoPorId(id) {
  return obtenerDb()
    .prepare(`
      SELECT com.*, c.nombre AS curso_nombre, u.nombre_completo AS creador_nombre
      FROM comunicados com
      LEFT JOIN cursos c ON c.id = com.curso_id
      JOIN usuarios u ON u.id = com.creado_por
      WHERE com.id = ?
    `)
    .get(id);
}

function insertarComunicado({
  titulo,
  contenido,
  cursoId,
  estado,
  esUrgentePreaprobado,
  copiaDireccionEnviada,
  creadoPor,
  publicadoEn
}) {
  const res = obtenerDb()
    .prepare(`
      INSERT INTO comunicados (
        titulo, contenido, curso_id, estado, es_urgente_preaprobado,
        copia_direccion_enviada, creado_por, publicado_en
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      titulo,
      contenido,
      cursoId || null,
      estado,
      esUrgentePreaprobado ? 1 : 0,
      copiaDireccionEnviada ? 1 : 0,
      creadoPor,
      publicadoEn || null
    );
  return buscarComunicadoPorId(res.lastInsertRowid);
}

function actualizarRevisionComunicado({ id, estado, revisadoPor, comentarioRevision, publicadoEn }) {
  obtenerDb()
    .prepare(`
      UPDATE comunicados
      SET estado = ?, revisado_por = ?, comentario_revision = ?, publicado_en = ?
      WHERE id = ?
    `)
    .run(estado, revisadoPor, comentarioRevision || null, publicadoEn || null, id);
  return buscarComunicadoPorId(id);
}

function registrarLecturaComunicado(comunicadoId, usuarioId) {
  const db = obtenerDb();
  const existente = db
    .prepare('SELECT id, leido_en FROM lecturas_comunicado WHERE comunicado_id = ? AND usuario_id = ?')
    .get(comunicadoId, usuarioId);
  if (existente) {
    return existente;
  }

  const marcaTiempo = new Date().toISOString();
  db.prepare(`
    INSERT INTO lecturas_comunicado (comunicado_id, usuario_id, leido_en)
    VALUES (?, ?, ?)
  `).run(comunicadoId, usuarioId, marcaTiempo);

  return db
    .prepare('SELECT id, leido_en FROM lecturas_comunicado WHERE comunicado_id = ? AND usuario_id = ?')
    .get(comunicadoId, usuarioId);
}

function listarApoderadosObjetivoComunicado(cursoId) {
  if (cursoId) {
    return obtenerDb()
      .prepare(`
        SELECT DISTINCT u.id, u.nombre_completo
        FROM apoderado_estudiante ae
        JOIN estudiantes e ON e.id = ae.estudiante_id
        JOIN usuarios u ON u.id = ae.apoderado_id
        WHERE e.curso_id = ? AND e.estado = 'activo'
        ORDER BY u.nombre_completo ASC
      `)
      .all(cursoId);
  }
  return obtenerDb()
    .prepare(`
      SELECT DISTINCT u.id, u.nombre_completo
      FROM apoderado_estudiante ae
      JOIN estudiantes e ON e.id = ae.estudiante_id
      JOIN usuarios u ON u.id = ae.apoderado_id
      WHERE e.estado = 'activo'
      ORDER BY u.nombre_completo ASC
    `)
    .all();
}

function listarLecturasDeComunicado(comunicadoId) {
  return obtenerDb()
    .prepare(`
      SELECT lc.usuario_id, u.nombre_completo, u.rol, lc.leido_en
      FROM lecturas_comunicado lc
      JOIN usuarios u ON u.id = lc.usuario_id
      WHERE lc.comunicado_id = ?
      ORDER BY lc.leido_en ASC
    `)
    .all(comunicadoId);
}

module.exports = {
  listarComunicadosTodos,
  listarComunicadosPublicadosParaCursos,
  buscarComunicadoPorId,
  insertarComunicado,
  actualizarRevisionComunicado,
  registrarLecturaComunicado,
  listarApoderadosObjetivoComunicado,
  listarLecturasDeComunicado
};
