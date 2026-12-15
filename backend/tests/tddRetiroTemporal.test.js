'use strict';

const request = require('supertest');
const { inicializarBaseDeDatos, cerrarDb } = require('../src/db/connection');
const { poblarBaseDeDatos } = require('../src/db/seed');
const { crearApp } = require('../src/app');

async function loginApoderado(app, celular) {
  const sol = await request(app).post('/api/auth/codigo/solicitar').send({ identificador: celular });
  const ver = await request(app).post('/api/auth/codigo/verificar').send({ identificador: celular, codigo: sol.body.codigoDemo });
  return ver.headers['set-cookie'];
}

async function loginInstitucional(app, usuario) {
  const res = await request(app).post('/api/auth/login').send({ usuario, password: 'Savio2026!' });
  return res.headers['set-cookie'];
}

describe('TDD (IT-04) — Autorización temporal de retiro válida solo por hoy y anti-duplicado', () => {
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

  it('impide a tutor con permiso solo consulta crear retiro temporal, permite a madre autorizada, rechaza duplicado el mismo día (409) y refleja aprobación al instante en Regencia', async () => {
    const cookiePadre = await loginApoderado(app, '71520102'); // Solo consulta
    const cookieMadre = await loginApoderado(app, '71520101'); // Con permiso de retiro
    const cookieSec = await loginInstitucional(app, 'carmen.valdez');
    const cookieReg = await loginInstitucional(app, 'julio.garcia');

    const rep = await request(app).get('/api/portal/representados').set('Cookie', cookieMadre);
    const ana = rep.body.representados.find((r) => r.nombres === 'Ana');

    // Padre solo consulta debe recibir 403
    const intentoPadre = await request(app)
      .post('/api/regencia/retiros-temporales')
      .set('Cookie', cookiePadre)
      .send({
        estudianteId: ana.estudianteId,
        nombreAutorizado: 'Marcos Arce',
        parentesco: 'Tío',
        ciAutorizado: '6012345',
        motivo: 'Cita médica'
      });
    expect(intentoPadre.status).toBe(403);
    expect(intentoPadre.body.codigo).toBe('SIN_PERMISO_RETIRO');

    // Madre crea autorización temporal válida por hoy
    const creacion = await request(app)
      .post('/api/regencia/retiros-temporales')
      .set('Cookie', cookieMadre)
      .send({
        estudianteId: ana.estudianteId,
        nombreAutorizado: 'Marcos Arce',
        parentesco: 'Tío',
        ciAutorizado: '6012345',
        telefonoAutorizado: '71900112',
        motivo: 'Consulta médica odontológica'
      });
    expect(creacion.status).toBe(201);
    expect(creacion.body.solicitud.estado).toBe('pendiente_validacion');

    // Intento duplicado mismo día y mismo CI debe responder 409 Conflict
    const duplicado = await request(app)
      .post('/api/regencia/retiros-temporales')
      .set('Cookie', cookieMadre)
      .send({
        estudianteId: ana.estudianteId,
        nombreAutorizado: 'Marcos Arce',
        parentesco: 'Tío',
        ciAutorizado: '6012345',
        motivo: 'Duplicado accidental'
      });
    expect(duplicado.status).toBe(409);
    expect(duplicado.body.codigo).toBe('RETIRO_TEMPORAL_DUPLICADO');

    // Secretaría aprueba y Regencia lo ve de inmediato en el directorio
    const aprob = await request(app)
      .patch(`/api/regencia/retiros-temporales/${creacion.body.solicitud.id}`)
      .set('Cookie', cookieSec)
      .send({ estado: 'aprobado' });
    expect(aprob.status).toBe(200);

    const dir = await request(app).get('/api/regencia/directorio?q=Ana').set('Cookie', cookieReg);
    expect(dir.status).toBe(200);
    const fichaAna = dir.body.resultados.find((r) => r.estudianteId === ana.estudianteId);
    expect(fichaAna.autorizadosTemporalesHoy).toHaveLength(1);
    expect(fichaAna.autorizadosTemporalesHoy[0].ci_autorizado).toBe('6012345');
  });
});
