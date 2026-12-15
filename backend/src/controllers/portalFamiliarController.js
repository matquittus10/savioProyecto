'use strict';

const portalFamiliarService = require('../services/portalFamiliarService');

function listarRepresentados(req, res, next) {
  try {
    const representados = portalFamiliarService.listarRepresentados(req.usuario.id);
    return res.status(200).json({ representados });
  } catch (err) {
    return next(err);
  }
}

function obtenerResumenEstudiante(req, res, next) {
  try {
    const resumen = portalFamiliarService.obtenerResumenEstudiante({
      usuario: req.usuario,
      estudianteId: req.params.estudianteId
    });
    return res.status(200).json(resumen);
  } catch (err) {
    return next(err);
  }
}

function obtenerMiResumen(req, res, next) {
  try {
    const resumen = portalFamiliarService.obtenerMiResumenEstudiante(req.usuario);
    return res.status(200).json(resumen);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listarRepresentados,
  obtenerResumenEstudiante,
  obtenerMiResumen
};
