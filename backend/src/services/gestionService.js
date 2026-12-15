'use strict';

const gestionModel = require('../models/gestionModel');
const estudianteModel = require('../models/estudianteModel');
const auditModel = require('../models/auditModel');
const { AppError } = require('../utils/errores');
const {
  ROLES,
  TIPOS_EVENTO_CALENDARIO,
  ESTADOS_MENSAJE,
  TIPOS_TRAMITE,
  ESTADOS_TRAMITE
} = require('../utils/constantes');
const {
  esEnteroPositivo,
  esFechaIsoValida,
  esHoraValida,
  evaluarVentanaLaboralDocente
} = require('../utils/validadores');
const { sanitizarTexto } = require('../utils/sanitizador');

function obtenerCursosUsuario(usuario) {
  if (usuario.rol === ROLES.APODERADO) {
    return [...new Set(estudianteModel.listarRepresentadosPorApoderado(usuario.id).map((r) => r.curso_id))];
  }
  if (usuario.rol === ROLES.ESTUDIANTE) {
    const est = estudianteModel.buscarEstudiantePorUsuarioId(usuario.id);
    return est ? [est.curso_id] : [];
  }
  return null;
}

function listarCalendario({ usuario, cursoId }) {
  const cursosPermitidos = obtenerCursosUsuario(usuario);
  if (cursoId) {
    const cursoNum = Number(cursoId);
    if (!esEnteroPositivo(cursoNum)) {
      throw new AppError('cursoId inválido.', 400, 'CURSO_INVALIDO');
    }
    if (Array.isArray(cursosPermitidos) && !cursosPermitidos.includes(cursoNum)) {
      throw new AppError('No tienes acceso al calendario de este curso.', 403, 'ACCESO_IDOR_BLOQUEADO');
    }
    return { eventos: gestionModel.listarEventosCalendario({ cursosIds: [cursoNum] }) };
  }

  return { eventos: gestionModel.listarEventosCalendario({ cursosIds: cursosPermitidos }) };
}

function crearEventoCalendario({ usuario, cursoId, materiaId, titulo, descripcion, tipo, fecha }) {
  if (!esEnteroPositivo(cursoId)) {
    throw new AppError('Selecciona un curso válido.', 400, 'CURSO_INVALIDO');
  }
  if (!TIPOS_EVENTO_CALENDARIO.includes(tipo)) {
    throw new AppError('Tipo de evento inválido (examen, entrega, acto_civico o cierre_trimestral).', 400, 'TIPO_EVENTO_INVALIDO');
  }
  if (!esFechaIsoValida(fecha)) {
    throw new AppError('Fecha inválida (usar YYYY-MM-DD).', 400, 'FECHA_INVALIDA');
  }

  const tituloLimpio = sanitizarTexto(titulo, 140);
  if (!tituloLimpio) {
    throw new AppError('El título del evento es obligatorio.', 400, 'TITULO_REQUERIDO');
  }

  const evento = gestionModel.insertarEventoCalendario({
    cursoId: Number(cursoId),
    materiaId: materiaId ? Number(materiaId) : null,
    titulo: tituloLimpio,
    descripcion: sanitizarTexto(descripcion, 400),
    tipo,
    fecha,
    creadoPor: usuario.id
  });

  return { mensaje: 'Evento agregado al calendario académico unificado.', evento };
}

function listarGuias({ usuario, cursoId }) {
  const cursosPermitidos = obtenerCursosUsuario(usuario);
  if (cursoId) {
    const cursoNum = Number(cursoId);
    if (!esEnteroPositivo(cursoNum)) {
      throw new AppError('cursoId inválido.', 400, 'CURSO_INVALIDO');
    }
    if (Array.isArray(cursosPermitidos) && !cursosPermitidos.includes(cursoNum)) {
      throw new AppError('No tienes acceso a las guías de este curso.', 403, 'ACCESO_IDOR_BLOQUEADO');
    }
    return { guias: gestionModel.listarGuias({ cursosIds: [cursoNum] }) };
  }
  return { guias: gestionModel.listarGuias({ cursosIds: cursosPermitidos }) };
}

