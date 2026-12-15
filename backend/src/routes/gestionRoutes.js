'use strict';

const express = require('express');
const gestionController = require('../controllers/gestionController');
const { autenticar, requerirRoles } = require('../middleware/authMiddleware');
const { ROLES } = require('../utils/constantes');

const router = express.Router();

router.use(autenticar);

router.get('/calendario', gestionController.listarCalendario);
router.post('/calendario', requerirRoles(ROLES.DOCENTE, ROLES.SECRETARIA, ROLES.DIRECTOR), gestionController.crearEvento);

router.get('/guias', gestionController.listarGuias);
router.post('/guias', requerirRoles(ROLES.DOCENTE), gestionController.crearGuia);

router.get('/docentes-horarios', requerirRoles(ROLES.APODERADO, ROLES.DOCENTE), gestionController.listarDocentesHorarios);
router.put('/mi-horario', requerirRoles(ROLES.DOCENTE), gestionController.configurarHorario);

router.get('/mensajes', requerirRoles(ROLES.APODERADO, ROLES.DOCENTE), gestionController.listarMensajes);
router.post('/mensajes', requerirRoles(ROLES.APODERADO), gestionController.enviarMensaje);
router.patch('/mensajes/:id/responder', requerirRoles(ROLES.DOCENTE), gestionController.responderMensaje);

router.get('/tramites', requerirRoles(ROLES.APODERADO, ROLES.SECRETARIA, ROLES.DIRECTOR), gestionController.listarTramites);
router.post('/tramites', requerirRoles(ROLES.APODERADO), gestionController.crearTramite);
router.patch('/tramites/:id', requerirRoles(ROLES.SECRETARIA), gestionController.actualizarTramite);

module.exports = router;
