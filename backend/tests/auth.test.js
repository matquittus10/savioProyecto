'use strict';

const request = require('supertest');
const { inicializarBaseDeDatos, cerrarDb } = require('../src/db/connection');
const { poblarBaseDeDatos } = require('../src/db/seed');
const { crearApp } = require('../src/app');

describe('Módulo M1 — Salud y Autenticación Inclusiva', () => {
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

  it('GET /health verifica conectividad con SQLite y devuelve 200 OK', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
  });

  it('permite ingreso a apoderado sin correo usando celular + código de 6 números (RF-10, IT-01)', async () => {
    const sol = await request(app)
      .post('/api/auth/codigo/solicitar')
      .send({ identificador: '72033445' });

    expect(sol.status).toBe(200);
    expect(sol.body.codigoDemo).toMatch(/^\d{6}$/);

    const verif = await request(app)
      .post('/api/auth/codigo/verificar')
      .send({ identificador: '72033445', codigo: sol.body.codigoDemo });

    expect(verif.status).toBe(200);
    expect(verif.body.usuario.rol).toBe('apoderado');
    expect(verif.body.usuario.nombreCompleto).toContain('Rosa María');
    expect(verif.headers['set-cookie'][0]).toContain('HttpOnly');

    const me = await request(app)
      .get('/api/auth/me')
      .set('Cookie', verif.headers['set-cookie']);

    expect(me.status).toBe(200);
    expect(me.body.usuario.rol).toBe('apoderado');
  });

  it('permite login institucional, SSO M365 simulado y cierre de sesión con revocación de token', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ usuario: 'diego.morales', password: 'Savio2026!' });

    expect(login.status).toBe(200);
    expect(login.body.usuario.rol).toBe('docente');

    const cookies = login.headers['set-cookie'];
    const logout = await request(app).post('/api/auth/logout').set('Cookie', cookies);
    expect(logout.status).toBe(200);

    const meDespues = await request(app).get('/api/auth/me').set('Cookie', cookies);
    expect(meDespues.status).toBe(401);

    const sso = await request(app)
      .post('/api/auth/sso-m365')
      .send({ correoInstitucional: 'ana.quispe@ids.edu.bo' });
    expect(sso.status).toBe(200);
    expect(sso.body.usuario.rol).toBe('estudiante');
  });

  it('permite recuperación autónoma de contraseña sin intervención de TI (RNF-03)', async () => {
    const sol = await request(app)
      .post('/api/auth/codigo/solicitar')
      .send({ identificador: 'martha.gutierrez', proposito: 'recuperacion' });

    expect(sol.status).toBe(200);
    expect(sol.body.codigoDemo).toMatch(/^\d{6}$/);

    const rec = await request(app)
      .post('/api/auth/recuperar')
      .send({
        identificador: 'martha.gutierrez',
        codigo: sol.body.codigoDemo,
        nuevaPassword: 'NuevaClave2026!'
      });

    expect(rec.status).toBe(200);

    const loginNuevo = await request(app)
      .post('/api/auth/login')
      .send({ usuario: 'martha.gutierrez', password: 'NuevaClave2026!' });
    expect(loginNuevo.status).toBe(200);
  });
});
