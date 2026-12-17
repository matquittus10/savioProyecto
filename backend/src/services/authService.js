'use strict';

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const usuarioModel = require('../models/usuarioModel');
const auditModel = require('../models/auditModel');
const { obtenerSecretoJwt } = require('../middleware/authMiddleware');
const { AppError } = require('../utils/errores');
const { AUTH_CONFIG, ROLES } = require('../utils/constantes');
const { sanitizarTexto } = require('../utils/sanitizador');

function generarCodigoNumericoSeisDigitos() {
  const numero = crypto.randomInt(100000, 1000000);
  return String(numero);
}

function emitirTokenSesion(usuario) {
  const jti = crypto.randomUUID();
  const expiresIn = process.env.JWT_EXPIRES_IN || AUTH_CONFIG.JWT_EXPIRES_IN_DEFAULT;
  const token = jwt.sign(
    {
      sub: usuario.id,
      rol: usuario.rol,
      jti
    },
    obtenerSecretoJwt(),
    { expiresIn }
  );
  return { token, jti };
}

function mapearPerfilPublico(usuario) {
  const perfil = {
    id: usuario.id,
    nombreCompleto: usuario.nombre_completo,
    usuario: usuario.usuario,
    correoInstitucional: usuario.correo_institucional,
    rol: usuario.rol,
    esAsesorCurso: Boolean(usuario.es_asesor_curso)
  };

  if (usuario.rol === ROLES.ESTUDIANTE) {
    const estudiante = usuarioModel.obtenerEstudiantePorUsuarioId(usuario.id);
    if (estudiante) {
      perfil.estudiante = {
        id: estudiante.id,
        rude: estudiante.rude,
        cursoId: estudiante.curso_id,
        cursoNombre: estudiante.curso_nombre
      };
    }
  }

  return perfil;
}

function iniciarSesionInstitucional({ usuario, password }) {
  const usuarioLimpio = sanitizarTexto(usuario, 80);
  if (!usuarioLimpio || typeof password !== 'string' || password.length === 0) {
    throw new AppError('Ingresa tu usuario y contraseña.', 400, 'CREDENCIALES_INCOMPLETAS');
  }

  const cuenta = usuarioModel.buscarPorUsuarioConHash(usuarioLimpio);
  if (!cuenta || !cuenta.password_hash) {
    auditModel.registrarAuditoria({
      accion: 'LOGIN_INSTITUCIONAL',
      recurso: '/api/auth/login',
      resultado: 'FALLIDO',
      detalle: `Intento fallido para usuario ${usuarioLimpio}`
    });
    throw new AppError('Usuario o contraseña incorrectos.', 401, 'CREDENCIALES_INVALIDAS');
  }

  const esPasswordValido = bcrypt.compareSync(password, cuenta.password_hash);
  if (!esPasswordValido) {
    auditModel.registrarAuditoria({
      usuarioId: cuenta.id,
      rol: cuenta.rol,
      accion: 'LOGIN_INSTITUCIONAL',
      recurso: '/api/auth/login',
      resultado: 'FALLIDO',
      detalle: 'Contraseña incorrecta'
    });
    throw new AppError('Usuario o contraseña incorrectos.', 401, 'CREDENCIALES_INVALIDAS');
  }

  const { token } = emitirTokenSesion(cuenta);
  auditModel.registrarAuditoria({
    usuarioId: cuenta.id,
    rol: cuenta.rol,
    accion: 'LOGIN_INSTITUCIONAL',
    recurso: '/api/auth/login',
    resultado: 'EXITOSO'
  });

  return { token, usuario: mapearPerfilPublico(cuenta) };
}

function iniciarSesionSsoM365({ correoInstitucional }) {
  const correo = sanitizarTexto(correoInstitucional, 120);
  if (!correo || !correo.includes('@')) {
    throw new AppError('Ingresa un correo institucional válido de Microsoft 365.', 400, 'CORREO_INVALIDO');
  }

  const cuenta = usuarioModel.buscarPorCorreoInstitucional(correo);
  const rolesSso = [ROLES.DOCENTE, ROLES.ESTUDIANTE];
  if (!cuenta || !rolesSso.includes(cuenta.rol)) {
    throw new AppError('No encontramos una cuenta institucional activa de docente o estudiante con ese correo.', 401, 'SSO_NO_ENCONTRADO');
  }

  const { token } = emitirTokenSesion(cuenta);
  auditModel.registrarAuditoria({
    usuarioId: cuenta.id,
    rol: cuenta.rol,
    accion: 'LOGIN_SSO_M365_SIMULADO',
    recurso: '/api/auth/sso-m365',
    resultado: 'EXITOSO'
  });

  return { token, usuario: mapearPerfilPublico(cuenta) };
}

