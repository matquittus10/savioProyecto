'use strict';

class AppError extends Error {
  constructor(mensaje, statusCode = 400, codigo = 'ERROR_VALIDACION', detalles = []) {
    super(mensaje);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.codigo = codigo;
    this.detalles = detalles;
  }
}

module.exports = { AppError };
