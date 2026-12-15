'use strict';

const regenciaService = require('../services/regenciaService');

function resumenDia(req, res, next) {
  try {
    return res.status(200).json(regenciaService.obtenerResumenDia(req.query.fecha));
  } catch (err) {
    return next(err);
  }
}

function registrarAsistencia(req, res, next) {
  try {
    const resultado = regenciaService.registrarAsistencia({
      usuario: req.usuario,
      ...req.body
    });
    return res.status(201).json(resultado);
  } catch (err) {
    return next(err);
  }
}

function deshacerAsistencia(req, res, next) {
  try {
    const resultado = regenciaService.deshacerAsistencia({
      usuario: req.usuario,
      asistenciaId: req.params.id
    });
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
}

function registrarLicencia(req, res, next) {
  try {
    const resultado = regenciaService.registrarLicenciaMedica({
      usuario: req.usuario,
      ...req.body
    });
    return res.status(201).json(resultado);
  } catch (err) {
    return next(err);
  }
}

function listarLicencias(req, res, next) {
  try {
    return res.status(200).json(regenciaService.listarLicencias({ cursoId: req.query.cursoId }));
  } catch (err) {
    return next(err);
  }
}

function consultarDirectorio(req, res, next) {
  try {
    return res.status(200).json(regenciaService.consultarDirectorioRetiros(req.query.q || ''));
  } catch (err) {
    return next(err);
  }
}

function obtenerDisciplina(req, res, next) {
  try {
    return res.status(200).json(
      regenciaService.obtenerHistorialDisciplinario({
        usuario: req.usuario,
        estudianteId: req.params.estudianteId
      })
    );
  } catch (err) {
    return next(err);
  }
}

function registrarDisciplina(req, res, next) {
  try {
    return res.status(201).json(
      regenciaService.registrarHistorialDisciplinario({
        usuario: req.usuario,
        ...req.body
      })
    );
  } catch (err) {
    return next(err);
  }
}

function solicitarCambioContacto(req, res, next) {
  try {
    return res.status(201).json(
      regenciaService.solicitarCambioContacto({
        usuario: req.usuario,
        ...req.body
      })
    );
  } catch (err) {
    return next(err);
  }
}

function listarCambiosContacto(req, res, next) {
  try {
    return res.status(200).json(regenciaService.listarCambiosContacto(req.usuario));
  } catch (err) {
    return next(err);
  }
}

function validarCambioContacto(req, res, next) {
  try {
    return res.status(200).json(
      regenciaService.validarCambioContacto({
        usuario: req.usuario,
        solicitudId: req.params.id,
        estado: req.body.estado
      })
    );
  } catch (err) {
    return next(err);
  }
}

function solicitarRetiroTemporal(req, res, next) {
  try {
    return res.status(201).json(
      regenciaService.solicitarRetiroTemporal({
        usuario: req.usuario,
        ...req.body
      })
    );
  } catch (err) {
    return next(err);
  }
}

function listarRetirosTemporales(req, res, next) {
  try {
    return res.status(200).json(regenciaService.listarRetirosTemporales(req.usuario));
  } catch (err) {
    return next(err);
  }
}

function validarRetiroTemporal(req, res, next) {
  try {
    return res.status(200).json(
      regenciaService.validarRetiroTemporal({
        usuario: req.usuario,
        solicitudId: req.params.id,
        estado: req.body.estado
      })
    );
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  resumenDia,
  registrarAsistencia,
  deshacerAsistencia,
  registrarLicencia,
  listarLicencias,
  consultarDirectorio,
  obtenerDisciplina,
  registrarDisciplina,
  solicitarCambioContacto,
  listarCambiosContacto,
  validarCambioContacto,
  solicitarRetiroTemporal,
  listarRetirosTemporales,
  validarRetiroTemporal
};
