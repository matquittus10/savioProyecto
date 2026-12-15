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
const {
  esEnteroPositivo,
  esTrimestreValido,
  validarCalificacionPorDimensiones,
  obtenerFechaHoyIso
} = require('../utils/validadores');
const { escaparCeldaCsv } = require('../utils/sanitizador');

function calcularEtiquetaPedagogica(total, esCierreTrimestral) {
  if (!esCierreTrimestral) {
    return ETIQUETA_PARCIAL_RECUPERABLE;
  }
  return total >= NOTA_MINIMA_APROBACION ? ETIQUETA_CIERRE_APROBADO : ETIQUETA_CIERRE_RIESGO;
}

function listarCursosYAsignaciones(usuario) {
  const cursos = estudianteModel.listarCursos();
  const asignaciones =
    usuario.rol === ROLES.DOCENTE
      ? estudianteModel.listarAsignacionesPorDocente(usuario.id)
      : estudianteModel.listarTodasLasAsignaciones();

  return { cursos, asignaciones };
}

function obtenerPlanillaCurso({ usuario, cursoId, materiaId, trimestre = 1 }) {
  if (!esEnteroPositivo(cursoId) || !esEnteroPositivo(materiaId)) {
    throw new AppError('Debes indicar un curso y una materia válidos.', 400, 'PARAMETROS_INVALIDOS');
  }
  if (!esTrimestreValido(trimestre)) {
    throw new AppError('El trimestre debe ser 1, 2 o 3.', 400, 'TRIMESTRE_INVALIDO');
  }

  const curso = estudianteModel.buscarCursoPorId(Number(cursoId));
  const materia = estudianteModel.buscarMateriaPorId(Number(materiaId));
  if (!curso || !materia) {
    throw new AppError('Curso o materia no encontrados.', 404, 'NO_ENCONTRADO');
  }

  if (usuario.rol === ROLES.DOCENTE) {
    const tieneAsignacion = estudianteModel.docenteTieneAsignacion(usuario.id, curso.id, materia.id);
    if (!tieneAsignacion) {
      auditModel.registrarAuditoria({
        usuarioId: usuario.id,
        rol: usuario.rol,
        accion: 'CONSULTAR_PLANILLA',
        recurso: `curso:${curso.id}:materia:${materia.id}`,
        resultado: 'DENEGADO_IDOR',
        detalle: 'Docente intentó acceder a un curso/materia no asignado'
      });
      throw new AppError('No tienes asignada esta materia en el curso seleccionado.', 403, 'SIN_ASIGNACION');
    }
  }

  const estudiantesActivos = estudianteModel.listarEstudiantesActivosPorCurso(curso.id);
  const calificaciones = calificacionModel.listarCalificacionesCursoMateria(curso.id, materia.id, Number(trimestre));
  const hoyIso = obtenerFechaHoyIso();
  const licenciasHoy = estudianteModel.listarLicenciasVigentesEnFecha(curso.id, hoyIso);

  const mapaCalif = new Map(calificaciones.map((c) => [c.estudiante_id, c]));
  const mapaLicencias = new Map(licenciasHoy.map((l) => [l.estudiante_id, l]));

  const filas = estudiantesActivos.map((est) => {
    const cal = mapaCalif.get(est.id);
    const licencia = mapaLicencias.get(est.id);
    const total = cal ? Number(cal.total) : 0;
    const esCierre = cal ? Boolean(cal.es_cierre_trimestral) : false;

    return {
      estudianteId: est.id,
      rude: est.rude,
      nombres: est.nombres,
      apellidos: est.apellidos,
      ser: cal ? Number(cal.ser) : 0,
      saber: cal ? Number(cal.saber) : 0,
      hacer: cal ? Number(cal.hacer) : 0,
      decidir: cal ? Number(cal.decidir) : 0,
      autoevaluacion: cal ? Number(cal.autoevaluacion) : 0,
      total,
      recuperacionPedagogica: cal ? Boolean(cal.recuperacion_pedagogica) : false,
      esCierreTrimestral: esCierre,
      alertaRiesgo: Boolean(cal) && total < NOTA_MINIMA_APROBACION,
      etiquetaPedagogica: calcularEtiquetaPedagogica(total, esCierre),
      licenciaMedicaVigente: licencia
        ? {
            fechaInicio: licencia.fecha_inicio,
            fechaFin: licencia.fecha_fin,
            observacion: licencia.observacion
          }
        : null
    };
  });

  return {
    curso,
    materia,
    trimestre: Number(trimestre),
    totalEstudiantesActivos: filas.length,
    filas
  };
}

