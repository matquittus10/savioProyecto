'use strict';

const regenciaModel = require('../models/regenciaModel');
const estudianteModel = require('../models/estudianteModel');
const auditModel = require('../models/auditModel');
const { AppError } = require('../utils/errores');
const {
  ROLES,
  REGLAS_ASISTENCIA,
  TIPOS_ASISTENCIA,
  ESTADOS_SOLICITUD_VALIDACION
} = require('../utils/constantes');
const {
  esEnteroPositivo,
  esFechaIsoValida,
  esHoraValida,
  obtenerFechaHoyIso,
  evaluarReglaAtraso,
  esTelefonoBolivianoValido,
  esCiValido
} = require('../utils/validadores');
const { sanitizarTexto } = require('../utils/sanitizador');

function obtenerResumenDia(fecha) {
  const fechaIso = fecha && esFechaIsoValida(fecha) ? fecha : obtenerFechaHoyIso();
  const { conteos, licenciasHoy, recientes } = regenciaModel.obtenerResumenAsistenciaDia(fechaIso);

  const mapa = Object.fromEntries(conteos.map((c) => [c.tipo, c.total]));
  return {
    fecha: fechaIso,
    presentes: mapa[TIPOS_ASISTENCIA.PRESENTE] || 0,
    faltas: mapa[TIPOS_ASISTENCIA.FALTA] || 0,
    atrasos: mapa[TIPOS_ASISTENCIA.ATRASO] || 0,
    licencias: licenciasHoy,
    recientes: recientes.map((r) => ({
      id: r.id,
      estudianteId: r.estudiante_id,
      estudianteNombre: `${r.nombres} ${r.apellidos}`,
      rude: r.rude,
      cursoNombre: r.curso_nombre,
      fecha: r.fecha,
      hora: r.hora,
      tipo: r.tipo,
      faltaDosPrimerosPeriodos: Boolean(r.falta_dos_primeros_periodos),
      observacion: r.observacion,
      creadoEn: r.creado_en
    }))
  };
}