function exigirRecuperacionAutorizada(cuenta, recurso) {
  if (cuenta.es_demo) return;

  auditModel.registrarAuditoria({
    usuarioId: cuenta.id,
    rol: cuenta.rol,
    accion: 'RECUPERACION_AUTONOMA',
    recurso,
    resultado: 'FALLIDO',
    detalle: 'Cuenta fuera de la demostración académica'
  });
  throw new AppError('La recuperación simulada no está disponible para esta cuenta.', 403, 'RECUPERACION_NO_PERMITIDA');
}

function solicitarCodigoAcceso({ identificador, proposito = 'login' }) {
  if (!['login', 'recuperacion'].includes(proposito)) {
    throw new AppError('Selecciona ingreso o recuperación de acceso.', 400, 'PROPOSITO_INVALIDO');
  }
  const idLimpio = sanitizarTexto(identificador, 60);
  if (!idLimpio) {
    throw new AppError('Ingresa tu número de carnet (CI) o número de celular registrado.', 400, 'IDENTIFICADOR_REQUERIDO');
  }

  const cuenta = usuarioModel.buscarPorCiOTelefono(idLimpio);
  if (!cuenta) {
    throw new AppError(
      'No encontramos ese carnet o celular en el padrón del colegio. Verifica el número o consulta en Secretaría.',
      404,
      'CUENTA_NO_ENCONTRADA'
    );
  }

  if (proposito === 'login' && cuenta.rol !== ROLES.APODERADO) {
    throw new AppError(
      'El ingreso con código por celular es para familias y apoderados. Usa el acceso institucional.',
      400,
      'FLUJO_NO_CORRESPONDE'
    );
  }

  if (proposito === 'recuperacion') {
    exigirRecuperacionAutorizada(cuenta, '/api/auth/codigo/solicitar');
  }

  const codigo = generarCodigoNumericoSeisDigitos();
  const expiraEn = new Date(Date.now() + AUTH_CONFIG.CODIGO_EXPIRACION_SEGUNDOS * 1000).toISOString();
  usuarioModel.guardarCodigoAcceso(cuenta.id, codigo, proposito, expiraEn);

  auditModel.registrarAuditoria({
    usuarioId: cuenta.id,
    rol: cuenta.rol,
    accion: proposito === 'recuperacion' ? 'SOLICITAR_RECUPERACION' : 'SOLICITAR_CODIGO_FAMILIA',
    recurso: '/api/auth/codigo/solicitar',
    resultado: 'EXITOSO'
  });

  const respuesta = {
    mensaje: 'Se generó un código de 6 números para esta cuenta.',
    expiraEnSegundos: AUTH_CONFIG.CODIGO_EXPIRACION_SEGUNDOS
  };

  const mostrarCodigoDemo = process.env.DEMO_MOSTRAR_CODIGO === 'true'
    && proposito === 'login' && cuenta.rol === ROLES.APODERADO && cuenta.es_demo;
  if (mostrarCodigoDemo) {
    respuesta.codigoDemo = codigo;
  }

  return respuesta;
}

function verificarCodigoAcceso({ identificador, codigo }) {
  const idLimpio = sanitizarTexto(identificador, 60);
  const codigoLimpio = sanitizarTexto(codigo, 10);

  if (!idLimpio || !/^\d{6}$/.test(codigoLimpio)) {
    throw new AppError('Ingresa tu CI o celular y el código de 6 números.', 400, 'CODIGO_INVALIDO');
  }

  const cuenta = usuarioModel.buscarPorCiOTelefono(idLimpio);
  if (!cuenta || cuenta.rol !== ROLES.APODERADO) {
    auditModel.registrarAuditoria({
      accion: 'LOGIN_FAMILIA_CODIGO',
      recurso: '/api/auth/codigo/verificar',
      resultado: 'FALLIDO',
      detalle: 'Cuenta familiar no encontrada o rol incompatible'
    });
    throw new AppError('Código o datos de acceso incorrectos.', 401, 'VERIFICACION_FALLIDA');
  }

  const registroCodigo = usuarioModel.obtenerCodigoValido(cuenta.id, codigoLimpio, 'login');
  if (!registroCodigo) {
    auditModel.registrarAuditoria({
      usuarioId: cuenta.id,
      rol: cuenta.rol,
      accion: 'LOGIN_FAMILIA_CODIGO',
      recurso: '/api/auth/codigo/verificar',
      resultado: 'FALLIDO',
      detalle: 'Código incorrecto o ya utilizado'
    });
    throw new AppError('El código de 6 números es incorrecto o ya fue utilizado.', 401, 'CODIGO_INCORRECTO');
  }

  const estaExpirado = new Date(registroCodigo.expira_en).getTime() < Date.now();
  if (estaExpirado) {
    auditModel.registrarAuditoria({
      usuarioId: cuenta.id,
      rol: cuenta.rol,
      accion: 'LOGIN_FAMILIA_CODIGO',
      recurso: '/api/auth/codigo/verificar',
      resultado: 'FALLIDO',
      detalle: 'Código expirado'
    });
    throw new AppError('El código venció. Solicita uno nuevo en un toque.', 401, 'CODIGO_EXPIRADO');
  }

  usuarioModel.marcarCodigoUsado(registroCodigo.id);
  const { token } = emitirTokenSesion(cuenta);

  auditModel.registrarAuditoria({
    usuarioId: cuenta.id,
    rol: cuenta.rol,
    accion: 'LOGIN_FAMILIA_CODIGO',
    recurso: '/api/auth/codigo/verificar',
    resultado: 'EXITOSO'
  });

  return { token, usuario: mapearPerfilPublico(cuenta) };
}

