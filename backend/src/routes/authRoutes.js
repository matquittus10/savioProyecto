'use strict';

const express = require('express');
const authController = require('../controllers/authController');
const { autenticar } = require('../middleware/authMiddleware');
const { crearRateLimitAuth } = require('../middleware/rateLimitMiddleware');

const router = express.Router();
const limitarAuth = crearRateLimitAuth();

router.post('/login', limitarAuth, authController.login);
router.post('/sso-m365', limitarAuth, authController.ssoM365);
router.post('/codigo/solicitar', limitarAuth, authController.solicitarCodigo);
router.post('/codigo/verificar', limitarAuth, authController.verificarCodigo);
router.post('/recuperar', limitarAuth, authController.recuperar);
router.get('/me', autenticar, authController.me);
router.post('/logout', autenticar, authController.logout);

module.exports = router;
