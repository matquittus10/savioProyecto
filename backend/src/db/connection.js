'use strict';

const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const { SCHEMA_SQL } = require('./schema');

let instanciaDb = null;

function inicializarBaseDeDatos(rutaDb) {
  const rutaFinal = rutaDb || process.env.DB_PATH || path.join(__dirname, '..', '..', 'data', 'savio.db');

  if (rutaFinal !== ':memory:') {
    const directorio = path.dirname(rutaFinal);
    if (!fs.existsSync(directorio)) {
      fs.mkdirSync(directorio, { recursive: true });
    }
  }

  const db = new Database(rutaFinal);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(SCHEMA_SQL);
  instanciaDb = db;
  return db;
}

function obtenerDb() {
  if (!instanciaDb) {
    return inicializarBaseDeDatos();
  }
  return instanciaDb;
}

function cerrarDb() {
  if (instanciaDb) {
    instanciaDb.close();
    instanciaDb = null;
  }
}

function verificarConexionDb() {
  const db = obtenerDb();
  const resultado = db.prepare('SELECT 1 AS ok').get();
  return Boolean(resultado && resultado.ok === 1);
}

module.exports = {
  inicializarBaseDeDatos,
  obtenerDb,
  cerrarDb,
  verificarConexionDb
};
