'use strict';

const { obtenerDb } = require('../db/connection');

function registrarAuditoria({ usuarioId = null, rol = null, accion, recurso, resultado, detalle = '' }) {
  return obtenerDb()
    .prepare(`
      INSERT INTO audit_logs (usuario_id, rol, accion, recurso, resultado, detalle)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(usuarioId, rol, accion, recurso, resultado, detalle);
}

function listarAuditoriaReciente(limite = 50) {
  return obtenerDb()
    .prepare(`
      SELECT id, usuario_id, rol, accion, recurso, resultado, detalle, creado_en
      FROM audit_logs
      ORDER BY id DESC
      LIMIT ?
    `)
    .all(limite);
}

module.exports = {
  registrarAuditoria,
  listarAuditoriaReciente
};
