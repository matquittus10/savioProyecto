'use strict';

const request = require('supertest');
const { inicializarBaseDeDatos, cerrarDb, obtenerDb } = require('../src/db/connection');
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
    vi.unstubAllEnvs();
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

  it('con DEMO_MOSTRAR_CODIGO=false y en producción nunca expone codigoDemo pero mantiene la verificación segura de un solo uso', async () => {
    vi.stubEnv('DEMO_MOSTRAR_CODIGO', 'false');

    const sol = await request(app)
      .post('/api/auth/codigo/solicitar')
      .send({ identificador: '72033445' });

    expect(sol.status).toBe(200);
    expect(sol.body.codigoDemo).toBeUndefined();
    expect(sol.body.expiraEnSegundos).toBeGreaterThan(0);

    const filaCodigo = obtenerDb()
      .prepare('SELECT codigo FROM codigos_acceso WHERE proposito = ? AND usado = 0 ORDER BY id DESC LIMIT 1')
      .get('login');
    expect(filaCodigo?.codigo).toMatch(/^\d{6}$/);

    const intentoInvalido = await request(app)
      .post('/api/auth/codigo/verificar')
      .send({ identificador: '72033445', codigo: '000000' });
    expect(intentoInvalido.status).toBe(401);

    const verif = await request(app)
      .post('/api/auth/codigo/verificar')
      .send({ identificador: '72033445', codigo: filaCodigo.codigo });
    expect(verif.status).toBe(200);
    expect(verif.body.usuario.rol).toBe('apoderado');

    const reuso = await request(app)
      .post('/api/auth/codigo/verificar')
      .send({ identificador: '72033445', codigo: filaCodigo.codigo });
    expect(reuso.status).toBe(401);

    // Incluso si DEMO_MOSTRAR_CODIGO=true, NODE_ENV=production nunca expone el código
    vi.stubEnv('DEMO_MOSTRAR_CODIGO', 'true');
    vi.stubEnv('NODE_ENV', 'production');
    const solProd = await request(app)
      .post('/api/auth/codigo/solicitar')
      .send({ identificador: '72033445' });
    expect(solProd.status).toBe(200);
    expect(solProd.body.codigoDemo).toBeUndefined();
  });
});
