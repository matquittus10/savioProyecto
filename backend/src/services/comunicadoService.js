'use strict';

const comunicadoModel = require('../models/comunicadoModel');
const estudianteModel = require('../models/estudianteModel');
const auditModel = require('../models/auditModel');
const { AppError } = require('../utils/errores');
const { ROLES, ESTADOS_COMUNICADO } = require('../utils/constantes');
const { esEnteroPositivo } = require('../utils/validadores');
const { sanitizarTexto } = require('../utils/sanitizador');

function obtenerCursosPermitidosParaUsuario(usuario) {
  if (usuario.rol === ROLES.APODERADO) {
    const representados = estudianteModel.listarRepresentadosPorApoderado(usuario.id);
    return [...new Set(representados.map((r) => r.curso_id))];
  }
  if (usuario.rol === ROLES.ESTUDIANTE) {
    const est = estudianteModel.buscarEstudiantePorUsuarioId(usuario.id);
    return est ? [est.curso_id] : [];
  }
  return null;
}

function listarComunicados(usuario) {
  const esPersonalGestion = [ROLES.DIRECTOR, ROLES.SECRETARIA, ROLES.REGENTE, ROLES.DOCENTE].includes(usuario.rol);
  if (esPersonalGestion) {
    const lista = comunicadoModel.listarComunicadosTodos();
    return {
      comunicados: lista.map((c) => ({
        id: c.id,
        titulo: c.titulo,
        contenido: c.contenido,
        cursoId: c.curso_id,
        cursoNombre: c.curso_nombre || 'Todo Nivel Secundario',
        estado: c.estado,
        esUrgentePreaprobado: Boolean(c.es_urgente_preaprobado),
        copiaDireccionEnviada: Boolean(c.copia_direccion_enviada),
        creadorNombre: c.creador_nombre,
        revisorNombre: c.revisor_nombre,
        comentarioRevision: c.comentario_revision,
        publicadoEn: c.publicado_en,
        creadoEn: c.creado_en
      }))
    };
  }

  const cursosIds = obtenerCursosPermitidosParaUsuario(usuario);
  const lista = comunicadoModel.listarComunicadosPublicadosParaCursos(cursosIds, usuario.id);
  return {
    comunicados: lista.map((c) => ({
      id: c.id,
      titulo: c.titulo,
      contenido: c.contenido,
      cursoId: c.curso_id,
      cursoNombre: c.curso_nombre || 'Todo Nivel Secundario',
      estado: c.estado,
      esUrgentePreaprobado: Boolean(c.es_urgente_preaprobado),
      publicadoEn: c.publicado_en,
      leido: Boolean(c.leido_en),
      leidoEn: c.leido_en || null
    }))
  };
}

function crearComunicado({ usuario, titulo, contenido, cursoId, esUrgentePreaprobado = false, enviarAAprobacion = true }) {
  const tituloLimpio = sanitizarTexto(titulo, 150);
  const contenidoLimpio = sanitizarTexto(contenido, 2000);
  if (!tituloLimpio || !contenidoLimpio) {
    throw new AppError('El título y el contenido del comunicado son obligatorios.', 400, 'COMUNICADO_INCOMPLETO');
  }

  const cursoNum = cursoId ? Number(cursoId) : null;
  if (cursoId && !esEnteroPositivo(cursoNum)) {
    throw new AppError('Curso seleccionado inválido.', 400, 'CURSO_INVALIDO');
  }

  let estado = enviarAAprobacion ? ESTADOS_COMUNICADO.PENDIENTE_APROBACION : ESTADOS_COMUNICADO.BORRADOR;
  let publicadoEn = null;
  let copiaDireccionEnviada = false;

  if (esUrgentePreaprobado || usuario.rol === ROLES.DIRECTOR) {
    estado = ESTADOS_COMUNICADO.PUBLICADO;
    publicadoEn = new Date().toISOString();
    copiaDireccionEnviada = Boolean(esUrgentePreaprobado);
  }

  const comunicado = comunicadoModel.insertarComunicado({
    titulo: tituloLimpio,
    contenido: contenidoLimpio,
    cursoId: cursoNum,
    estado,
    esUrgentePreaprobado: Boolean(esUrgentePreaprobado),
    copiaDireccionEnviada,
    creadoPor: usuario.id,
    publicadoEn
  });

  auditModel.registrarAuditoria({
    usuarioId: usuario.id,
    rol: usuario.rol,
    accion: esUrgentePreaprobado ? 'PUBLICAR_URGENTE_PREAPROBADO' : 'CREAR_COMUNICADO',
    recurso: `comunicado:${comunicado.id}`,
    resultado: 'EXITOSO',
    detalle: `Estado inicial: ${estado}`
  });

  return {
    mensaje:
      estado === ESTADOS_COMUNICADO.PUBLICADO
        ? esUrgentePreaprobado
          ? 'Aviso urgente preaprobado publicado con copia inmediata a Dirección.'
          : 'Comunicado publicado oficialmente.'
        : 'Comunicado enviado a bandeja de aprobación de Dirección General.',
    comunicado
  };
}

