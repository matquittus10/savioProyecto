'use strict';

const bcrypt = require('bcryptjs');
const { obtenerDb, inicializarBaseDeDatos } = require('./connection');
const { AUTH_CONFIG, ESTADOS_COMUNICADO, ESTADOS_TRAMITE } = require('../utils/constantes');
const { obtenerFechaHoyIso } = require('../utils/validadores');

function poblarBaseDeDatos(dbParam) {
  const db = dbParam || obtenerDb();

  const existente = db.prepare('SELECT COUNT(*) AS total FROM usuarios').get();
  if (existente.total > 0) {
    return { yaPoblada: true };
  }

  const passwordHash = bcrypt.hashSync('Savio2026!', AUTH_CONFIG.BCRYPT_SALT_ROUNDS);
  const hoy = obtenerFechaHoyIso();
  const manana = obtenerFechaHoyIso(new Date(Date.now() + 86400000));
  const enTresDias = obtenerFechaHoyIso(new Date(Date.now() + 3 * 86400000));
  const enCincoDias = obtenerFechaHoyIso(new Date(Date.now() + 5 * 86400000));

  const transaccion = db.transaction(() => {
    const insertarUsuario = db.prepare(`
      INSERT INTO usuarios (nombre_completo, usuario, correo_institucional, ci, telefono, password_hash, rol, es_asesor_curso)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const directorId = insertarUsuario.run(
      'Lic. Eduardo Salinas',
      'eduardo.salinas',
      'eduardo.salinas@ids.edu.bo',
      '3011001',
      '70100001',
      passwordHash,
      'director',
      0
    ).lastInsertRowid;

    const secretariaId = insertarUsuario.run(
      'Sra. Carmen Valdez',
      'carmen.valdez',
      'carmen.valdez@ids.edu.bo',
      '3011002',
      '70100002',
      passwordHash,
      'secretaria',
      0
    ).lastInsertRowid;

    const regenteId = insertarUsuario.run(
      'Sr. Julio César García',
      'julio.garcia',
      'julio.garcia@ids.edu.bo',
      '3011003',
      '70100003',
      passwordHash,
      'regente',
      0
    ).lastInsertRowid;

    const docenteDiegoId = insertarUsuario.run(
      'Prof. Diego Morales',
      'diego.morales',
      'diego.morales@ids.edu.bo',
      '3011004',
      '70100004',
      passwordHash,
      'docente',
      0
    ).lastInsertRowid;

    const docenteMarthaId = insertarUsuario.run(
      'Profa. Martha Gutiérrez',
      'martha.gutierrez',
      'martha.gutierrez@ids.edu.bo',
      '3011005',
      '70100005',
      passwordHash,
      'docente',
      1
    ).lastInsertRowid;

    // Apoderados (sin correo obligatorio)
    const patriciaId = insertarUsuario.run(
      'Sra. Patricia Arce',
      null,
      null,
      '4821901',
      '71520101',
      null,
      'apoderado',
      0
    ).lastInsertRowid;

    const robertoId = insertarUsuario.run(
      'Sr. Roberto Flores',
      null,
      null,
      '4821902',
      '71520102',
      null,
      'apoderado',
      0
    ).lastInsertRowid;

    const rosaMariaId = insertarUsuario.run(
      'Sra. Rosa María Villarroel',
      null,
      null,
      '2410988',
      '72033445',
      null,
      'apoderado',
      0
    ).lastInsertRowid;

    const jorgeId = insertarUsuario.run(
      'Sr. Jorge Mamani',
      null,
      null,
      '5910234',
      '73044556',
      null,
      'apoderado',
      0
    ).lastInsertRowid;

    // Solo las tres familias del selector y la docente de la prueba de recuperación.
    // Nunca reconstruir la lista a partir de identificadores de una base ya poblada.
    db.prepare(`
      INSERT INTO cuentas_demo (usuario_id, rol, ci, telefono, usuario)
      SELECT id, rol, ci, telefono, usuario FROM usuarios WHERE id IN (?, ?, ?, ?)
    `).run(patriciaId, robertoId, rosaMariaId, docenteMarthaId);

    // Usuarios de estudiantes (100% ficticios - Ley 548)
    const usrAnaId = insertarUsuario.run(
      'Ana Quispe Arce',
      'ana.quispe',
      'ana.quispe@ids.edu.bo',
      '9100001',
      null,
      passwordHash,
      'estudiante',
      0
    ).lastInsertRowid;

    const usrDiegoEstId = insertarUsuario.run(
      'Diego Flores Arce',
      'diego.flores',
      'diego.flores@ids.edu.bo',
      '9100002',
      null,
      passwordHash,
      'estudiante',
      0
    ).lastInsertRowid;

    const usrLuisId = insertarUsuario.run(
      'Luis Castro Villarroel',
      'luis.castro',
      'luis.castro@ids.edu.bo',
      '9100003',
      null,
      passwordHash,
      'estudiante',
      0
    ).lastInsertRowid;

    const usrValeriaId = insertarUsuario.run(
      'Valeria Rojas Méndez',
      'valeria.rojas',
      'valeria.rojas@ids.edu.bo',
      '9100004',
      null,
      passwordHash,
      'estudiante',
      0
    ).lastInsertRowid;

    const usrMateoId = insertarUsuario.run(
      'Mateo Vargas Lima',
      'mateo.vargas',
      'mateo.vargas@ids.edu.bo',
      '9100005',
      null,
      passwordHash,
      'estudiante',
      0
    ).lastInsertRowid;

    const usrSofiaId = insertarUsuario.run(
      'Sofía Mamani Ticona',
      'sofia.mamani',
      'sofia.mamani@ids.edu.bo',
      '9100006',
      null,
      passwordHash,
      'estudiante',
      0
    ).lastInsertRowid;

    const usrLucasId = insertarUsuario.run(
      'Lucas Paredes Soliz',
      'lucas.paredes',
      'lucas.paredes@ids.edu.bo',
      '9100007',
      null,
      passwordHash,
      'estudiante',
      0
    ).lastInsertRowid;

    // Cursos de Secundaria
    const insertarCurso = db.prepare(`
      INSERT INTO cursos (nombre, nivel, paralelo, grado, asesor_docente_id)
      VALUES (?, 'Secundaria', ?, ?, ?)
    `);
    const curso1A = insertarCurso.run('1.° de Secundaria - A', 'A', 1, null).lastInsertRowid;
    const curso2B = insertarCurso.run('2.° de Secundaria - B', 'B', 2, docenteMarthaId).lastInsertRowid;
    const curso3A = insertarCurso.run('3.° de Secundaria - A', 'A', 3, null).lastInsertRowid;
    const curso5A = insertarCurso.run('5.° de Secundaria - A', 'A', 5, docenteDiegoId).lastInsertRowid;
    const curso6A = insertarCurso.run('6.° de Secundaria - A', 'A', 6, null).lastInsertRowid;

    // Materias
    const insertarMateria = db.prepare('INSERT INTO materias (nombre, codigo) VALUES (?, ?)');
    const matMatematica = insertarMateria.run('Matemática', 'MAT').lastInsertRowid;
    const matFisica = insertarMateria.run('Física', 'FIS').lastInsertRowid;
    const matComunicacion = insertarMateria.run('Comunicación y Lenguajes', 'COM').lastInsertRowid;
    const matBiologia = insertarMateria.run('Biología', 'BIO').lastInsertRowid;

    // Asignaciones docentes
    const insertarAsignacion = db.prepare(`
      INSERT INTO asignaciones_docente (docente_id, curso_id, materia_id) VALUES (?, ?, ?)
    `);
    insertarAsignacion.run(docenteDiegoId, curso3A, matMatematica);
    insertarAsignacion.run(docenteDiegoId, curso5A, matMatematica);
    insertarAsignacion.run(docenteDiegoId, curso5A, matFisica);
    insertarAsignacion.run(docenteDiegoId, curso6A, matFisica);
    insertarAsignacion.run(docenteMarthaId, curso1A, matComunicacion);
    insertarAsignacion.run(docenteMarthaId, curso2B, matComunicacion);
    insertarAsignacion.run(docenteMarthaId, curso3A, matComunicacion);
    insertarAsignacion.run(docenteMarthaId, curso3A, matBiologia);

    // Horarios laborales protegidos de docentes
    const insertarHorario = db.prepare(`
      INSERT INTO horarios_docente (docente_id, dias_habiles, hora_inicio, hora_fin, descripcion)
      VALUES (?, ?, ?, ?, ?)
    `);
    insertarHorario.run(docenteDiegoId, '1,2,3,4,5', '08:00', '13:00', 'Lunes a viernes de 08:00 a 13:00');
    insertarHorario.run(docenteMarthaId, '1,2,3,4,5', '07:45', '12:30', 'Lunes a viernes de 07:45 a 12:30');

    // Estudiantes (incluyendo 1 estudiante retirado en 5.° A para probar exportación SIE sin desfase)
    const insertarEst = db.prepare(`
      INSERT INTO estudiantes (rude, nombres, apellidos, curso_id, usuario_id, estado, fecha_retiro)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const estAna = insertarEst.run('807300012026001', 'Ana', 'Quispe Arce', curso3A, usrAnaId, 'activo', null).lastInsertRowid;
    const estDiego = insertarEst.run('807300012026002', 'Diego', 'Flores Arce', curso1A, usrDiegoEstId, 'activo', null).lastInsertRowid;
    const estLuis = insertarEst.run('807300012026003', 'Luis', 'Castro Villarroel', curso1A, usrLuisId, 'activo', null).lastInsertRowid;
    const estValeria = insertarEst.run('807300012026004', 'Valeria', 'Rojas Méndez', curso2B, usrValeriaId, 'activo', null).lastInsertRowid;
    const estMateo = insertarEst.run('807300012026005', 'Mateo', 'Vargas Lima', curso6A, usrMateoId, 'activo', null).lastInsertRowid;
    const estSofia = insertarEst.run('807300012026006', 'Sofía', 'Mamani Ticona', curso5A, usrSofiaId, 'activo', null).lastInsertRowid;
    const estLucas = insertarEst.run('807300012026007', 'Lucas', 'Paredes Soliz', curso3A, usrLucasId, 'activo', null).lastInsertRowid;
    insertarEst.run('807300012026099', 'Carlos', 'Pérez Retirado', curso5A, null, 'retirado', '2026-09-10');

    // Vínculos familiares multihijo y multitutor
    const insertarVinculo = db.prepare(`
      INSERT INTO apoderado_estudiante (apoderado_id, estudiante_id, parentesco, es_no_parental, puede_retirar, telefono_emergencia)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    // Sra. Patricia: 2 hijos (3.° A y 1.° A), con permiso de retiro
    insertarVinculo.run(patriciaId, estAna, 'Madre', 0, 1, '71520101');
    insertarVinculo.run(patriciaId, estDiego, 'Madre', 0, 1, '71520101');
    // Sr. Roberto (padre separado): mismos 2 hijos, SOLO consulta académica
    insertarVinculo.run(robertoId, estAna, 'Padre', 0, 0, '71520102');
    insertarVinculo.run(robertoId, estDiego, 'Padre', 0, 0, '71520102');
    // Sra. Rosa María: abuela apoderada no parental de Luis
    insertarVinculo.run(rosaMariaId, estLuis, 'Abuela apoderada', 1, 1, '72033445');
    // Sr. Jorge: padre de Sofía
    insertarVinculo.run(jorgeId, estSofia, 'Padre', 0, 1, '73044556');

    // Directorio de personas autorizadas para retiro
    const insertarAutorizado = db.prepare(`
      INSERT INTO autorizados_retiro (estudiante_id, nombre_completo, parentesco, ci, telefono, respaldo_documental)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    insertarAutorizado.run(estAna, 'Sra. Patricia Arce', 'Madre', '4821901', '71520101', 'Acuerdo homologado y ficha anual');
    insertarAutorizado.run(estAna, 'Elena Arce', 'Tía materna', '4900112', '71520999', 'Carta poder firmada en Secretaría');
    insertarAutorizado.run(estDiego, 'Sra. Patricia Arce', 'Madre', '4821901', '71520101', 'Acuerdo homologado y ficha anual');
    insertarAutorizado.run(estLuis, 'Sra. Rosa María Villarroel', 'Abuela apoderada', '2410988', '72033445', 'Poder notariado de tutela');
    insertarAutorizado.run(estSofia, 'Sr. Jorge Mamani', 'Padre', '5910234', '73044556', 'Ficha anual de inscripción');
    insertarAutorizado.run(estValeria, 'Marta Méndez', 'Madre', '5122334', '71988776', 'Ficha anual de inscripción');
    insertarAutorizado.run(estMateo, 'Carlos Vargas', 'Padre', '4433221', '70611223', 'Ficha anual de inscripción');
    insertarAutorizado.run(estLucas, 'Silvia Soliz', 'Madre', '4567890', '72244331', 'Ficha anual de inscripción');

    // Calificaciones iniciales (dimensiones bolivianas 5/45/40/5/5)
    const insertarCalif = db.prepare(`
      INSERT INTO calificaciones (
        estudiante_id, curso_id, materia_id, trimestre,
        ser, saber, hacer, decidir, autoevaluacion, total,
        recuperacion_pedagogica, es_cierre_trimestral, actualizado_por
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    // Ana en 3.° A: Matemática 49 (<51, en proceso/recuperable) y Comunicación 76
    insertarCalif.run(estAna, curso3A, matMatematica, 1, 4, 20, 18, 3, 4, 49, 0, 0, docenteDiegoId);
    insertarCalif.run(estAna, curso3A, matComunicacion, 1, 5, 34, 29, 4, 4, 76, 0, 0, docenteMarthaId);
    // Lucas en 3.° A: Matemática 68
    insertarCalif.run(estLucas, curso3A, matMatematica, 1, 4, 30, 26, 4, 4, 68, 0, 0, docenteDiegoId);
    // Diego en 1.° A: Comunicación 82
    insertarCalif.run(estDiego, curso1A, matComunicacion, 1, 5, 37, 32, 4, 4, 82, 0, 0, docenteMarthaId);
    // Luis en 1.° A: Comunicación 71
    insertarCalif.run(estLuis, curso1A, matComunicacion, 1, 4, 31, 28, 4, 4, 71, 0, 0, docenteMarthaId);
    // Valeria en 2.° B: Comunicación 46 (<51)
    insertarCalif.run(estValeria, curso2B, matComunicacion, 1, 4, 18, 17, 3, 4, 46, 1, 0, docenteMarthaId);
    // Sofía en 5.° A: Matemática 84, Física 48 (<51)
    insertarCalif.run(estSofia, curso5A, matMatematica, 1, 5, 38, 33, 4, 4, 84, 0, 0, docenteDiegoId);
    insertarCalif.run(estSofia, curso5A, matFisica, 1, 4, 20, 17, 3, 4, 48, 0, 0, docenteDiegoId);
    // Mateo en 6.° A: Física 86
    insertarCalif.run(estMateo, curso6A, matFisica, 1, 5, 39, 34, 4, 4, 86, 0, 0, docenteDiegoId);

    // Asistencia inicial
    const insertarAsist = db.prepare(`
      INSERT INTO asistencia (estudiante_id, fecha, hora, tipo, falta_dos_primeros_periodos, observacion, registrado_por)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertarAsist.run(estAna, hoy, '07:47', 'atraso', 0, 'Ingreso por puerta lateral', regenteId);
    insertarAsist.run(estDiego, hoy, '07:25', 'presente', 0, null, regenteId);
    insertarAsist.run(estSofia, hoy, '07:28', 'presente', 0, null, regenteId);
    insertarAsist.run(estMateo, hoy, '07:20', 'presente', 0, null, regenteId);

    // Licencia médica vigente hoy para Ana (visible para sus docentes)
    db.prepare(`
      INSERT INTO licencias_medicas (estudiante_id, fecha_inicio, fecha_fin, observacion, registrado_por)
      VALUES (?, ?, ?, ?, ?)
    `).run(estAna, hoy, manana, 'Respaldo médico por consulta pediátrica (sin perjuicio evaluativo)', secretariaId);

    // Registro disciplinario confidencial de ejemplo
    db.prepare(`
      INSERT INTO historial_disciplinario (estudiante_id, fecha, categoria, descripcion, medida_pedagogica, registrado_por)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      estLucas,
      hoy,
      'Seguimiento preventivo',
      'Conversación orientadora por uso de celular durante clase de Matemática.',
      'Acuerdo verbal con asesoría de curso',
      regenteId
    );

    // Comunicados oficiales (1 publicado, 1 pendiente de aprobación de Dirección)
    const insertarComunicado = db.prepare(`
      INSERT INTO comunicados (
        titulo, contenido, curso_id, estado, es_urgente_preaprobado,
        copia_direccion_enviada, creado_por, revisado_por, publicado_en
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertarComunicado.run(
      'Reunión informativa de familias — 3.° de Secundaria A',
      'Estimadas familias, les invitamos a la reunión presencial el viernes a las 18:00 en el aula de 3.° A para revisar el avance del trimestre.',
      curso3A,
      ESTADOS_COMUNICADO.PUBLICADO,
      0,
      0,
      secretariaId,
      directorId,
      new Date().toISOString()
    );
    insertarComunicado.run(
      'Calendario de cierre del primer trimestre — Nivel Secundario',
      'Recordamos que las evaluaciones de recuperación pedagógica se realizarán la próxima semana en horario regular.',
      null,
      ESTADOS_COMUNICADO.PUBLICADO,
      0,
      0,
      secretariaId,
      directorId,
      new Date().toISOString()
    );
    insertarComunicado.run(
      'Salida temprana por jornada pedagógica distrital',
      'Se comunica que el próximo jueves la salida de Secundaria será a las 11:30. Favor coordinar el recojo oportuno.',
      null,
      ESTADOS_COMUNICADO.PENDIENTE_APROBACION,
      0,
      0,
      secretariaId,
      null,
      null
    );

    // Calendario académico unificado
    const insertarEvento = db.prepare(`
      INSERT INTO calendario_eventos (curso_id, materia_id, titulo, descripcion, tipo, fecha, creado_por)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertarEvento.run(curso3A, matMatematica, 'Examen de fracciones y ecuaciones', 'Temas 1 al 3 del cuaderno pedagógico.', 'examen', manana, docenteDiegoId);
    insertarEvento.run(curso3A, matComunicacion, 'Entrega de ensayo argumentativo', 'Máximo 2 páginas en formato cuaderno.', 'entrega', enTresDias, docenteMarthaId);
    insertarEvento.run(curso6A, matFisica, 'Evaluación parcial de cinemática', 'Traer calculadora científica básica.', 'examen', enTresDias, docenteDiegoId);
    insertarEvento.run(curso5A, matMatematica, 'Cierre de recuperación pedagógica', 'Revisión final previo a consolidación SIE.', 'cierre_trimestral', enCincoDias, docenteDiegoId);

    // Guías livianas (RF-09)
    const insertarGuia = db.prepare(`
      INSERT INTO guias_academicas (curso_id, materia_id, titulo, descripcion, archivo_nombre, tamano_kb, contenido_texto, creado_por)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertarGuia.run(
      curso3A,
      matMatematica,
      'Guía práctica de fracciones algebraicas',
      'Ejercicios resueltos y 10 problemas de práctica para el examen.',
      'guia-fracciones-3A.txt',
      42,
      'INSTITUTO DOMINGO SAVIO - GUÍA LIVIANA\nMateria: Matemática (3.° Secundaria A)\n1. Simplifique (x^2 - 9)/(x - 3).\n2. Resuelva 2x/5 + 3 = 7.\n3. Repase ejercicios del cuaderno pág. 14 a 18.',
      docenteDiegoId
    );
    insertarGuia.run(
      curso6A,
      matFisica,
      'Formulario y guía de cinemática MRUV',
      'Resumen liviano para preparación universitaria.',
      'guia-cinematica-6A.txt',
      38,
      'INSTITUTO DOMINGO SAVIO - GUÍA LIVIANA\nMateria: Física (6.° Secundaria A)\nEcuaciones MRUV: v = v0 + a*t; d = v0*t + 0.5*a*t^2.',
      docenteDiegoId
    );

    // Trámite escolar de ejemplo
    db.prepare(`
      INSERT INTO tramites (apoderado_id, estudiante_id, tipo, detalle, estado, comprobante_codigo)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      patriciaId,
      estAna,
      'certificado_estudios',
      'Certificado de estudios regulares para trámite de seguro familiar.',
      ESTADOS_TRAMITE.SOLICITADO,
      'TRM-2026-0001'
    );
  });

  transaccion();
  return { yaPoblada: false };
}

if (require.main === module) {
  const db = inicializarBaseDeDatos();
  const resultado = poblarBaseDeDatos(db);
  console.log(resultado.yaPoblada ? 'La base de datos ya tenía registros.' : 'Base de datos poblada con datos ficticios (Ley 548).');
}

module.exports = { poblarBaseDeDatos };
