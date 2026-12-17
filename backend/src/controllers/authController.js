'use strict';

const authService = require('../services/authService');
const { AUTH_CONFIG } = require('../utils/constantes');

function obtenerOpcionesCookie() {
  const usarSecure = process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: usarSecure,
    maxAge: AUTH_CONFIG.COOKIE_MAX_AGE_MS,
    path: '/'
  };
}

function login(req, res, next) {
  try {
    const { token, usuario } = authService.iniciarSesionInstitucional(req.body || {});
    res.cookie(AUTH_CONFIG.COOKIE_NAME, token, obtenerOpcionesCookie());
    return res.status(200).json({ usuario });
  } catch (err) {
    return next(err);
  }
}

function ssoM365(req, res, next) {
  try {
    const { token, usuario } = authService.iniciarSesionSsoM365(req.body || {});
    res.cookie(AUTH_CONFIG.COOKIE_NAME, token, obtenerOpcionesCookie());
    return res.status(200).json({ usuario });
  } catch (err) {
    return next(err);
  }
}

function solicitarCodigo(req, res, next) {
  try {
    const resultado = authService.solicitarCodigoAcceso(req.body || {});
    res.set('Cache-Control', 'no-store');
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
}

function verificarCodigo(req, res, next) {
  try {
    const { token, usuario } = authService.verificarCodigoAcceso(req.body || {});
    res.cookie(AUTH_CONFIG.COOKIE_NAME, token, obtenerOpcionesCookie());
    return res.status(200).json({ usuario });
  } catch (err) {
    return next(err);
  }
}

function recuperar(req, res, next) {
  try {
    const { mensaje, token, usuario } = authService.recuperarAccesoAutonomo(req.body || {});
    res.cookie(AUTH_CONFIG.COOKIE_NAME, token, obtenerOpcionesCookie());
    return res.status(200).json({ mensaje, usuario });
  } catch (err) {
    return next(err);
  }
}

function me(req, res, next) {
  try {
    const usuario = authService.obtenerPerfilAutenticado(req.usuario.id);
    return res.status(200).json({ usuario });
  } catch (err) {
    return next(err);
  }
}

function logout(req, res, next) {
  try {
    const resultado = authService.cerrarSesion(req.usuario);
    res.clearCookie(AUTH_CONFIG.COOKIE_NAME, { path: '/' });
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  login,
  ssoM365,
  solicitarCodigo,
  verificarCodigo,
  recuperar,
  me,
  logout
};
