'use strict';

const express = require('express');
const comunicadoController = require('../controllers/comunicadoController');
const { autenticar, requerirRoles } = require('../middleware/authMiddleware');
const { ROLES } = require('../utils/constantes');

const router = express.Router();

router.use(autenticar);

router.get('/', comunicadoController.listar);
router.post('/', requerirRoles(ROLES.SECRETARIA, ROLES.REGENTE, ROLES.DIRECTOR), comunicadoController.crear);
router.patch('/:id/revision', requerirRoles(ROLES.DIRECTOR), comunicadoController.revisar);
router.post('/:id/leer', requerirRoles(ROLES.APODERADO, ROLES.ESTUDIANTE), comunicadoController.leer);
router.get('/:id/reporte-lectura', requerirRoles(ROLES.DIRECTOR, ROLES.SECRETARIA), comunicadoController.reporteLectura);

module.exports = router;
