'use strict';

const express = require('express');
const portalFamiliarController = require('../controllers/portalFamiliarController');
const { autenticar, requerirRoles } = require('../middleware/authMiddleware');
const { ROLES } = require('../utils/constantes');

const router = express.Router();

router.use(autenticar);

router.get('/representados', requerirRoles(ROLES.APODERADO), portalFamiliarController.listarRepresentados);
router.get(
  '/estudiantes/:estudianteId/resumen',
  requerirRoles(ROLES.APODERADO, ROLES.ESTUDIANTE),
  portalFamiliarController.obtenerResumenEstudiante
);
router.get('/mi-resumen', requerirRoles(ROLES.ESTUDIANTE), portalFamiliarController.obtenerMiResumen);

module.exports = router;