function guardarCalificacionesBatch({ usuario, cursoId, materiaId, trimestre = 1, registros }) {
  if (!esEnteroPositivo(cursoId) || !esEnteroPositivo(materiaId) || !esTrimestreValido(trimestre)) {
    throw new AppError('Curso, materia o trimestre inválido.', 400, 'PARAMETROS_INVALIDOS');
  }
  if (!Array.isArray(registros) || registros.length === 0) {
    throw new AppError('Debes enviar al menos una calificación para guardar.', 400, 'REGISTROS_VACIOS');
  }

  const tieneAsignacion = estudianteModel.docenteTieneAsignacion(usuario.id, Number(cursoId), Number(materiaId));
  if (!tieneAsignacion) {
    auditModel.registrarAuditoria({
      usuarioId: usuario.id,
      rol: usuario.rol,
      accion: 'GUARDAR_CALIFICACIONES',
      recurso: `curso:${cursoId}:materia:${materiaId}`,
      resultado: 'DENEGADO_IDOR',
      detalle: 'Docente intentó modificar notas de curso/materia no asignado'
    });
    throw new AppError('No tienes permiso para registrar calificaciones en este curso o materia.', 403, 'SIN_ASIGNACION');
  }

  const estudiantesActivos = estudianteModel.listarEstudiantesActivosPorCurso(Number(cursoId));
  const idsActivos = new Set(estudiantesActivos.map((e) => e.id));

  const errores = [];
  const validados = [];

  for (const reg of registros) {
    const estId = Number(reg.estudianteId);
    if (!idsActivos.has(estId)) {
      errores.push({
        estudianteId: reg.estudianteId,
        mensajes: ['El estudiante no pertenece a la nómina activa del curso (puede estar retirado).']
      });
      continue;
    }

    const resultado = validarCalificacionPorDimensiones(reg);
    if (!resultado.esValido) {
      errores.push({ estudianteId: estId, mensajes: resultado.errores });
      continue;
    }

    validados.push({
      estudianteId: estId,
      ...resultado.valores,
      recuperacionPedagogica: Boolean(reg.recuperacionPedagogica),
      esCierreTrimestral: Boolean(reg.esCierreTrimestral)
    });
  }

  if (errores.length > 0) {
    throw new AppError('Se detectaron puntajes fuera de rango o estudiantes no activos.', 400, 'CALIFICACION_INVALIDA', errores);
  }

  calificacionModel.guardarCalificacionesEnTransaccion(
    validados.map((item) => ({
      estudianteId: item.estudianteId,
      cursoId: Number(cursoId),
      materiaId: Number(materiaId),
      trimestre: Number(trimestre),
      ser: item.ser,
      saber: item.saber,
      hacer: item.hacer,
      decidir: item.decidir,
      autoevaluacion: item.autoevaluacion,
      total: item.total,
      recuperacionPedagogica: item.recuperacionPedagogica,
      esCierreTrimestral: item.esCierreTrimestral,
      actualizadoPor: usuario.id
    }))
  );

  auditModel.registrarAuditoria({
    usuarioId: usuario.id,
    rol: usuario.rol,
    accion: 'GUARDAR_CALIFICACIONES',
    recurso: `curso:${cursoId}:materia:${materiaId}:trimestre:${trimestre}`,
    resultado: 'EXITOSO',
    detalle: `${validados.length} registros guardados`
  });

  return {
    mensaje: 'Calificaciones guardadas correctamente en la nube.',
    guardados: validados.length,
    resultados: validados.map((v) => ({
      estudianteId: v.estudianteId,
      total: v.total,
      alertaRiesgo: v.tieneAlertaRiesgo,
      etiquetaPedagogica: calcularEtiquetaPedagogica(v.total, v.esCierreTrimestral)
    }))
  };
}

