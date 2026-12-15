'use strict';

const comunicadoService = require('../services/comunicadoService');

function listar(req, res, next) {
  try {
    return res.status(200).json(comunicadoService.listarComunicados(req.usuario));
  } catch (err) {
    return next(err);
  }
}

function crear(req, res, next) {
  try {
    return res.status(201).json(
      comunicadoService.crearComunicado({
        usuario: req.usuario,
        ...req.body
      })
    );
  } catch (err) {
    return next(err);
  }
}

function revisar(req, res, next) {
  try {
    return res.status(200).json(
      comunicadoService.revisarComunicado({
        usuario: req.usuario,
        comunicadoId: req.params.id,
        accion: req.body.accion,
        comentario: req.body.comentario
      })
    );
  } catch (err) {
    return next(err);
  }
}

function leer(req, res, next) {
  try {
    return res.status(200).json(
      comunicadoService.marcarComunicadoLeido({
        usuario: req.usuario,
        comunicadoId: req.params.id
      })
    );
  } catch (err) {
    return next(err);
  }
}

function reporteLectura(req, res, next) {
  try {
    return res.status(200).json(comunicadoService.obtenerReporteLectura(req.params.id));
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listar,
  crear,
  revisar,
  leer,
  reporteLectura
};
