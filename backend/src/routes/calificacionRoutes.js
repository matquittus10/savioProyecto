'use strict';

const express = require('express');
const calificacionController = require('../controllers/calificacionController');
const { autenticar, requerirRoles } = require('../middleware/authMiddleware');
const { ROLES } = require('../utils/constantes');

const router = express.Router();

router.use(autenticar);

router.get(
  '/cursos',
  requerirRoles(ROLES.DOCENTE, ROLES.SECRETARIA, ROLES.REGENTE, ROLES.DIRECTOR),
  calificacionController.listarCursos
);
router.get(
  '/cursos/:cursoId/planilla',
  requerirRoles(ROLES.DOCENTE, ROLES.SECRETARIA, ROLES.DIRECTOR),
  calificacionController.obtenerPlanilla
);
router.put(
  '/calificaciones',
  requerirRoles(ROLES.DOCENTE),
  calificacionController.guardarCalificaciones
);
router.post(
  '/calificaciones/importar-csv',
  requerirRoles(ROLES.DOCENTE),
  calificacionController.importarCsv
);
router.get(
  '/riesgo',
  requerirRoles(ROLES.SECRETARIA, ROLES.DIRECTOR, ROLES.DOCENTE),
  calificacionController.listarRiesgo
);
router.get(
  '/exportar-sie',
  requerirRoles(ROLES.SECRETARIA, ROLES.DIRECTOR),
  calificacionController.exportarSie
);

module.exports = router;