function importarCalificacionesCsv({ usuario, cursoId, materiaId, trimestre = 1, csvContenido }) {
  if (!esEnteroPositivo(cursoId) || !esEnteroPositivo(materiaId) || !esTrimestreValido(trimestre)) {
    throw new AppError('Curso, materia o trimestre inválido.', 400, 'PARAMETROS_INVALIDOS');
  }
  if (typeof csvContenido !== 'string' || csvContenido.trim().length === 0) {
    throw new AppError('El archivo CSV está vacío.', 400, 'CSV_VACIO');
  }

  const tieneAsignacion = estudianteModel.docenteTieneAsignacion(usuario.id, Number(cursoId), Number(materiaId));
  if (!tieneAsignacion) {
    throw new AppError('No tienes permiso para importar notas en este curso/materia.', 403, 'SIN_ASIGNACION');
  }

  const estudiantesActivos = estudianteModel.listarEstudiantesActivosPorCurso(Number(cursoId));
  const mapaPorRude = new Map(estudiantesActivos.map((e) => [e.rude, e]));

  const lineas = csvContenido
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lineas.length < 2) {
    throw new AppError('El CSV debe incluir encabezado y al menos una fila de datos.', 400, 'CSV_SIN_FILAS');
  }

  const delimitador = lineas[0].includes(';') ? ';' : ',';
  const encabezados = lineas[0].split(delimitador).map((h) => h.trim().toLowerCase());
  const requeridos = ['rude', 'ser', 'saber', 'hacer', 'decidir', 'autoevaluacion'];
  const faltantes = requeridos.filter((col) => !encabezados.includes(col));

  if (faltantes.length > 0) {
    throw new AppError(
      `Faltan columnas obligatorias en el CSV: ${faltantes.join(', ')}.`,
      400,
      'CSV_COLUMNAS_FALTANTES'
    );
  }

  const idx = Object.fromEntries(encabezados.map((h, i) => [h, i]));
  const filasErroneas = [];
  const registrosParaGuardar = [];

  for (let i = 1; i < lineas.length; i += 1) {
    const columnas = lineas[i].split(delimitador).map((c) => c.trim());
    const numeroFila = i + 1;
    const rude = columnas[idx.rude] || '';
    const estudiante = mapaPorRude.get(rude);

    if (!estudiante) {
      filasErroneas.push({
        fila: numeroFila,
        rude,
        motivo: 'El código RUDE no corresponde a un estudiante activo de este curso.'
      });
      continue;
    }

    const registro = {
      ser: columnas[idx.ser],
      saber: columnas[idx.saber],
      hacer: columnas[idx.hacer],
      decidir: columnas[idx.decidir],
      autoevaluacion: columnas[idx.autoevaluacion]
    };

    const validacion = validarCalificacionPorDimensiones(registro);
    if (!validacion.esValido) {
      filasErroneas.push({
        fila: numeroFila,
        rude,
        motivo: validacion.errores.join(' ')
      });
      continue;
    }

    const recRaw = idx.recuperacion !== undefined ? columnas[idx.recuperacion] : 'false';
    const esRecuperacion = recRaw === '1' || String(recRaw).toLowerCase() === 'true' || String(recRaw).toLowerCase() === 'si';

    registrosParaGuardar.push({
      estudianteId: estudiante.id,
      ...validacion.valores,
      recuperacionPedagogica: esRecuperacion,
      esCierreTrimestral: false
    });
  }

  if (filasErroneas.length > 0) {
    throw new AppError(
      'No se aplicaron cambios porque el archivo CSV contiene filas con errores. Corrige los códigos RUDE o rangos y vuelve a intentar.',
      422,
      'CSV_CON_ERRORES',
      filasErroneas
    );
  }

  return guardarCalificacionesBatch({
    usuario,
    cursoId,
    materiaId,
    trimestre,
    registros: registrosParaGuardar
  });
}