function revisarComunicado({ usuario, comunicadoId, accion, comentario }) {
  if (!esEnteroPositivo(comunicadoId)) {
    throw new AppError('ID de comunicado inválido.', 400, 'ID_INVALIDO');
  }
  const existente = comunicadoModel.buscarComunicadoPorId(Number(comunicadoId));
  if (!existente) {
    throw new AppError('Comunicado no encontrado.', 404, 'NO_ENCONTRADO');
  }

  if (accion !== 'aprobar' && accion !== 'devolver') {
    throw new AppError('La acción de revisión debe ser "aprobar" o "devolver".', 400, 'ACCION_INVALIDA');
  }

  const comentarioLimpio = sanitizarTexto(comentario, 400);
  if (accion === 'devolver' && !comentarioLimpio) {
    throw new AppError('Indica un comentario orientador al devolver el comunicado.', 400, 'COMENTARIO_REQUERIDO');
  }

  const nuevoEstado = accion === 'aprobar' ? ESTADOS_COMUNICADO.PUBLICADO : ESTADOS_COMUNICADO.DEVUELTO;
  const publicadoEn = accion === 'aprobar' ? new Date().toISOString() : null;

  const actualizado = comunicadoModel.actualizarRevisionComunicado({
    id: existente.id,
    estado: nuevoEstado,
    revisadoPor: usuario.id,
    comentarioRevision: comentarioLimpio,
    publicadoEn
  });

  return {
    mensaje:
      accion === 'aprobar'
        ? 'Comunicado aprobado y publicado en el tablero oficial.'
        : 'Comunicado devuelto a Secretaría con observaciones.',
    comunicado: actualizado
  };
}

function marcarComunicadoLeido({ usuario, comunicadoId }) {
  if (!esEnteroPositivo(comunicadoId)) {
    throw new AppError('ID de comunicado inválido.', 400, 'ID_INVALIDO');
  }

  const comunicado = comunicadoModel.buscarComunicadoPorId(Number(comunicadoId));
  if (!comunicado || comunicado.estado !== ESTADOS_COMUNICADO.PUBLICADO) {
    throw new AppError('Comunicado no disponible.', 404, 'NO_ENCONTRADO');
  }

  const cursosPermitidos = obtenerCursosPermitidosParaUsuario(usuario);
  const puedeAcceder = comunicado.curso_id === null || cursosPermitidos.includes(comunicado.curso_id);
  if (!puedeAcceder) {
    auditModel.registrarAuditoria({
      usuarioId: usuario.id,
      rol: usuario.rol,
      accion: 'LEER_COMUNICADO',
      recurso: `comunicado:${comunicado.id}`,
      resultado: 'DENEGADO_IDOR',
      detalle: 'Usuario intentó acceder a un comunicado de otro curso'
    });
    throw new AppError('Este comunicado no corresponde a tus cursos asignados.', 403, 'ACCESO_IDOR_BLOQUEADO');
  }

  const lectura = comunicadoModel.registrarLecturaComunicado(comunicado.id, usuario.id);
  return {
    mensaje: 'Constancia de lectura registrada.',
    comunicadoId: comunicado.id,
    leidoEn: lectura.leido_en
  };
}

function obtenerReporteLectura(comunicadoId) {
  if (!esEnteroPositivo(comunicadoId)) {
    throw new AppError('ID de comunicado inválido.', 400, 'ID_INVALIDO');
  }
  const comunicado = comunicadoModel.buscarComunicadoPorId(Number(comunicadoId));
  if (!comunicado) {
    throw new AppError('Comunicado no encontrado.', 404, 'NO_ENCONTRADO');
  }

  const objetivo = comunicadoModel.listarApoderadosObjetivoComunicado(comunicado.curso_id);
  const lecturas = comunicadoModel.listarLecturasDeComunicado(comunicado.id);
  const mapaLecturas = new Map(lecturas.map((l) => [l.usuario_id, l.leido_en]));

  const detalleFamilias = objetivo.map((fam) => ({
    apoderadoId: fam.id,
    nombreCompleto: fam.nombre_completo,
    leido: mapaLecturas.has(fam.id),
    leidoEn: mapaLecturas.get(fam.id) || null
  }));

  const totalObjetivo = detalleFamilias.length;
  const totalLeidos = detalleFamilias.filter((d) => d.leido).length;
  const porcentajeLectura = totalObjetivo > 0 ? Math.round((totalLeidos / totalObjetivo) * 100) : 0;

  return {
    comunicado: {
      id: comunicado.id,
      titulo: comunicado.titulo,
      cursoNombre: comunicado.curso_nombre || 'Todo Nivel Secundario',
      publicadoEn: comunicado.publicado_en
    },
    totalObjetivo,
    totalLeidos,
    porcentajeLectura,
    detalleFamilias
  };
}

module.exports = {
  listarComunicados,
  crearComunicado,
  revisarComunicado,
  marcarComunicadoLeido,
  obtenerReporteLectura
};
