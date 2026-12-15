'use strict';

const { AppError } = require('../utils/errores');

function manejarErrores(err, req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      codigo: err.codigo,
      detalles: err.detalles
    });
  }

  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'El cuerpo de la solicitud no es un JSON válido.',
      codigo: 'JSON_INVALIDO',
      detalles: []
    });
  }

  return res.status(500).json({
    error: 'Ocurrió un error interno inesperado.',
    codigo: 'ERROR_INTERNO',
    detalles: []
  });
}

module.exports = { manejarErrores };