function listarRiesgoAcademico({ cursoId, trimestre = 1 }) {
  if (!esTrimestreValido(trimestre)) {
    throw new AppError('El trimestre debe ser 1, 2 o 3.', 400, 'TRIMESTRE_INVALIDO');
  }
  const cursoIdNum = cursoId ? Number(cursoId) : null;
  if (cursoId && !esEnteroPositivo(cursoIdNum)) {
    throw new AppError('cursoId inválido.', 400, 'CURSO_INVALIDO');
  }

  const estudiantes = calificacionModel.listarEstudiantesEnRiesgo({
    cursoId: cursoIdNum,
    trimestre: Number(trimestre)
  });

  return {
    trimestre: Number(trimestre),
    umbralMinimo: NOTA_MINIMA_APROBACION,
    totalEnRiesgo: estudiantes.length,
    estudiantes: estudiantes.map((e) => ({
      estudianteId: e.estudiante_id,
      rude: e.rude,
      nombreCompleto: `${e.apellidos}, ${e.nombres}`,
      cursoId: e.curso_id,
      cursoNombre: e.curso_nombre,
      materiaId: e.materia_id,
      materiaNombre: e.materia_nombre,
      total: Number(e.total),
      recuperacionPedagogica: Boolean(e.recuperacion_pedagogica),
      etiqueta: ETIQUETA_PARCIAL_RECUPERABLE
    }))
  };
}

function generarExportacionSieCsv({ usuario, cursoId, trimestre = 1 }) {
  if (!esTrimestreValido(trimestre)) {
    throw new AppError('El trimestre debe ser 1, 2 o 3.', 400, 'TRIMESTRE_INVALIDO');
  }
  const cursoIdNum = cursoId ? Number(cursoId) : null;
  if (cursoId && !esEnteroPositivo(cursoIdNum)) {
    throw new AppError('cursoId inválido.', 400, 'CURSO_INVALIDO');
  }

  const filas = calificacionModel.listarDatosExportacionSie({
    cursoId: cursoIdNum,
    trimestre: Number(trimestre)
  });

  const encabezados = [
    'RUDE',
    'Apellidos',
    'Nombres',
    'Curso',
    'CodigoMateria',
    'Materia',
    'Trimestre',
    'Ser_5',
    'Saber_45',
    'Hacer_40',
    'Decidir_5',
    'Autoevaluacion_5',
    'Total_100',
    'Recuperacion',
    'Estado_SIE'
  ];

  const lineas = [encabezados.join(',')];
  for (const f of filas) {
    const total = f.total !== null && f.total !== undefined ? Number(f.total) : '';
    const estadoSie = total === '' ? 'Sin registro' : total >= NOTA_MINIMA_APROBACION ? 'Aprobado' : 'En riesgo (<51)';
    const celdas = [
      f.rude,
      f.apellidos,
      f.nombres,
      f.curso_nombre,
      f.materia_codigo || '',
      f.materia_nombre || 'Sin calificaciones registradas',
      trimestre,
      f.ser ?? '',
      f.saber ?? '',
      f.hacer ?? '',
      f.decidir ?? '',
      f.autoevaluacion ?? '',
      total,
      f.recuperacion_pedagogica ? 'SI' : 'NO',
      estadoSie
    ];
    lineas.push(celdas.map(escaparCeldaCsv).join(','));
  }

  auditModel.registrarAuditoria({
    usuarioId: usuario.id,
    rol: usuario.rol,
    accion: 'EXPORTAR_SIE',
    recurso: `curso:${cursoIdNum || 'todos'}:trimestre:${trimestre}`,
    resultado: 'EXITOSO',
    detalle: `${filas.length} filas exportadas sin retirados`
  });

  return {
    nombreArchivo: `centralizador-sie-t${trimestre}${cursoIdNum ? `-curso-${cursoIdNum}` : ''}.csv`,
    csv: lineas.join('\n')
  };
}

module.exports = {
  listarCursosYAsignaciones,
  obtenerPlanillaCurso,
  guardarCalificacionesBatch,
  importarCalificacionesCsv,
  listarRiesgoAcademico,
  generarExportacionSieCsv
};