function crearGuia({ usuario, cursoId, materiaId, titulo, descripcion, archivoNombre, contenidoTexto }) {
  if (!esEnteroPositivo(cursoId) || !esEnteroPositivo(materiaId)) {
    throw new AppError('Selecciona curso y materia válidos.', 400, 'PARAMETROS_INVALIDOS');
  }
  const tieneAsignacion = estudianteModel.docenteTieneAsignacion(usuario.id, Number(cursoId), Number(materiaId));
  if (!tieneAsignacion) {
    throw new AppError('No tienes asignada esta materia en el curso seleccionado.', 403, 'SIN_ASIGNACION');
  }

  const tituloLimpio = sanitizarTexto(titulo, 140);
  const descLimpia = sanitizarTexto(descripcion, 300);
  const contenidoLimpio = sanitizarTexto(contenidoTexto, 4000);
  if (!tituloLimpio || !descLimpia || !contenidoLimpio) {
    throw new AppError('Título, descripción y contenido de la guía son obligatorios.', 400, 'GUIA_INCOMPLETA');
  }

  const nombreArchivo = sanitizarTexto(archivoNombre || `${tituloLimpio.toLowerCase().replace(/\s+/g, '-')}.txt`, 80);
  const tamanoKb = Math.max(1, Math.ceil(Buffer.byteLength(contenidoLimpio, 'utf8') / 1024));

  const guia = gestionModel.insertarGuia({
    cursoId: Number(cursoId),
    materiaId: Number(materiaId),
    titulo: tituloLimpio,
    descripcion: descLimpia,
    archivoNombre: nombreArchivo,
    tamanoKb,
    contenidoTexto: contenidoLimpio,
    creadoPor: usuario.id
  });

  return { mensaje: 'Guía liviana publicada correctamente.', guia };
}

function listarDocentesYHorarios() {
  return { docentes: gestionModel.listarHorariosDocentes() };
}

function configurarMiHorario({ usuario, diasHabiles, horaInicio, horaFin, descripcion }) {
  if (!esHoraValida(horaInicio) || !esHoraValida(horaFin) || horaFin <= horaInicio) {
    throw new AppError('Indica una franja horaria laboral válida (hora de fin mayor a inicio).', 400, 'HORARIO_INVALIDO');
  }
  const dias = String(diasHabiles || '1,2,3,4,5')
    .split(',')
    .map((d) => d.trim())
    .filter((d) => /^[0-6]$/.test(d));
  if (dias.length === 0) {
    throw new AppError('Selecciona al menos un día hábil.', 400, 'DIAS_INVALIDOS');
  }

  const desc = sanitizarTexto(descripcion || `Atención de ${horaInicio} a ${horaFin}`, 160);
  const horario = gestionModel.guardarHorarioDocente({
    docenteId: usuario.id,
    diasHabiles: dias.join(','),
    horaInicio,
    horaFin,
    descripcion: desc
  });

  return { mensaje: 'Ventana horaria de atención actualizada.', horario };
}

function listarMensajes(usuario) {
  if (usuario.rol === ROLES.APODERADO) {
    return { mensajes: gestionModel.listarMensajesPorApoderado(usuario.id) };
  }
  if (usuario.rol === ROLES.DOCENTE) {
    const todos = gestionModel.listarMensajesPorDocente(usuario.id);
    const ahoraMs = Date.now();
    // Los mensajes encolados fuera de horario no generan alerta hasta su ventana hábil
    return {
      mensajes: todos.map((m) => ({
        ...m,
        alertaSilenciada: m.estado === ESTADOS_MENSAJE.ENCOLADO_FUERA_HORARIO && new Date(m.notificar_desde).getTime() > ahoraMs
      }))
    };
  }
  throw new AppError('Rol no autorizado para mensajería.', 403, 'ACCESO_DENEGADO');
}

function enviarMensajeOCita({
  usuario,
  docenteId,
  estudianteId,
  asunto,
  contenido,
  esSolicitudCita = false,
  fechaCitaPropuesta = null,
  fechaEnvioSimulada = null
}) {
  if (!esEnteroPositivo(docenteId) || !esEnteroPositivo(estudianteId)) {
    throw new AppError('Selecciona docente y estudiante válidos.', 400, 'PARAMETROS_INVALIDOS');
  }

  const vinculo = estudianteModel.obtenerVinculoApoderadoEstudiante(usuario.id, Number(estudianteId));
  if (!vinculo) {
    auditModel.registrarAuditoria({
      usuarioId: usuario.id,
      rol: usuario.rol,
      accion: 'ENVIAR_MENSAJE',
      recurso: `estudiante:${estudianteId}`,
      resultado: 'DENEGADO_IDOR'
    });
    throw new AppError('Solo puedes enviar consultas sobre tus representados registrados.', 403, 'ACCESO_IDOR_BLOQUEADO');
  }

  const horarioDocente = gestionModel.obtenerHorarioDocente(Number(docenteId));
  if (!horarioDocente) {
    throw new AppError('Docente no encontrado.', 404, 'DOCENTE_NO_ENCONTRADO');
  }

  const asuntoLimpio = sanitizarTexto(asunto, 140);
  const contenidoLimpio = sanitizarTexto(contenido, 1000);
  if (!asuntoLimpio || !contenidoLimpio) {
    throw new AppError('Ingresa asunto y mensaje.', 400, 'MENSAJE_INCOMPLETO');
  }

  const evaluacionHorario = evaluarVentanaLaboralDocente(fechaEnvioSimulada, horarioDocente);
  const estado = evaluacionHorario.estaEnHorario
    ? ESTADOS_MENSAJE.ENTREGADO
    : ESTADOS_MENSAJE.ENCOLADO_FUERA_HORARIO;

  const mensaje = gestionModel.insertarMensaje({
    apoderadoId: usuario.id,
    docenteId: horarioDocente.docente_id,
    estudianteId: Number(estudianteId),
    remitenteRol: ROLES.APODERADO,
    asunto: asuntoLimpio,
    contenido: contenidoLimpio,
    esSolicitudCita: Boolean(esSolicitudCita),
    fechaCitaPropuesta: fechaCitaPropuesta ? sanitizarTexto(fechaCitaPropuesta, 40) : null,
    estado,
    notificarDesde: evaluacionHorario.notificarDesde || new Date().toISOString()
  });

  return {
    mensajeConfirmacion: evaluacionHorario.estaEnHorario
      ? 'Tu consulta fue enviada al docente en su horario laboral.'
      : 'Tu consulta quedó registrada sin molestar fuera de horario laboral. Se notificará al docente al iniciar su siguiente turno hábil.',
    mensaje
  };
}

