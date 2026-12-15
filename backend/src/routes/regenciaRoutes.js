'use strict';

const express = require('express');
const regenciaController = require('../controllers/regenciaController');
const { autenticar, requerirRoles } = require('../middleware/authMiddleware');
const { ROLES } = require('../utils/constantes');

const router = express.Router();

router.use(autenticar);

router.get('/resumen-dia', requerirRoles(ROLES.REGENTE, ROLES.SECRETARIA, ROLES.DIRECTOR), regenciaController.resumenDia);
router.post('/asistencia', requerirRoles(ROLES.REGENTE, ROLES.SECRETARIA), regenciaController.registrarAsistencia);
router.delete('/asistencia/:id', requerirRoles(ROLES.REGENTE, ROLES.SECRETARIA), regenciaController.deshacerAsistencia);

router.post('/licencias', requerirRoles(ROLES.REGENTE, ROLES.SECRETARIA), regenciaController.registrarLicencia);
router.get(
  '/licencias',
  requerirRoles(ROLES.REGENTE, ROLES.SECRETARIA, ROLES.DOCENTE, ROLES.DIRECTOR),
  regenciaController.listarLicencias
);

router.get('/directorio', requerirRoles(ROLES.REGENTE, ROLES.SECRETARIA, ROLES.DIRECTOR), regenciaController.consultarDirectorio);

router.get('/disciplina/:estudianteId', requerirRoles(ROLES.REGENTE, ROLES.DIRECTOR), regenciaController.obtenerDisciplina);
router.post('/disciplina', requerirRoles(ROLES.REGENTE, ROLES.DIRECTOR), regenciaController.registrarDisciplina);

router.post('/cambios-contacto', requerirRoles(ROLES.APODERADO), regenciaController.solicitarCambioContacto);
router.get('/cambios-contacto', requerirRoles(ROLES.SECRETARIA, ROLES.APODERADO), regenciaController.listarCambiosContacto);
router.patch('/cambios-contacto/:id', requerirRoles(ROLES.SECRETARIA), regenciaController.validarCambioContacto);

router.post('/retiros-temporales', requerirRoles(ROLES.APODERADO), regenciaController.solicitarRetiroTemporal);
router.get(
  '/retiros-temporales',
  requerirRoles(ROLES.SECRETARIA, ROLES.REGENTE, ROLES.APODERADO),
  regenciaController.listarRetirosTemporales
);
router.patch('/retiros-temporales/:id', requerirRoles(ROLES.SECRETARIA), regenciaController.validarRetiroTemporal);

module.exports = router;
