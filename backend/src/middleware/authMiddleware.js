'use strict';

const jwt = require('jsonwebtoken');
const usuarioModel = require('../models/usuarioModel');
const auditModel = require('../models/auditModel');
const { AUTH_CONFIG } = require('../utils/constantes');

function obtenerSecretoJwt() {
  const secretoJwt = process.env.JWT_SECRET;
  if (!secretoJwt) {
    throw new Error('JWT_SECRET debe estar configurado para iniciar la autenticacion.');
  }
  return secretoJwt;
}

function extraerToken(req) {
  if (req.cookies && req.cookies[AUTH_CONFIG.COOKIE_NAME]) {
    return req.cookies[AUTH_CONFIG.COOKIE_NAME];
  }
  const encabezado = req.headers.authorization;
  if (encabezado && encabezado.startsWith('Bearer ')) {
    return encabezado.slice(7).trim();
  }
  return null;
}

function autenticar(req, res, next) {
  const token = extraerToken(req);
  if (!token) {
    return res.status(401).json({
      error: 'Debes iniciar sesión para acceder a este recurso.',
      codigo: 'NO_AUTENTICADO'
    });
  }

  try {
    const payload = jwt.verify(token, obtenerSecretoJwt());
    if (payload.jti && usuarioModel.estaTokenRevocado(payload.jti)) {
      return res.status(401).json({
        error: 'Tu sesión fue cerrada. Ingresa nuevamente.',
        codigo: 'SESION_REVOCADA'
      });
    }

    const usuario = usuarioModel.buscarPorId(payload.sub);
    if (!usuario || !usuario.activo) {
      return res.status(401).json({
        error: 'Cuenta inactiva o inválida.',
        codigo: 'USUARIO_INVALIDO'
      });
    }

    req.usuario = {
      id: usuario.id,
      nombreCompleto: usuario.nombre_completo,
      rol: usuario.rol,
      esAsesorCurso: Boolean(usuario.es_asesor_curso),
      jti: payload.jti
    };
    return next();
  } catch (_err) {
    return res.status(401).json({
      error: 'Tu sesión expiró o el token es inválido. Ingresa nuevamente.',
      codigo: 'TOKEN_INVALIDO'
    });
  }
}

function requerirRoles(...rolesPermitidos) {
  return (req, res, next) => {
    if (!req.usuario) {
      return res.status(401).json({
        error: 'Autenticación requerida.',
        codigo: 'NO_AUTENTICADO'
      });
    }

    const tienePermiso = rolesPermitidos.includes(req.usuario.rol);
    if (!tienePermiso) {
      auditModel.registrarAuditoria({
        usuarioId: req.usuario.id,
        rol: req.usuario.rol,
        accion: `${req.method} ${req.originalUrl}`,
        recurso: req.baseUrl || req.path,
        resultado: 'DENEGADO_RBAC',
        detalle: `Rol ${req.usuario.rol} intentó acceder a ruta restringida a [${rolesPermitidos.join(', ')}]`
      });

      return res.status(403).json({
        error: 'No tienes permisos para realizar esta acción.',
        codigo: 'ACCESO_DENEGADO'
      });
    }

    return next();
  };
}

module.exports = {
  obtenerSecretoJwt,
  autenticar,
  requerirRoles
};
