'use strict';

const ROLES = Object.freeze({
  DOCENTE: 'docente',
  SECRETARIA: 'secretaria',
  REGENTE: 'regente',
  DIRECTOR: 'director',
  APODERADO: 'apoderado',
  ESTUDIANTE: 'estudiante'
});

const TODOS_LOS_ROLES = Object.freeze(Object.values(ROLES));

const LIMITES_DIMENSIONES = Object.freeze({
  SER_MIN: 0,
  SER_MAX: 5,
  SABER_MIN: 0,
  SABER_MAX: 45,
  HACER_MIN: 0,
  HACER_MAX: 40,
  DECIDIR_MIN: 0,
  DECIDIR_MAX: 5,
  AUTOEVALUACION_MIN: 0,
  AUTOEVALUACION_MAX: 5,
  TOTAL_MAX: 100
});

const NOTA_MINIMA_APROBACION = 51;
const TRIMESTRES_VALIDOS = Object.freeze([1, 2, 3]);
const ETIQUETA_PARCIAL_RECUPERABLE = 'En proceso / recuperable';
const ETIQUETA_CIERRE_APROBADO = 'Aprobado';
const ETIQUETA_CIERRE_RIESGO = 'Requiere recuperación';

const REGLAS_ASISTENCIA = Object.freeze({
  HORA_INGRESO_MINUTOS: 7 * 60 + 30, // 07:30
  HORA_TOLERANCIA_MINUTOS: 7 * 60 + 40, // 07:40
  HORA_LIMITE_DOS_PERIODOS_MINUTOS: 8 * 60, // 08:00
  UMBRAL_ATRASOS_CITACION: 3,
  VENTANA_DESHACER_SEGUNDOS: 300
});

const TIPOS_ASISTENCIA = Object.freeze({
  PRESENTE: 'presente',
  ATRASO: 'atraso',
  FALTA: 'falta'
});

const ESTADOS_ESTUDIANTE = Object.freeze({
  ACTIVO: 'activo',
  RETIRADO: 'retirado'
});

const ESTADOS_COMUNICADO = Object.freeze({
  BORRADOR: 'borrador',
  PENDIENTE_APROBACION: 'pendiente_aprobacion',
  DEVUELTO: 'devuelto',
  PUBLICADO: 'publicado'
});

const ESTADOS_TRAMITE = Object.freeze({
  SOLICITADO: 'solicitado',
  EN_PROCESO: 'en_proceso',
  LISTO_RETIRO: 'listo_retiro',
  ENTREGADO_PDF: 'entregado_pdf'
});

const TIPOS_TRAMITE = Object.freeze([
  'certificado_estudios',
  'reposicion_boleta',
  'constancia_inscripcion',
  'traslado',
  'pre_reinscripcion'
]);

const ESTADOS_SOLICITUD_VALIDACION = Object.freeze({
  PENDIENTE: 'pendiente_validacion',
  APROBADO: 'aprobado',
  RECHAZADO: 'rechazado'
});

const TIPOS_EVENTO_CALENDARIO = Object.freeze([
  'examen',
  'entrega',
  'acto_civico',
  'cierre_trimestral'
]);

const ESTADOS_MENSAJE = Object.freeze({
  ENTREGADO: 'entregado',
  ENCOLADO_FUERA_HORARIO: 'encolado_fuera_horario',
  RESPONDIDO: 'respondido'
});

const AUTH_CONFIG = Object.freeze({
  COOKIE_NAME: 'savio_token',
  CODIGO_LONGITUD: 6,
  CODIGO_EXPIRACION_SEGUNDOS: 300,
  JWT_EXPIRES_IN_DEFAULT: '30m',
  COOKIE_MAX_AGE_MS: 30 * 60 * 1000,
  BCRYPT_SALT_ROUNDS: 10,
  MIN_PASSWORD_LENGTH: 6
});

const RATE_LIMIT_CONFIG = Object.freeze({
  AUTH_WINDOW_MS: 15 * 60 * 1000,
  AUTH_MAX_ATTEMPTS: 25
});

const INFRAESTRUCTURA_CONFIG = Object.freeze({
  SALTOS_PROXY_CONFIABLES: 2
});

module.exports = {
  ROLES,
  TODOS_LOS_ROLES,
  LIMITES_DIMENSIONES,
  NOTA_MINIMA_APROBACION,
  TRIMESTRES_VALIDOS,
  ETIQUETA_PARCIAL_RECUPERABLE,
  ETIQUETA_CIERRE_APROBADO,
  ETIQUETA_CIERRE_RIESGO,
  REGLAS_ASISTENCIA,
  TIPOS_ASISTENCIA,
  ESTADOS_ESTUDIANTE,
  ESTADOS_COMUNICADO,
  ESTADOS_TRAMITE,
  TIPOS_TRAMITE,
  ESTADOS_SOLICITUD_VALIDACION,
  TIPOS_EVENTO_CALENDARIO,
  ESTADOS_MENSAJE,
  AUTH_CONFIG,
  RATE_LIMIT_CONFIG,
  INFRAESTRUCTURA_CONFIG
};
