'use strict';

const request = require('supertest');
const { inicializarBaseDeDatos, cerrarDb } = require('../src/db/connection');
const { poblarBaseDeDatos } = require('../src/db/seed');
const { crearApp } = require('../src/app');

async function autenticarApoderado(app, celular) {
  const sol = await request(app).post('/api/auth/codigo/solicitar').send({ identificador: celular });
  const verif = await request(app)
    .post('/api/auth/codigo/verificar')
    .send({ identificador: celular, codigo: sol.body.codigoDemo });
  return verif.headers['set-cookie'];
}

describe('Módulo M3 — Portal Familiar Multihijo, Permisos Diferenciados y Privacidad', () => {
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

  it('muestra múltiples hijos a la madre y distingue permiso de retiro vs. solo consulta para el padre separado (RF-02, CP-02)', async () => {
    const cookieMadre = await autenticarApoderado(app, '71520101'); // Sra. Patricia
    const cookiePadre = await autenticarApoderado(app, '71520102'); // Sr. Roberto

    const hijosMadre = await request(app).get('/api/portal/representados').set('Cookie', cookieMadre);
    expect(hijosMadre.status).toBe(200);
    expect(hijosMadre.body.representados).toHaveLength(2);
    expect(hijosMadre.body.representados[0].puedeRetirar).toBe(true);
    expect(hijosMadre.body.representados[0].etiquetaPermiso).toBe('Autorizado para retiro escolar');

    const hijosPadre = await request(app).get('/api/portal/representados').set('Cookie', cookiePadre);
    expect(hijosPadre.status).toBe(200);
    expect(hijosPadre.body.representados).toHaveLength(2);
    expect(hijosPadre.body.representados[0].puedeRetirar).toBe(false);
    expect(hijosPadre.body.representados[0].etiquetaPermiso).toBe('Solo consulta académica');
  });

  it('reconoce rol de apoderada no parental (abuela) y bloquea acceso cruzado IDOR a otros estudiantes (RNF-04)', async () => {
    const cookieAbuela = await autenticarApoderado(app, '72033445'); // Sra. Rosa María
    const rep = await request(app).get('/api/portal/representados').set('Cookie', cookieAbuela);
    expect(rep.status).toBe(200);
    expect(rep.body.representados[0].esApoderadoNoParental).toBe(true);
    expect(rep.body.representados[0].parentesco).toBe('Abuela apoderada');

    const propioId = rep.body.representados[0].estudianteId;
    const resumenPropio = await request(app)
      .get(`/api/portal/estudiantes/${propioId}/resumen`)
      .set('Cookie', cookieAbuela);
    expect(resumenPropio.status).toBe(200);
    expect(resumenPropio.body.ranking).toBeUndefined();
    expect(resumenPropio.body.promedioCurso).toBeUndefined();

    // Intentar consultar estudiante 1 (Ana Quispe, no es su nieta)
    const idAjeno = propioId === 1 ? 2 : 1;
    const intentoIdor = await request(app)
      .get(`/api/portal/estudiantes/${idAjeno}/resumen`)
      .set('Cookie', cookieAbuela);
    expect(intentoIdor.status).toBe(403);
    expect(intentoIdor.body.codigo).toBe('ACCESO_IDOR_BLOQUEADO');
  });

  it('permite al estudiante ver su propio resumen con etiqueta pedagógica sin rankings', async () => {
    const loginEst = await request(app)
      .post('/api/auth/login')
      .send({ usuario: 'ana.quispe', password: 'Savio2026!' });

    const resumen = await request(app)
      .get('/api/portal/mi-resumen')
      .set('Cookie', loginEst.headers['set-cookie']);

    expect(resumen.status).toBe(200);
    expect(resumen.body.estudiante.rude).toBe('807300012026001');
    expect(resumen.body.calificaciones.some((c) => c.estadoPedagogico === 'En proceso / recuperable')).toBe(true);
    expect(resumen.body.asistencia.licenciasMedicas.length).toBeGreaterThanOrEqual(1);
  });
});
