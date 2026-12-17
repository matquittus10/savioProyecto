'use strict';

const express = require('express');
const authController = require('../controllers/authController');
const { autenticar } = require('../middleware/authMiddleware');
const { crearRateLimitAuth } = require('../middleware/rateLimitMiddleware');
const { RATE_LIMIT_CONFIG } = require('../utils/constantes');

const router = express.Router();
const limitarIntentosFallidos = crearRateLimitAuth(RATE_LIMIT_CONFIG.AUTH_MAX_ATTEMPTS, {
  skipSuccessfulRequests: true
});
const limitarSolicitudCodigo = crearRateLimitAuth(RATE_LIMIT_CONFIG.AUTH_MAX_ATTEMPTS, {
  skipSuccessfulRequests: false
});

router.post('/login', limitarIntentosFallidos, authController.login);
router.post('/sso-m365', limitarIntentosFallidos, authController.ssoM365);
router.post('/codigo/solicitar', limitarSolicitudCodigo, authController.solicitarCodigo);
router.post('/codigo/verificar', limitarIntentosFallidos, authController.verificarCodigo);
router.post('/recuperar', limitarIntentosFallidos, authController.recuperar);
router.get('/me', autenticar, authController.me);
router.post('/logout', autenticar, authController.logout);

module.exports = router;
