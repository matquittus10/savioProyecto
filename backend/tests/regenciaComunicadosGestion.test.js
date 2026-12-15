'use strict';

const request = require('supertest');
const { inicializarBaseDeDatos, cerrarDb } = require('../src/db/connection');
const { poblarBaseDeDatos } = require('../src/db/seed');
const { crearApp } = require('../src/app');
const { obtenerFechaHoyIso } = require('../src/utils/validadores');

async function loginInstitucional(app, usuario) {
  const res = await request(app).post('/api/auth/login').send({ usuario, password: 'Savio2026!' });
  return res.headers['set-cookie'];
}

async function loginApoderado(app, celular) {
  const sol = await request(app).post('/api/auth/codigo/solicitar').send({ identificador: celular });
  const ver = await request(app).post('/api/auth/codigo/verificar').send({ identificador: celular, codigo: sol.body.codigoDemo });
  return ver.headers['set-cookie'];
}

describe('Módulos M4, M5 y M6 — Regencia, Comunicados, Calendario, Mensajería y Trámites', () => {
  let app;

  beforeEach(() => {
    process.env.DISABLE_RATE_LIMIT = 'true';
    process.env.DEMO_MOSTRAR_CODIGO = 'true';
    inicializarBaseDeDatos(':memory:');
    poblarBaseDeDatos();
    app = crearApp();
  });

  afterEach(() => {
    cerrarDb();
  });

  it('M4: aplica tolerancia 07:40, falta > 08:00 y genera citación automática al 3.° atraso mensual + deshacer (RF-04, CP-04, IT-03)', async () => {
    const cookieReg = await loginInstitucional(app, 'julio.garcia');
    const dir = await request(app).get('/api/regencia/directorio?q=Diego').set('Cookie', cookieReg);
    const estId = dir.body.resultados[0].estudianteId;
    const hoy = obtenerFechaHoyIso();

    // 07:38 dentro de tolerancia -> presente
    const r0 = await request(app)
      .post('/api/regencia/asistencia')
      .set('Cookie', cookieReg)
      .send({ estudianteId: estId, tipo: 'atraso', fecha: hoy, hora: '07:38' });
    expect(r0.status).toBe(201);
    expect(r0.body.registro.tipo).toBe('presente');

    // Deshacer registro accidental
    const undo = await request(app).delete(`/api/regencia/asistencia/${r0.body.registro.id}`).set('Cookie', cookieReg);
    expect(undo.status).toBe(200);

    // 1.° atraso (07:46)
    const r1 = await request(app)
      .post('/api/regencia/asistencia')
      .set('Cookie', cookieReg)
      .send({ estudianteId: estId, tipo: 'atraso', fecha: hoy, hora: '07:46' });
    expect(r1.body.atrasosDelMes).toBe(1);
    expect(r1.body.citacionGenerada).toBeNull();

    // 2.° atraso > 08:00 -> falta 2 primeros periodos
    const r2 = await request(app)
      .post('/api/regencia/asistencia')
      .set('Cookie', cookieReg)
      .send({ estudianteId: estId, tipo: 'atraso', fecha: hoy, hora: '08:12' });
    expect(r2.body.registro.faltaDosPrimerosPeriodos).toBe(true);
    expect(r2.body.atrasosDelMes).toBe(2);

    // 3.° atraso -> citación automática
    const r3 = await request(app)
      .post('/api/regencia/asistencia')
      .set('Cookie', cookieReg)
      .send({ estudianteId: estId, tipo: 'atraso', fecha: hoy, hora: '07:50' });
    expect(r3.body.atrasosDelMes).toBe(3);
    expect(r3.body.citacionGenerada).not.toBeNull();
  });

  it('M4: difusión inmediata de licencia médica a docentes y validación de cambio telefónico por Secretaría (RF-04, RF-08)', async () => {
    const cookieSec = await loginInstitucional(app, 'carmen.valdez');
    const cookieMadre = await loginApoderado(app, '71520101');
    const cookieDoc = await loginInstitucional(app, 'martha.gutierrez');

    const rep = await request(app).get('/api/portal/representados').set('Cookie', cookieMadre);
    const diego = rep.body.representados.find((r) => r.nombres === 'Diego');
    const hoy = obtenerFechaHoyIso();

    const lic = await request(app)
      .post('/api/regencia/licencias')
      .set('Cookie', cookieSec)
      .send({
        estudianteId: diego.estudianteId,
        fechaInicio: hoy,
        fechaFin: hoy,
        observacion: 'Baja médica odontológica'
      });
    expect(lic.status).toBe(201);

    // Profa. Martha ve la licencia en la planilla de 1.° A ese mismo día
    const cursos = await request(app).get('/api/academico/cursos').set('Cookie', cookieDoc);
    const asig1A = cursos.body.asignaciones.find((a) => a.curso_id === diego.cursoId);
    const planilla = await request(app)
      .get(`/api/academico/cursos/${asig1A.curso_id}/planilla?materiaId=${asig1A.materia_id}&trimestre=1`)
      .set('Cookie', cookieDoc);
    const filaDiego = planilla.body.filas.find((f) => f.estudianteId === diego.estudianteId);
    expect(filaDiego.licenciaMedicaVigente).not.toBeNull();

    // Madre propone cambio telefónico -> queda pendiente hasta aprobación de Secretaría
    const solTel = await request(app)
      .post('/api/regencia/cambios-contacto')
      .set('Cookie', cookieMadre)
      .send({ estudianteId: diego.estudianteId, telefonoNuevo: '71529999', motivo: 'Cambio de línea' });
    expect(solTel.status).toBe(201);
    expect(solTel.body.solicitud.estado).toBe('pendiente_validacion');

    const aprobTel = await request(app)
      .patch(`/api/regencia/cambios-contacto/${solTel.body.solicitud.id}`)
      .set('Cookie', cookieSec)
      .send({ estado: 'aprobado' });
    expect(aprobTel.status).toBe(200);
    expect(aprobTel.body.solicitud.estado).toBe('aprobado');
  });

  it('M5: flujo de aprobación por Dirección, aviso urgente preaprobado y constancia exacta de lectura (RF-03, CP-03)', async () => {
    const cookieSec = await loginInstitucional(app, 'carmen.valdez');
    const cookieDir = await loginInstitucional(app, 'eduardo.salinas');
    const cookieMadre = await loginApoderado(app, '71520101');

    const creado = await request(app)
      .post('/api/comunicados')
      .set('Cookie', cookieSec)
      .send({
        titulo: 'Feria científica de Secundaria',
        contenido: 'Se invita a todas las familias el sábado a las 09:00.',
        enviarAAprobacion: true
      });
    expect(creado.status).toBe(201);
    expect(creado.body.comunicado.estado).toBe('pendiente_aprobacion');

    const aprobado = await request(app)
      .patch(`/api/comunicados/${creado.body.comunicado.id}/revision`)
      .set('Cookie', cookieDir)
      .send({ accion: 'aprobar' });
    expect(aprobado.status).toBe(200);
    expect(aprobado.body.comunicado.estado).toBe('publicado');

    const listaMadre = await request(app).get('/api/comunicados').set('Cookie', cookieMadre);
    const encontrado = listaMadre.body.comunicados.find((c) => c.id === creado.body.comunicado.id);
    expect(encontrado.leido).toBe(false);

    const leer = await request(app)
      .post(`/api/comunicados/${creado.body.comunicado.id}/leer`)
      .set('Cookie', cookieMadre);
    expect(leer.status).toBe(200);
    expect(leer.body.leidoEn).toBeTruthy();

    const reporte = await request(app)
      .get(`/api/comunicados/${creado.body.comunicado.id}/reporte-lectura`)
      .set('Cookie', cookieDir);
    expect(reporte.status).toBe(200);
    expect(reporte.body.totalLeidos).toBe(1);
    expect(reporte.body.porcentajeLectura).toBeGreaterThan(0);
  });

  it('M6: calendario, mensajería encolada fuera de horario sin exponer teléfono y flujo de trámites (RF-05, RF-06, RF-07)', async () => {
    const cookieDoc = await loginInstitucional(app, 'diego.morales');
    const cookieSec = await loginInstitucional(app, 'carmen.valdez');
    const cookieMadre = await loginApoderado(app, '71520101');

    // Verificar que horarios docentes nunca exponen teléfono personal
    const horarios = await request(app).get('/api/gestion/docentes-horarios').set('Cookie', cookieMadre);
    expect(horarios.status).toBe(200);
    expect(horarios.body.docentes[0].telefono).toBeUndefined();

    const docDiego = horarios.body.docentes.find((d) => d.docente_nombre.includes('Diego'));
    const rep = await request(app).get('/api/portal/representados').set('Cookie', cookieMadre);
    const ana = rep.body.representados.find((r) => r.nombres === 'Ana');

    // Enviar mensaje domingo 21:00 -> queda encolado fuera de horario (CP-07)
    const msgDom = await request(app)
      .post('/api/gestion/mensajes')
      .set('Cookie', cookieMadre)
      .send({
        docenteId: docDiego.docente_id,
        estudianteId: ana.estudianteId,
        asunto: 'Consulta de práctica',
        contenido: 'Buenas noches profesor, consulta sobre el práctico.',
        fechaEnvioSimulada: '2026-12-13T21:00:00'
      });
    expect(msgDom.status).toBe(201);
    expect(msgDom.body.mensaje.estado).toBe('encolado_fuera_horario');

    // Docente responde mensaje
    const respDoc = await request(app)
      .patch(`/api/gestion/mensajes/${msgDom.body.mensaje.id}/responder`)
      .set('Cookie', cookieDoc)
      .send({ respuesta: 'Con gusto, revisamos el ejercicio el lunes en clase.' });
    expect(respDoc.status).toBe(200);
    expect(respDoc.body.mensaje.estado).toBe('respondido');

    // Solicitud de trámite y avance de estado por Secretaría (CP-05)
    const trm = await request(app)
      .post('/api/gestion/tramites')
      .set('Cookie', cookieMadre)
      .send({ estudianteId: ana.estudianteId, tipo: 'reposicion_boleta', detalle: 'Segundo trimestre' });
    expect(trm.status).toBe(201);
    expect(trm.body.tramite.estado).toBe('solicitado');

    const trmListo = await request(app)
      .patch(`/api/gestion/tramites/${trm.body.tramite.id}`)
      .set('Cookie', cookieSec)
      .send({ estado: 'listo_retiro', observacionSecretaria: 'Disponible en ventanilla desde las 08:30' });
    expect(trmListo.status).toBe(200);
    expect(trmListo.body.tramite.estado).toBe('listo_retiro');
  });
});
