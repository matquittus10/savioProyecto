'use strict';

const { obtenerDb } = require('../db/connection');

function buscarPorId(id) {
  return obtenerDb()
    .prepare(`
      SELECT id, nombre_completo, usuario, correo_institucional, ci, telefono, rol, es_asesor_curso, activo
      FROM usuarios
      WHERE id = ?
    `)
    .get(id);
}

function buscarPorUsuarioConHash(usuario) {
  return obtenerDb()
    .prepare(`
      SELECT id, nombre_completo, usuario, correo_institucional, ci, telefono, password_hash, rol, es_asesor_curso, activo
      FROM usuarios
      WHERE LOWER(usuario) = LOWER(?) AND activo = 1
    `)
    .get(usuario);
}

function buscarPorCorreoInstitucional(correo) {
  return obtenerDb()
    .prepare(`
      SELECT id, nombre_completo, usuario, correo_institucional, ci, telefono, rol, es_asesor_curso, activo
      FROM usuarios
      WHERE LOWER(correo_institucional) = LOWER(?) AND activo = 1
    `)
    .get(correo);
}

function buscarPorCiOTelefono(identificador) {
  const limpio = String(identificador).replace(/[\s-]/g, '');
  return obtenerDb()
    .prepare(`
      SELECT id, nombre_completo, usuario, correo_institucional, ci, telefono, rol, es_asesor_curso, activo,
        EXISTS (
          SELECT 1 FROM cuentas_demo d
          WHERE d.usuario_id = usuarios.id AND d.rol = usuarios.rol
            AND d.ci = usuarios.ci AND d.telefono = usuarios.telefono
            AND d.usuario IS usuarios.usuario
        ) AS es_demo
      FROM usuarios
      WHERE (REPLACE(REPLACE(COALESCE(ci, ''), '-', ''), ' ', '') = ?
         OR REPLACE(REPLACE(COALESCE(telefono, ''), '-', ''), ' ', '') = ?
         OR LOWER(COALESCE(usuario, '')) = LOWER(?)
         OR LOWER(COALESCE(correo_institucional, '')) = LOWER(?))
        AND activo = 1
    `)
    .get(limpio, limpio, identificador, identificador);
}

function guardarCodigoAcceso(usuarioId, codigo, proposito, expiraEn) {
  const db = obtenerDb();
  db.prepare('UPDATE codigos_acceso SET usado = 1 WHERE usuario_id = ? AND proposito = ? AND usado = 0').run(
    usuarioId,
    proposito
  );
  return db
    .prepare(`
      INSERT INTO codigos_acceso (usuario_id, codigo, proposito, expira_en)
      VALUES (?, ?, ?, ?)
    `)
    .run(usuarioId, codigo, proposito, expiraEn);
}

function obtenerCodigoValido(usuarioId, codigo, proposito) {
  return obtenerDb()
    .prepare(`
      SELECT id, usuario_id, codigo, proposito, expira_en, usado
      FROM codigos_acceso
      WHERE usuario_id = ? AND codigo = ? AND proposito = ? AND usado = 0
      ORDER BY id DESC
      LIMIT 1
    `)
    .get(usuarioId, codigo, proposito);
}

function marcarCodigoUsado(id) {
  return obtenerDb().prepare('UPDATE codigos_acceso SET usado = 1 WHERE id = ?').run(id);
}

function actualizarPassword(usuarioId, passwordHash) {
  return obtenerDb().prepare('UPDATE usuarios SET password_hash = ? WHERE id = ?').run(passwordHash, usuarioId);
}

function actualizarTelefonoUsuario(usuarioId, telefono) {
  return obtenerDb().prepare('UPDATE usuarios SET telefono = ? WHERE id = ?').run(telefono, usuarioId);
}

function revocarToken(jti) {
  return obtenerDb().prepare('INSERT OR IGNORE INTO tokens_revocados (jti) VALUES (?)').run(jti);
}

function estaTokenRevocado(jti) {
  const fila = obtenerDb().prepare('SELECT jti FROM tokens_revocados WHERE jti = ?').get(jti);
  return Boolean(fila);
}

function obtenerEstudiantePorUsuarioId(usuarioId) {
  return obtenerDb()
    .prepare(`
      SELECT e.id, e.rude, e.nombres, e.apellidos, e.curso_id, e.estado, c.nombre AS curso_nombre
      FROM estudiantes e
      JOIN cursos c ON c.id = e.curso_id
      WHERE e.usuario_id = ?
    `)
    .get(usuarioId);
}

module.exports = {
  buscarPorId,
  buscarPorUsuarioConHash,
  buscarPorCorreoInstitucional,
  buscarPorCiOTelefono,
  guardarCodigoAcceso,
  obtenerCodigoValido,
  marcarCodigoUsado,
  actualizarPassword,
  actualizarTelefonoUsuario,
  revocarToken,
  estaTokenRevocado,
  obtenerEstudiantePorUsuarioId
};