function recuperarAccesoAutonomo({ identificador, codigo, nuevaPassword }) {
  const idLimpio = sanitizarTexto(identificador, 60);
  const codigoLimpio = sanitizarTexto(codigo, 10);

  if (!idLimpio || !/^\d{6}$/.test(codigoLimpio)) {
    throw new AppError('Ingresa tu dato registrado y el código de 6 números de recuperación.', 400, 'DATOS_RECUPERACION_INVALIDOS');
  }

  const cuenta = usuarioModel.buscarPorCiOTelefono(idLimpio);
  if (!cuenta) {
    throw new AppError('No se pudo verificar la cuenta indicada.', 404, 'CUENTA_NO_ENCONTRADA');
  }

  exigirRecuperacionAutorizada(cuenta, '/api/auth/recuperar');
  const registroCodigo = usuarioModel.obtenerCodigoValido(cuenta.id, codigoLimpio, 'recuperacion');
  if (!registroCodigo || new Date(registroCodigo.expira_en).getTime() < Date.now()) {
    throw new AppError('El código de recuperación es inválido o expiró.', 401, 'CODIGO_RECUPERACION_INVALIDO');
  }

  if (cuenta.rol !== ROLES.APODERADO) {
    if (typeof nuevaPassword !== 'string' || nuevaPassword.length < AUTH_CONFIG.MIN_PASSWORD_LENGTH) {
      throw new AppError(
        `La nueva contraseña debe tener al menos ${AUTH_CONFIG.MIN_PASSWORD_LENGTH} caracteres.`,
        400,
        'PASSWORD_DEBIL'
      );
    }
    const nuevoHash = bcrypt.hashSync(nuevaPassword, AUTH_CONFIG.BCRYPT_SALT_ROUNDS);
    usuarioModel.actualizarPassword(cuenta.id, nuevoHash);
  }

  usuarioModel.marcarCodigoUsado(registroCodigo.id);
  const { token } = emitirTokenSesion(cuenta);

  auditModel.registrarAuditoria({
    usuarioId: cuenta.id,
    rol: cuenta.rol,
    accion: 'RECUPERACION_AUTONOMA',
    recurso: '/api/auth/recuperar',
    resultado: 'EXITOSO'
  });

  return {
    mensaje: 'Tu acceso fue restablecido correctamente.',
    token,
    usuario: mapearPerfilPublico(cuenta)
  };
}

function obtenerPerfilAutenticado(usuarioId) {
  const cuenta = usuarioModel.buscarPorId(usuarioId);
  if (!cuenta) {
    throw new AppError('Usuario no encontrado.', 404, 'USUARIO_NO_ENCONTRADO');
  }
  return mapearPerfilPublico(cuenta);
}

function cerrarSesion(usuario) {
  if (usuario && usuario.jti) {
    usuarioModel.revocarToken(usuario.jti);
  }
  auditModel.registrarAuditoria({
    usuarioId: usuario ? usuario.id : null,
    rol: usuario ? usuario.rol : null,
    accion: 'LOGOUT',
    recurso: '/api/auth/logout',
    resultado: 'EXITOSO'
  });
  return { mensaje: 'Sesión cerrada correctamente.' };
}

module.exports = {
  iniciarSesionInstitucional,
  iniciarSesionSsoM365,
  solicitarCodigoAcceso,
  verificarCodigoAcceso,
  recuperarAccesoAutonomo,
  obtenerPerfilAutenticado,
  cerrarSesion
};
