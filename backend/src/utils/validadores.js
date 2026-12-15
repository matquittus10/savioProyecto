'use strict';

const {
  LIMITES_DIMENSIONES,
  NOTA_MINIMA_APROBACION,
  TRIMESTRES_VALIDOS,
  REGLAS_ASISTENCIA
} = require('./constantes');

function esEnteroPositivo(valor) {
  const numero = Number(valor);
  return Number.isInteger(numero) && numero > 0;
}

function esFechaIsoValida(valor) {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    return false;
  }
  const fecha = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().startsWith(valor);
}

function esHoraValida(valor) {
  if (typeof valor !== 'string' || !/^([01]\d|2[0-3]):([0-5]\d)$/.test(valor)) {
    return false;
  }
  return true;
}

function horaAMinutos(horaTexto) {
  const [horas, minutos] = horaTexto.split(':').map(Number);
  return horas * 60 + minutos;
}

function obtenerFechaHoyIso(referencia = new Date()) {
  const anio = referencia.getFullYear();
  const mes = String(referencia.getMonth() + 1).padStart(2, '0');
  const dia = String(referencia.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

function validarDimension(nombre, valor, min, max) {
  const numero = Number(valor);
  if (valor === '' || valor === null || valor === undefined || Number.isNaN(numero)) {
    return `${nombre} debe ser un valor numérico válido.`;
  }
  if (numero < min || numero > max) {
    return `${nombre} debe estar entre ${min} y ${max} (recibido: ${numero}).`;
  }
  return null;
}

function validarCalificacionPorDimensiones(registro) {
  const errores = [];
  const validaciones = [
    validarDimension('Ser', registro.ser, LIMITES_DIMENSIONES.SER_MIN, LIMITES_DIMENSIONES.SER_MAX),
    validarDimension('Saber', registro.saber, LIMITES_DIMENSIONES.SABER_MIN, LIMITES_DIMENSIONES.SABER_MAX),
    validarDimension('Hacer', registro.hacer, LIMITES_DIMENSIONES.HACER_MIN, LIMITES_DIMENSIONES.HACER_MAX),
    validarDimension('Decidir', registro.decidir, LIMITES_DIMENSIONES.DECIDIR_MIN, LIMITES_DIMENSIONES.DECIDIR_MAX),
    validarDimension(
      'Autoevaluación',
      registro.autoevaluacion,
      LIMITES_DIMENSIONES.AUTOEVALUACION_MIN,
      LIMITES_DIMENSIONES.AUTOEVALUACION_MAX
    )
  ];

  for (const mensaje of validaciones) {
    if (mensaje) {
      errores.push(mensaje);
    }
  }

  if (errores.length > 0) {
    return { esValido: false, errores };
  }

  const ser = Number(registro.ser);
  const saber = Number(registro.saber);
  const hacer = Number(registro.hacer);
  const decidir = Number(registro.decidir);
  const autoevaluacion = Number(registro.autoevaluacion);
  const total = Math.round((ser + saber + hacer + decidir + autoevaluacion) * 100) / 100;
  const tieneAlertaRiesgo = total < NOTA_MINIMA_APROBACION;

  return {
    esValido: true,
    errores: [],
    valores: {
      ser,
      saber,
      hacer,
      decidir,
      autoevaluacion,
      total,
      tieneAlertaRiesgo
    }
  };
}

function esTrimestreValido(trimestre) {
  return TRIMESTRES_VALIDOS.includes(Number(trimestre));
}

function evaluarReglaAtraso(horaRegistro) {
  if (!esHoraValida(horaRegistro)) {
    return { esValido: false, error: 'Formato de hora inválido (usar HH:MM).' };
  }
  const minutos = horaAMinutos(horaRegistro);
  const cuentaComoAtraso = minutos > REGLAS_ASISTENCIA.HORA_TOLERANCIA_MINUTOS;
  const faltaDosPrimerosPeriodos = minutos > REGLAS_ASISTENCIA.HORA_LIMITE_DOS_PERIODOS_MINUTOS;
  return {
    esValido: true,
    cuentaComoAtraso,
    faltaDosPrimerosPeriodos
  };
}

function esTelefonoBolivianoValido(telefono) {
  if (typeof telefono !== 'string') {
    return false;
  }
  const limpio = telefono.replace(/[\s-]/g, '');
  return /^[67]\d{7}$/.test(limpio) || /^2\d{6,7}$/.test(limpio);
}

function esCiValido(ci) {
  if (typeof ci !== 'string') {
    return false;
  }
  return /^[0-9]{5,10}(-[A-Z]{1,2})?$/i.test(ci.trim());
}

function evaluarVentanaLaboralDocente(fechaHoraIso, horarioDocente) {
  const fecha = fechaHoraIso ? new Date(fechaHoraIso) : new Date();
  if (Number.isNaN(fecha.getTime())) {
    return { estaEnHorario: false, notificarDesde: null };
  }

  const diaSemana = fecha.getDay(); // 0=Dom, 1=Lun .. 6=Sab
  const diasPermitidos = String(horarioDocente.dias_habiles || '1,2,3,4,5')
    .split(',')
    .map((d) => Number(d.trim()))
    .filter((d) => d >= 0 && d <= 6);

  const horaInicio = horarioDocente.hora_inicio || '08:00';
  const horaFin = horarioDocente.hora_fin || '13:00';
  const minutosActuales = fecha.getHours() * 60 + fecha.getMinutes();
  const minutosInicio = horaAMinutos(horaInicio);
  const minutosFin = horaAMinutos(horaFin);

  const esDiaHabil = diasPermitidos.includes(diaSemana);
  const estaEnHorario = esDiaHabil && minutosActuales >= minutosInicio && minutosActuales <= minutosFin;

  if (estaEnHorario) {
    return { estaEnHorario: true, notificarDesde: fecha.toISOString() };
  }

  const siguiente = new Date(fecha.getTime());
  const [inicioH, inicioM] = horaInicio.split(':').map(Number);

  if (esDiaHabil && minutosActuales < minutosInicio) {
    siguiente.setHours(inicioH, inicioM, 0, 0);
  } else {
    siguiente.setDate(siguiente.getDate() + 1);
    siguiente.setHours(inicioH, inicioM, 0, 0);
    for (let i = 0; i < 7; i += 1) {
      if (diasPermitidos.includes(siguiente.getDay())) {
        break;
      }
      siguiente.setDate(siguiente.getDate() + 1);
    }
  }

  return {
    estaEnHorario: false,
    notificarDesde: siguiente.toISOString()
  };
}

module.exports = {
  esEnteroPositivo,
  esFechaIsoValida,
  esHoraValida,
  horaAMinutos,
  obtenerFechaHoyIso,
  validarCalificacionPorDimensiones,
  esTrimestreValido,
  evaluarReglaAtraso,
  esTelefonoBolivianoValido,
  esCiValido,
  evaluarVentanaLaboralDocente
};
