'use strict';

const estudianteModel = require('../models/estudianteModel');
const calificacionModel = require('../models/calificacionModel');
const auditModel = require('../models/auditModel');
const { AppError } = require('../utils/errores');
const {
  ROLES,
  NOTA_MINIMA_APROBACION,
  ETIQUETA_PARCIAL_RECUPERABLE,
  ETIQUETA_CIERRE_APROBADO,
  ETIQUETA_CIERRE_RIESGO
} = require('../utils/constantes');
const { esEnteroPositivo } = require('../utils/validadores');

function listarRepresentados(apoderadoId) {
  const lista = estudianteModel.listarRepresentadosPorApoderado(apoderadoId);
  return lista.map((item) => ({
    estudianteId: item.id,
    rude: item.rude,
    nombres: item.nombres,
    apellidos: item.apellidos,
    nombreCompleto: `${item.nombres} ${item.apellidos}`,
    cursoId: item.curso_id,
    cursoNombre: item.curso_nombre,
    parentesco: item.parentesco,
    esApoderadoNoParental: Boolean(item.es_no_parental),
    puedeRetirar: Boolean(item.puede_retirar),
    etiquetaPermiso: item.puede_retirar ? 'Autorizado para retiro escolar' : 'Solo consulta académica',
    telefonoEmergencia: item.telefono_emergencia
  }));
}

function obtenerResumenAsistenciaEstudiante(estudianteId) {
  const registros = estudianteModel.listarAsistenciaRecienteEstudiante(estudianteId, 15);
  const mesActual = new Date().toISOString().slice(0, 7);
  const conteoAtrasosMes = estudianteModel.contarAtrasosMesEstudiante(estudianteId, mesActual);
  const licencias = estudianteModel.listarLicenciasDeEstudiante(estudianteId, 10);
  const citaciones = estudianteModel.listarCitacionesDeEstudiante(estudianteId, 5);

  return {
    atrasosMesActual: conteoAtrasosMes,
    registrosRecientes: registros.map((r) => ({
      id: r.id,
      fecha: r.fecha,
      hora: r.hora,
      tipo: r.tipo,
      faltaDosPrimerosPeriodos: Boolean(r.falta_dos_primeros_periodos),
      observacion: r.observacion
    })),
    licenciasMedicas: licencias.map((l) => ({
      id: l.id,
      fechaInicio: l.fecha_inicio,
      fechaFin: l.fecha_fin,
      observacion: l.observacion
    })),
    citaciones: citaciones.map((c) => ({
      id: c.id,
      mesReferencia: c.mes_referencia,
      motivo: c.motivo,
      numeroAtrasos: c.numero_atrasos,
      leidoPorApoderado: Boolean(c.leido_por_apoderado),
      creadoEn: c.creado_en
    }))
  };
}

function verificarAccesoEstudiante(usuario, estudianteId) {
  if (usuario.rol === ROLES.APODERADO) {
    const vinculo = estudianteModel.obtenerVinculoApoderadoEstudiante(usuario.id, estudianteId);
    if (!vinculo) {
      auditModel.registrarAuditoria({
        usuarioId: usuario.id,
        rol: usuario.rol,
        accion: 'CONSULTA_ESTUDIANTE',
        recurso: `estudiante:${estudianteId}`,
        resultado: 'DENEGADO_IDOR',
        detalle: 'Apoderado intentó consultar un estudiante no vinculado a su familia'
      });
      throw new AppError('No tienes autorización para consultar información de este estudiante.', 403, 'ACCESO_IDOR_BLOQUEADO');
    }
    return {
      parentesco: vinculo.parentesco,
      esApoderadoNoParental: Boolean(vinculo.es_no_parental),
      puedeRetirar: Boolean(vinculo.puede_retirar),
      etiquetaPermiso: vinculo.puede_retirar ? 'Autorizado para retiro escolar' : 'Solo consulta académica',
      telefonoEmergencia: vinculo.telefono_emergencia
    };
  }

  if (usuario.rol === ROLES.ESTUDIANTE) {
    const propio = estudianteModel.buscarEstudiantePorUsuarioId(usuario.id);
    if (!propio || propio.id !== estudianteId) {
      auditModel.registrarAuditoria({
        usuarioId: usuario.id,
        rol: usuario.rol,
        accion: 'CONSULTA_ESTUDIANTE',
        recurso: `estudiante:${estudianteId}`,
        resultado: 'DENEGADO_IDOR',
        detalle: 'Estudiante intentó consultar las calificaciones de otro compañero'
      });
      throw new AppError('Solo puedes consultar tu propia información académica.', 403, 'ACCESO_IDOR_BLOQUEADO');
    }
    return null;
  }

  throw new AppError('Rol no permitido para esta consulta.', 403, 'ACCESO_DENEGADO');
}