function registrarAsistencia({ usuario, estudianteId, tipo, fecha, hora, observacion }) {
  if (!esEnteroPositivo(estudianteId)) {
    throw new AppError('Debes seleccionar un estudiante válido.', 400, 'ESTUDIANTE_INVALIDO');
  }
  if (!Object.values(TIPOS_ASISTENCIA).includes(tipo)) {
    throw new AppError('Tipo de asistencia inválido (presente, atraso o falta).', 400, 'TIPO_ASISTENCIA_INVALIDO');
  }

  const estudiante = estudianteModel.buscarEstudiantePorId(Number(estudianteId));
  if (!estudiante || estudiante.estado !== 'activo') {
    throw new AppError('El estudiante no se encuentra activo en el padrón.', 404, 'ESTUDIANTE_NO_ENCONTRADO');
  }

  const fechaIso = fecha || obtenerFechaHoyIso();
  if (!esFechaIsoValida(fechaIso)) {
    throw new AppError('Fecha inválida (usar YYYY-MM-DD).', 400, 'FECHA_INVALIDA');
  }

  const ahora = new Date();
  const horaDefault = `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
  const horaFinal = hora || horaDefault;
  if (!esHoraValida(horaFinal)) {
    throw new AppError('Formato de hora inválido (usar HH:MM).', 400, 'HORA_INVALIDA');
  }

  let tipoFinal = tipo;
  let faltaDosPrimerosPeriodos = false;
  let mensajeRegla = 'Registro guardado correctamente.';

  if (tipo === TIPOS_ASISTENCIA.ATRASO) {
    const regla = evaluarReglaAtraso(horaFinal);
    if (!regla.cuentaComoAtraso) {
      tipoFinal = TIPOS_ASISTENCIA.PRESENTE;
      mensajeRegla = 'Ingreso dentro de la tolerancia (hasta 07:40); registrado como presente.';
    } else if (regla.faltaDosPrimerosPeriodos) {
      faltaDosPrimerosPeriodos = true;
      mensajeRegla = 'Atraso posterior a las 08:00: se registró falta a los 2 primeros períodos.';
    }
  }

  const registro = regenciaModel.insertarAsistencia({
    estudianteId: estudiante.id,
    fecha: fechaIso,
    hora: horaFinal,
    tipo: tipoFinal,
    faltaDosPrimerosPeriodos,
    observacion: sanitizarTexto(observacion, 250),
    registradoPor: usuario.id
  });

  let citacionGenerada = null;
  let atrasosDelMes = 0;

  if (tipoFinal === TIPOS_ASISTENCIA.ATRASO) {
    const mesReferencia = fechaIso.slice(0, 7);
    atrasosDelMes = regenciaModel.contarAtrasosEnMes(estudiante.id, mesReferencia);
    if (atrasosDelMes >= REGLAS_ASISTENCIA.UMBRAL_ATRASOS_CITACION) {
      const yaExiste = regenciaModel.buscarCitacionPorHito(estudiante.id, mesReferencia, atrasosDelMes);
      if (!yaExiste) {
        citacionGenerada = regenciaModel.insertarCitacion({
          estudianteId: estudiante.id,
          mesReferencia,
          motivo: `Citación automática por alcanzar ${atrasosDelMes} atrasos en ${mesReferencia} (Reglamento interno IDS).`,
          numeroAtrasos: atrasosDelMes
        });
        mensajeRegla = `Se alcanzó el ${atrasosDelMes}.° atraso del mes: se generó citación automática al apoderado.`;
      }
    }
  }

  return {
    mensaje: mensajeRegla,
    registro: {
      id: registro.id,
      estudianteId: registro.estudiante_id,
      fecha: registro.fecha,
      hora: registro.hora,
      tipo: registro.tipo,
      faltaDosPrimerosPeriodos: Boolean(registro.falta_dos_primeros_periodos),
      observacion: registro.observacion
    },
    atrasosDelMes,
    citacionGenerada
  };
}

function deshacerAsistencia({ usuario, asistenciaId }) {
  if (!esEnteroPositivo(asistenciaId)) {
    throw new AppError('Identificador de asistencia inválido.', 400, 'ID_INVALIDO');
  }
  const existente = regenciaModel.buscarAsistenciaPorId(Number(asistenciaId));
  if (!existente) {
    throw new AppError('Registro de asistencia no encontrado.', 404, 'NO_ENCONTRADO');
  }

  regenciaModel.eliminarAsistenciaPorId(existente.id);
  auditModel.registrarAuditoria({
    usuarioId: usuario.id,
    rol: usuario.rol,
    accion: 'DESHACER_ASISTENCIA',
    recurso: `asistencia:${existente.id}`,
    resultado: 'EXITOSO',
    detalle: 'Registro revertido por Regencia/Secretaría'
  });

  return { mensaje: 'Registro deshecho correctamente.' };
}

function registrarLicenciaMedica({ usuario, estudianteId, fechaInicio, fechaFin, observacion }) {
  if (!esEnteroPositivo(estudianteId)) {
    throw new AppError('Debes indicar un estudiante válido.', 400, 'ESTUDIANTE_INVALIDO');
  }
  if (!esFechaIsoValida(fechaInicio) || !esFechaIsoValida(fechaFin)) {
    throw new AppError('Indica fecha de inicio y fin válidas (YYYY-MM-DD).', 400, 'FECHAS_INVALIDAS');
  }
  if (fechaFin < fechaInicio) {
    throw new AppError('La fecha de fin no puede ser anterior a la fecha de inicio.', 400, 'RANGO_FECHAS_INVALIDO');
  }

  const obsLimpia = sanitizarTexto(observacion, 300);
  if (!obsLimpia) {
    throw new AppError('Ingresa una observación o respaldo médico.', 400, 'OBSERVACION_REQUERIDA');
  }

  const estudiante = estudianteModel.buscarEstudiantePorId(Number(estudianteId));
  if (!estudiante || estudiante.estado !== 'activo') {
    throw new AppError('Estudiante no encontrado en el padrón activo.', 404, 'ESTUDIANTE_NO_ENCONTRADO');
  }

  const licencia = regenciaModel.insertarLicenciaMedica({
    estudianteId: estudiante.id,
    fechaInicio,
    fechaFin,
    observacion: obsLimpia,
    registradoPor: usuario.id
  });

  return {
    mensaje: 'Licencia médica registrada y visible desde hoy para todos los docentes del curso.',
    licencia
  };
}

function listarLicencias({ cursoId }) {
  const cursoNum = cursoId ? Number(cursoId) : null;
  if (cursoId && !esEnteroPositivo(cursoNum)) {
    throw new AppError('cursoId inválido.', 400, 'CURSO_INVALIDO');
  }
  return { licencias: regenciaModel.listarLicenciasMedicas({ cursoId: cursoNum }) };
}

function consultarDirectorioRetiros(termino = '') {
  const busqueda = sanitizarTexto(termino, 80);
  const hoy = obtenerFechaHoyIso();
  const estudiantes = regenciaModel.buscarEstudiantesDirectorio(busqueda);

  const resultados = estudiantes.map((est) => ({
    estudianteId: est.id,
    rude: est.rude,
    nombreCompleto: `${est.nombres} ${est.apellidos}`,
    cursoId: est.curso_id,
    cursoNombre: est.curso_nombre,
    contactosEmergencia: regenciaModel.listarContactosEmergenciaDeEstudiante(est.id).map((c) => ({
      nombreCompleto: c.nombre_completo,
      ci: c.ci,
      parentesco: c.parentesco,
      esNoParental: Boolean(c.es_no_parental),
      puedeRetirar: Boolean(c.puede_retirar),
      telefono: c.telefono_emergencia
    })),
    autorizadosPermanentes: regenciaModel.listarAutorizadosRetiroDeEstudiante(est.id),
    autorizadosTemporalesHoy: regenciaModel.listarRetirosTemporalesAprobadosFecha(est.id, hoy)
  }));

  return { fechaConsulta: hoy, total: resultados.length, resultados };
}

function obtenerHistorialDisciplinario({ usuario, estudianteId }) {
  if (!esEnteroPositivo(estudianteId)) {
    throw new AppError('Identificador de estudiante inválido.', 400, 'ESTUDIANTE_INVALIDO');
  }
  const estudiante = estudianteModel.buscarEstudiantePorId(Number(estudianteId));
  if (!estudiante) {
    throw new AppError('Estudiante no encontrado.', 404, 'ESTUDIANTE_NO_ENCONTRADO');
  }

  auditModel.registrarAuditoria({
    usuarioId: usuario.id,
    rol: usuario.rol,
    accion: 'CONSULTAR_DISCIPLINA',
    recurso: `estudiante:${estudiante.id}`,
    resultado: 'EXITOSO'
  });

  return {
    estudiante: {
      id: estudiante.id,
      nombreCompleto: `${estudiante.nombres} ${estudiante.apellidos}`,
      cursoNombre: estudiante.curso_nombre
    },
    registros: regenciaModel.listarHistorialDisciplinario(estudiante.id)
  };
}

function registrarHistorialDisciplinario({ usuario, estudianteId, fecha, categoria, descripcion, medidaPedagogica }) {
  if (!esEnteroPositivo(estudianteId)) {
    throw new AppError('Identificador de estudiante inválido.', 400, 'ESTUDIANTE_INVALIDO');
  }
  const fechaIso = fecha || obtenerFechaHoyIso();
  if (!esFechaIsoValida(fechaIso)) {
    throw new AppError('Fecha inválida.', 400, 'FECHA_INVALIDA');
  }
  const catLimpia = sanitizarTexto(categoria, 100);
  const descLimpia = sanitizarTexto(descripcion, 400);
  if (!catLimpia || !descLimpia) {
    throw new AppError('Categoría y descripción son obligatorias.', 400, 'DATOS_INCOMPLETOS');
  }

  const estudiante = estudianteModel.buscarEstudiantePorId(Number(estudianteId));
  if (!estudiante) {
    throw new AppError('Estudiante no encontrado.', 404, 'ESTUDIANTE_NO_ENCONTRADO');
  }

  const registro = regenciaModel.insertarHistorialDisciplinario({
    estudianteId: estudiante.id,
    fecha: fechaIso,
    categoria: catLimpia,
    descripcion: descLimpia,
    medidaPedagogica: sanitizarTexto(medidaPedagogica, 250),
    registradoPor: usuario.id
  });

  return { mensaje: 'Registro disciplinario confidencial guardado.', registro };
}

function solicitarCambioContacto({ usuario, estudianteId, telefonoNuevo, motivo }) {
  if (!esEnteroPositivo(estudianteId)) {
    throw new AppError('Selecciona un representado válido.', 400, 'ESTUDIANTE_INVALIDO');
  }
  const vinculo = estudianteModel.obtenerVinculoApoderadoEstudiante(usuario.id, Number(estudianteId));
  if (!vinculo) {
    auditModel.registrarAuditoria({
      usuarioId: usuario.id,
      rol: usuario.rol,
      accion: 'SOLICITAR_CAMBIO_CONTACTO',
      recurso: `estudiante:${estudianteId}`,
      resultado: 'DENEGADO_IDOR',
      detalle: 'Apoderado intentó modificar teléfono de un estudiante ajeno'
    });
    throw new AppError('No puedes solicitar cambios para un estudiante que no está bajo tu tutela.', 403, 'ACCESO_IDOR_BLOQUEADO');
  }

  const telefonoLimpio = sanitizarTexto(telefonoNuevo, 20).replace(/[\s-]/g, '');
  if (!esTelefonoBolivianoValido(telefonoLimpio)) {
    throw new AppError('Ingresa un número telefónico boliviano válido (8 dígitos celular o fijo).', 400, 'TELEFONO_INVALIDO');
  }

  const solicitud = regenciaModel.insertarCambioContacto({
    apoderadoId: usuario.id,
    estudianteId: Number(estudianteId),
    telefonoAnterior: vinculo.telefono_emergencia,
    telefonoNuevo: telefonoLimpio,
    motivo: sanitizarTexto(motivo, 200)
  });

  return {
    mensaje: 'Solicitud registrada en estado "Pendiente de validación" hasta aprobación de Secretaría.',
    solicitud
  };
}

function listarCambiosContacto(usuario) {
  const filtroApoderado = usuario.rol === ROLES.APODERADO ? usuario.id : null;
  return { solicitudes: regenciaModel.listarCambiosContacto({ apoderadoId: filtroApoderado }) };
}

function validarCambioContacto({ usuario, solicitudId, estado }) {
  if (!esEnteroPositivo(solicitudId)) {
    throw new AppError('ID de solicitud inválido.', 400, 'ID_INVALIDO');
  }
  const estadosPermitidos = [ESTADOS_SOLICITUD_VALIDACION.APROBADO, ESTADOS_SOLICITUD_VALIDACION.RECHAZADO];
  if (!estadosPermitidos.includes(estado)) {
    throw new AppError('Estado inválido (usar aprobado o rechazado).', 400, 'ESTADO_INVALIDO');
  }
  const existente = regenciaModel.buscarCambioContactoPorId(Number(solicitudId));
  if (!existente) {
    throw new AppError('Solicitud de cambio de contacto no encontrada.', 404, 'NO_ENCONTRADO');
  }

  const actualizada = regenciaModel.actualizarEstadoCambioContacto({
    id: existente.id,
    estado,
    validadoPor: usuario.id
  });

  return {
    mensaje: estado === ESTADOS_SOLICITUD_VALIDACION.APROBADO
      ? 'Cambio de teléfono aprobado y actualizado en el padrón.'
      : 'Solicitud de cambio de teléfono rechazada.',
    solicitud: actualizada
  };
}

function solicitarRetiroTemporal({ usuario, estudianteId, nombreAutorizado, parentesco, ciAutorizado, telefonoAutorizado, motivo }) {
  if (!esEnteroPositivo(estudianteId)) {
    throw new AppError('Selecciona un estudiante válido.', 400, 'ESTUDIANTE_INVALIDO');
  }
  const vinculo = estudianteModel.obtenerVinculoApoderadoEstudiante(usuario.id, Number(estudianteId));
  if (!vinculo) {
    auditModel.registrarAuditoria({
      usuarioId: usuario.id,
      rol: usuario.rol,
      accion: 'SOLICITAR_RETIRO_TEMPORAL',
      recurso: `estudiante:${estudianteId}`,
      resultado: 'DENEGADO_IDOR',
      detalle: 'Apoderado intentó autorizar retiro de un estudiante no vinculado'
    });
    throw new AppError('No tienes autorización sobre este estudiante.', 403, 'ACCESO_IDOR_BLOQUEADO');
  }

  if (!vinculo.puede_retirar) {
    auditModel.registrarAuditoria({
      usuarioId: usuario.id,
      rol: usuario.rol,
      accion: 'SOLICITAR_RETIRO_TEMPORAL',
      recurso: `estudiante:${estudianteId}`,
      resultado: 'DENEGADO_PERMISO_RETIRO',
      detalle: 'Tutor con permiso solo consulta intentó emitir autorización temporal de retiro'
    });
    throw new AppError(
      'Tu perfil tiene permiso de "Solo consulta académica". Solo el tutor autorizado para retiro puede emitir permisos temporales.',
      403,
      'SIN_PERMISO_RETIRO'
    );
  }

  const nombreLimpio = sanitizarTexto(nombreAutorizado, 120);
  const parentescoLimpio = sanitizarTexto(parentesco, 60);
  const ciLimpio = sanitizarTexto(ciAutorizado, 20);
  const motivoLimpio = sanitizarTexto(motivo, 250);

  if (!nombreLimpio || !parentescoLimpio || !esCiValido(ciLimpio) || !motivoLimpio) {
    throw new AppError('Completa nombre, parentesco, carnet (CI) válido y motivo del retiro temporal.', 400, 'DATOS_RETIRO_INVALIDOS');
  }

  const fechaValida = obtenerFechaHoyIso();
  const yaExisteMismoDia = regenciaModel.buscarRetiroTemporalActivoMismoDia(
    Number(estudianteId),
    ciLimpio,
    fechaValida
  );
  if (yaExisteMismoDia) {
    throw new AppError(
      'Ya existe una autorización temporal vigente o pendiente para esa persona y estudiante en el día de hoy.',
      409,
      'RETIRO_TEMPORAL_DUPLICADO'
    );
  }

  const solicitud = regenciaModel.insertarRetiroTemporal({
    estudianteId: Number(estudianteId),
    solicitadoPor: usuario.id,
    nombreAutorizado: nombreLimpio,
    parentesco: parentescoLimpio,
    ciAutorizado: ciLimpio,
    telefonoAutorizado: sanitizarTexto(telefonoAutorizado, 20),
    fechaValida,
    motivo: motivoLimpio
  });

  return {
    mensaje: 'Autorización temporal para el día de hoy enviada a validación de Secretaría.',
    solicitud
  };
}

function listarRetirosTemporales(usuario) {
  const filtroSolicitante = usuario.rol === ROLES.APODERADO ? usuario.id : null;
  return { solicitudes: regenciaModel.listarRetirosTemporales({ solicitadoPor: filtroSolicitante }) };
}

function validarRetiroTemporal({ usuario, solicitudId, estado }) {
  if (!esEnteroPositivo(solicitudId)) {
    throw new AppError('ID de solicitud inválido.', 400, 'ID_INVALIDO');
  }
  const estadosPermitidos = [ESTADOS_SOLICITUD_VALIDACION.APROBADO, ESTADOS_SOLICITUD_VALIDACION.RECHAZADO];
  if (!estadosPermitidos.includes(estado)) {
    throw new AppError('Estado inválido (usar aprobado o rechazado).', 400, 'ESTADO_INVALIDO');
  }
  const existente = regenciaModel.buscarRetiroTemporalPorId(Number(solicitudId));
  if (!existente) {
    throw new AppError('Autorización temporal no encontrada.', 404, 'NO_ENCONTRADO');
  }

  const actualizada = regenciaModel.actualizarEstadoRetiroTemporal({
    id: existente.id,
    estado,
    validadoPor: usuario.id
  });

  return {
    mensaje: estado === ESTADOS_SOLICITUD_VALIDACION.APROBADO
      ? 'Autorización temporal aprobada y visible al instante en portería (Regencia).'
      : 'Autorización temporal rechazada.',
    solicitud: actualizada
  };
}

module.exports = {
  obtenerResumenDia,
  registrarAsistencia,
  deshacerAsistencia,
  registrarLicenciaMedica,
  listarLicencias,
  consultarDirectorioRetiros,
  obtenerHistorialDisciplinario,
  registrarHistorialDisciplinario,
  solicitarCambioContacto,
  listarCambiosContacto,
  validarCambioContacto,
  solicitarRetiroTemporal,
  listarRetirosTemporales,
  validarRetiroTemporal
};
