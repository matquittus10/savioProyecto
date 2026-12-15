'use strict';

const gestionService = require('../services/gestionService');

function listarCalendario(req, res, next) {
  try {
    return res.status(200).json(
      gestionService.listarCalendario({
        usuario: req.usuario,
        cursoId: req.query.cursoId
      })
    );
  } catch (err) {
    return next(err);
  }
}

function crearEvento(req, res, next) {
  try {
    return res.status(201).json(
      gestionService.crearEventoCalendario({
        usuario: req.usuario,
        ...req.body
      })
    );
  } catch (err) {
    return next(err);
  }
}

function listarGuias(req, res, next) {
  try {
    return res.status(200).json(
      gestionService.listarGuias({
        usuario: req.usuario,
        cursoId: req.query.cursoId
      })
    );
  } catch (err) {
    return next(err);
  }
}

function crearGuia(req, res, next) {
  try {
    return res.status(201).json(
      gestionService.crearGuia({
        usuario: req.usuario,
        ...req.body
      })
    );
  } catch (err) {
    return next(err);
  }
}

function listarDocentesHorarios(_req, res, next) {
  try {
    return res.status(200).json(gestionService.listarDocentesYHorarios());
  } catch (err) {
    return next(err);
  }
}

function configurarHorario(req, res, next) {
  try {
    return res.status(200).json(
      gestionService.configurarMiHorario({
        usuario: req.usuario,
        ...req.body
      })
    );
  } catch (err) {
    return next(err);
  }
}

function listarMensajes(req, res, next) {
  try {
    return res.status(200).json(gestionService.listarMensajes(req.usuario));
  } catch (err) {
    return next(err);
  }
}

function enviarMensaje(req, res, next) {
  try {
    return res.status(201).json(
      gestionService.enviarMensajeOCita({
        usuario: req.usuario,
        ...req.body
      })
    );
  } catch (err) {
    return next(err);
  }
}

function responderMensaje(req, res, next) {
  try {
    return res.status(200).json(
      gestionService.responderMensajeDocente({
        usuario: req.usuario,
        mensajeId: req.params.id,
        respuesta: req.body.respuesta
      })
    );
  } catch (err) {
    return next(err);
  }
}

function listarTramites(req, res, next) {
  try {
    return res.status(200).json(gestionService.listarTramites(req.usuario));
  } catch (err) {
    return next(err);
  }
}

function crearTramite(req, res, next) {
  try {
    return res.status(201).json(
      gestionService.crearTramite({
        usuario: req.usuario,
        ...req.body
      })
    );
  } catch (err) {
    return next(err);
  }
}

function actualizarTramite(req, res, next) {
  try {
    return res.status(200).json(
      gestionService.actualizarEstadoTramite({
        usuario: req.usuario,
        tramiteId: req.params.id,
        estado: req.body.estado,
        observacionSecretaria: req.body.observacionSecretaria
      })
    );
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listarCalendario,
  crearEvento,
  listarGuias,
  crearGuia,
  listarDocentesHorarios,
  configurarHorario,
  listarMensajes,
  enviarMensaje,
  responderMensaje,
  listarTramites,
  crearTramite,
  actualizarTramite
};