function obtenerResumenEstudiante({ usuario, estudianteId }) {
  if (!esEnteroPositivo(estudianteId)) {
    throw new AppError('Identificador de estudiante inválido.', 400, 'ESTUDIANTE_INVALIDO');
  }

  const idNum = Number(estudianteId);
  const permisosVinculo = verificarAccesoEstudiante(usuario, idNum);
  const estudiante = estudianteModel.buscarEstudiantePorId(idNum);
  if (!estudiante) {
    throw new AppError('Estudiante no encontrado.', 404, 'ESTUDIANTE_NO_ENCONTRADO');
  }

  const calificacionesRaw = calificacionModel.listarCalificacionesDeEstudiante(idNum);
  const calificaciones = calificacionesRaw.map((c) => {
    const total = Number(c.total);
    const esCierre = Boolean(c.es_cierre_trimestral);
    return {
      materiaId: c.materia_id,
      materiaNombre: c.materia_nombre,
      trimestre: c.trimestre,
      ser: Number(c.ser),
      saber: Number(c.saber),
      hacer: Number(c.hacer),
      decidir: Number(c.decidir),
      autoevaluacion: Number(c.autoevaluacion),
      total,
      recuperacionPedagogica: Boolean(c.recuperacion_pedagogica),
      esCierreTrimestral: esCierre,
      requiereApoyo: total < NOTA_MINIMA_APROBACION,
      estadoPedagogico: !esCierre
        ? ETIQUETA_PARCIAL_RECUPERABLE
        : total >= NOTA_MINIMA_APROBACION
          ? ETIQUETA_CIERRE_APROBADO
          : ETIQUETA_CIERRE_RIESGO,
      actualizadoEn: c.actualizado_en
    };
  });

  const asistencia = obtenerResumenAsistenciaEstudiante(idNum);

  // Nota Ley 548: Nunca incluir promedios de curso, rankings ni comparativas entre estudiantes.
  return {
    estudiante: {
      id: estudiante.id,
      rude: estudiante.rude,
      nombres: estudiante.nombres,
      apellidos: estudiante.apellidos,
      nombreCompleto: `${estudiante.nombres} ${estudiante.apellidos}`,
      cursoId: estudiante.curso_id,
      cursoNombre: estudiante.curso_nombre
    },
    permisosVinculo,
    resumenSemanal: {
      materiasConSeguimiento: calificaciones.length,
      materiasEnProcesoRecuperable: calificaciones.filter((c) => c.requiereApoyo).length,
      atrasosMesActual: asistencia.atrasosMesActual
    },
    calificaciones,
    asistencia
  };
}

function obtenerMiResumenEstudiante(usuario) {
  const estudiante = estudianteModel.buscarEstudiantePorUsuarioId(usuario.id);
  if (!estudiante) {
    throw new AppError('No encontramos un registro estudiantil activo para esta cuenta.', 404, 'ESTUDIANTE_NO_ENCONTRADO');
  }
  return obtenerResumenEstudiante({ usuario, estudianteId: estudiante.id });
}

module.exports = {
  listarRepresentados,
  obtenerResumenEstudiante,
  obtenerMiResumenEstudiante
};