function responderMensajeDocente({ usuario, mensajeId, respuesta }) {
  if (!esEnteroPositivo(mensajeId)) {
    throw new AppError('ID de mensaje inválido.', 400, 'ID_INVALIDO');
  }
  const existente = gestionModel.buscarMensajePorId(Number(mensajeId));
  if (!existente) {
    throw new AppError('Mensaje no encontrado.', 404, 'NO_ENCONTRADO');
  }
  if (existente.docente_id !== usuario.id) {
    throw new AppError('No puedes responder mensajes dirigidos a otro docente.', 403, 'ACCESO_IDOR_BLOQUEADO');
  }
  const respLimpia = sanitizarTexto(respuesta, 1000);
  if (!respLimpia) {
    throw new AppError('Escribe una respuesta antes de enviar.', 400, 'RESPUESTA_VACIA');
  }

  const actualizado = gestionModel.responderMensaje({ id: existente.id, respuesta: respLimpia });
  return { mensajeConfirmacion: 'Respuesta enviada a la familia.', mensaje: actualizado };
}

function listarTramites(usuario) {
  const filtroApoderado = usuario.rol === ROLES.APODERADO ? usuario.id : null;
  return { tramites: gestionModel.listarTramites({ apoderadoId: filtroApoderado }) };
}

function crearTramite({ usuario, estudianteId, tipo, detalle }) {
  if (!esEnteroPositivo(estudianteId)) {
    throw new AppError('Selecciona un estudiante válido.', 400, 'ESTUDIANTE_INVALIDO');
  }
  if (!TIPOS_TRAMITE.includes(tipo)) {
    throw new AppError('Tipo de trámite no reconocido.', 400, 'TIPO_TRAMITE_INVALIDO');
  }

  const vinculo = estudianteModel.obtenerVinculoApoderadoEstudiante(usuario.id, Number(estudianteId));
  if (!vinculo) {
    auditModel.registrarAuditoria({
      usuarioId: usuario.id,
      rol: usuario.rol,
      accion: 'CREAR_TRAMITE',
      recurso: `estudiante:${estudianteId}`,
      resultado: 'DENEGADO_IDOR'
    });
    throw new AppError('Solo puedes solicitar trámites para tus representados.', 403, 'ACCESO_IDOR_BLOQUEADO');
  }

  const codigo = `TRM-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
  const tramite = gestionModel.insertarTramite({
    apoderadoId: usuario.id,
    estudianteId: Number(estudianteId),
    tipo,
    detalle: sanitizarTexto(detalle, 300),
    comprobanteCodigo: codigo
  });

  return {
    mensaje: 'Solicitud de trámite registrada. Te avisaremos en la plataforma cuando esté lista para retiro o descarga.',
    tramite
  };
}

function actualizarEstadoTramite({ usuario, tramiteId, estado, observacionSecretaria }) {
  if (!esEnteroPositivo(tramiteId)) {
    throw new AppError('ID de trámite inválido.', 400, 'ID_INVALIDO');
  }
  if (!Object.values(ESTADOS_TRAMITE).includes(estado)) {
    throw new AppError('Estado de trámite inválido.', 400, 'ESTADO_TRAMITE_INVALIDO');
  }
  const existente = gestionModel.buscarTramitePorId(Number(tramiteId));
  if (!existente) {
    throw new AppError('Trámite no encontrado.', 404, 'NO_ENCONTRADO');
  }

  const actualizado = gestionModel.actualizarTramite({
    id: existente.id,
    estado,
    observacionSecretaria: sanitizarTexto(observacionSecretaria, 300),
    actualizadoPor: usuario.id
  });

  return {
    mensaje: `Estado del trámite actualizado a "${estado}".`,
    tramite: actualizado
  };
}

module.exports = {
  listarCalendario,
  crearEventoCalendario,
  listarGuias,
  crearGuia,
  listarDocentesYHorarios,
  configurarMiHorario,
  listarMensajes,
  enviarMensajeOCita,
  responderMensajeDocente,
  listarTramites,
  crearTramite,
  actualizarEstadoTramite
};
