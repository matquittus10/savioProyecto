'use strict';

const request = require('supertest');
const { inicializarBaseDeDatos, cerrarDb } = require('../src/db/connection');
const { poblarBaseDeDatos } = require('../src/db/seed');
const { crearApp } = require('../src/app');

async function autenticarInstitucional(app, usuario) {
  const res = await request(app).post('/api/auth/login').send({ usuario, password: 'Savio2026!' });
  return res.headers['set-cookie'];
}

describe('Módulo M2 — Calificaciones por Dimensiones Bolivianas y Exportación SIE', () => {
  let app;

  beforeEach(() => {
    process.env.DISABLE_RATE_LIMIT = 'true';
    inicializarBaseDeDatos(':memory:');
    poblarBaseDeDatos();
    app = crearApp();
  });

  afterEach(() => {
    cerrarDb();
  });

  it('guarda calificaciones dentro de topes (5/45/40/5/5), calcula total y marca alerta < 51 (RF-01, CP-01)', async () => {
    const cookieDocente = await autenticarInstitucional(app, 'diego.morales');

    const cursosRes = await request(app).get('/api/academico/cursos').set('Cookie', cookieDocente);
    expect(cursosRes.status).toBe(200);
    const asig3AMat = cursosRes.body.asignaciones.find((a) => a.curso_nombre.includes('3.°') && a.materia_codigo === 'MAT');

    const planillaRes = await request(app)
      .get(`/api/academico/cursos/${asig3AMat.curso_id}/planilla?materiaId=${asig3AMat.materia_id}&trimestre=1`)
      .set('Cookie', cookieDocente);

    expect(planillaRes.status).toBe(200);
    const ana = planillaRes.body.filas.find((f) => f.rude === '807300012026001');
    expect(ana.licenciaMedicaVigente).not.toBeNull();

    const guardarRes = await request(app)
      .put('/api/academico/calificaciones')
      .set('Cookie', cookieDocente)
      .send({
        cursoId: asig3AMat.curso_id,
        materiaId: asig3AMat.materia_id,
        trimestre: 1,
        registros: [
          {
            estudianteId: ana.estudianteId,
            ser: 4,
            saber: 20,
            hacer: 18,
            decidir: 3,
            autoevaluacion: 4,
            recuperacionPedagogica: true,
            esCierreTrimestral: false
          }
        ]
      });

    expect(guardarRes.status).toBe(200);
    expect(guardarRes.body.resultados[0].total).toBe(49);
    expect(guardarRes.body.resultados[0].alertaRiesgo).toBe(true);
    expect(guardarRes.body.resultados[0].etiquetaPedagogica).toBe('En proceso / recuperable');
  });

  it('rechaza puntajes fuera de rango como Saber = 50 sobre 45 (CU-01 flujo 5a)', async () => {
    const cookieDocente = await autenticarInstitucional(app, 'diego.morales');
    const cursosRes = await request(app).get('/api/academico/cursos').set('Cookie', cookieDocente);
    const asig = cursosRes.body.asignaciones[0];
    const planilla = await request(app)
      .get(`/api/academico/cursos/${asig.curso_id}/planilla?materiaId=${asig.materia_id}&trimestre=1`)
      .set('Cookie', cookieDocente);

    const res = await request(app)
      .put('/api/academico/calificaciones')
      .set('Cookie', cookieDocente)
      .send({
        cursoId: asig.curso_id,
        materiaId: asig.materia_id,
        trimestre: 1,
        registros: [
          {
            estudianteId: planilla.body.filas[0].estudianteId,
            ser: 5,
            saber: 50,
            hacer: 30,
            decidir: 5,
            autoevaluacion: 5
          }
        ]
      });

    expect(res.status).toBe(400);
    expect(res.body.codigo).toBe('CALIFICACION_INVALIDA');
  });

  it('importa CSV validando códigos RUDE activos y rechaza archivo con RUDE inválido sin sobreescribir (RF-09, CP-09)', async () => {
    const cookieDocente = await autenticarInstitucional(app, 'diego.morales');
    const cursosRes = await request(app).get('/api/academico/cursos').set('Cookie', cookieDocente);
    const asig3AMat = cursosRes.body.asignaciones.find((a) => a.curso_nombre.includes('3.°') && a.materia_codigo === 'MAT');

    const csvInvalido = [
      'rude,ser,saber,hacer,decidir,autoevaluacion',
      '807300012026001,5,40,35,5,5',
      'RUDE-INEXISTENTE,4,30,25,4,4'
    ].join('\n');

    const resError = await request(app)
      .post('/api/academico/calificaciones/importar-csv')
      .set('Cookie', cookieDocente)
      .send({
        cursoId: asig3AMat.curso_id,
        materiaId: asig3AMat.materia_id,
        trimestre: 1,
        csvContenido: csvInvalido
      });

    expect(resError.status).toBe(422);
    expect(resError.body.detalles).toHaveLength(1);
    expect(resError.body.detalles[0].rude).toBe('RUDE-INEXISTENTE');

    const csvValido = [
      'rude,ser,saber,hacer,decidir,autoevaluacion',
      '807300012026001,5,35,30,5,5'
    ].join('\n');

    const resOk = await request(app)
      .post('/api/academico/calificaciones/importar-csv')
      .set('Cookie', cookieDocente)
      .send({
        cursoId: asig3AMat.curso_id,
        materiaId: asig3AMat.materia_id,
        trimestre: 1,
        csvContenido: csvValido
      });

    expect(resOk.status).toBe(200);
    expect(resOk.body.resultados[0].total).toBe(80);
  });

  it('exporta centralizador SIE excluyendo estudiantes retirados y lista filtro < 51 (RF-01, IT-05)', async () => {
    const cookieSec = await autenticarInstitucional(app, 'carmen.valdez');
    const cursosRes = await request(app).get('/api/academico/cursos').set('Cookie', cookieSec);
    const curso5A = cursosRes.body.cursos.find((c) => c.nombre.includes('5.°'));

    const exportRes = await request(app)
      .get(`/api/academico/exportar-sie?cursoId=${curso5A.id}&trimestre=1`)
      .set('Cookie', cookieSec);

    expect(exportRes.status).toBe(200);
    expect(exportRes.headers['content-type']).toContain('text/csv');
    expect(exportRes.text).toContain('807300012026006'); // Sofía activa
    expect(exportRes.text).not.toContain('807300012026099'); // Carlos retirado excluido

    const riesgoRes = await request(app)
      .get('/api/academico/riesgo?trimestre=1')
      .set('Cookie', cookieSec);

    expect(riesgoRes.status).toBe(200);
    expect(riesgoRes.body.totalEnRiesgo).toBeGreaterThanOrEqual(3);
    expect(riesgoRes.body.estudiantes.every((e) => e.total < 51)).toBe(true);
  });
});
