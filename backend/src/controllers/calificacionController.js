'use strict';

const calificacionService = require('../services/calificacionService');

function listarCursos(req, res, next) {
  try {
    const resultado = calificacionService.listarCursosYAsignaciones(req.usuario);
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
}

function obtenerPlanilla(req, res, next) {
  try {
    const resultado = calificacionService.obtenerPlanillaCurso({
      usuario: req.usuario,
      cursoId: req.params.cursoId,
      materiaId: req.query.materiaId,
      trimestre: req.query.trimestre || 1
    });
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
}

function guardarCalificaciones(req, res, next) {
  try {
    const resultado = calificacionService.guardarCalificacionesBatch({
      usuario: req.usuario,
      cursoId: req.body.cursoId,
      materiaId: req.body.materiaId,
      trimestre: req.body.trimestre || 1,
      registros: req.body.registros
    });
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
}

function importarCsv(req, res, next) {
  try {
    const resultado = calificacionService.importarCalificacionesCsv({
      usuario: req.usuario,
      cursoId: req.body.cursoId,
      materiaId: req.body.materiaId,
      trimestre: req.body.trimestre || 1,
      csvContenido: req.body.csvContenido
    });
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
}

function listarRiesgo(req, res, next) {
  try {
    const resultado = calificacionService.listarRiesgoAcademico({
      cursoId: req.query.cursoId,
      trimestre: req.query.trimestre || 1
    });
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
}

function exportarSie(req, res, next) {
  try {
    const { nombreArchivo, csv } = calificacionService.generarExportacionSieCsv({
      usuario: req.usuario,
      cursoId: req.query.cursoId,
      trimestre: req.query.trimestre || 1
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${nombreArchivo}"`);
    return res.status(200).send(csv);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listarCursos,
  obtenerPlanilla,
  guardarCalificaciones,
  importarCsv,
  listarRiesgo,
  exportarSie
};
