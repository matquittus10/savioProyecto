'use strict';

const rateLimit = require('express-rate-limit');
const { RATE_LIMIT_CONFIG } = require('../utils/constantes');

function crearRateLimitAuth(
  maxIntentos = RATE_LIMIT_CONFIG.AUTH_MAX_ATTEMPTS,
  opciones = {}
) {
  const { skipSuccessfulRequests = false } = opciones;

  return rateLimit({
    windowMs: RATE_LIMIT_CONFIG.AUTH_WINDOW_MS,
    max: maxIntentos,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests,
    skip: () => process.env.DISABLE_RATE_LIMIT === 'true',
    message: {
      error: 'Demasiados intentos de acceso. Espera unos minutos antes de volver a intentarlo.',
      codigo: 'LIMITE_INTENTOS_EXCEDIDO'
    }
  });
}

module.exports = { crearRateLimitAuth };
