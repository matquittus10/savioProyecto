'use strict';

const request = require('supertest');
const { inicializarBaseDeDatos, cerrarDb, obtenerDb } = require('../src/db/connection');
const { poblarBaseDeDatos } = require('../src/db/seed');
const { crearApp } = require('../src/app');

describe('Módulo M1 — Salud y Autenticación Inclusiva', () => {
  let app;

  beforeEach(() => {
    vi.stubEnv('DISABLE_RATE_LIMIT', 'false');
    vi.stubEnv('DEMO_MOSTRAR_CODIGO', 'true');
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

  it('recupera la cuenta docente ficticia sin exponer el código de recuperación (RNF-03)', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const sol = await request(app)
      .post('/api/auth/codigo/solicitar')
      .send({ identificador: 'martha.gutierrez', proposito: 'recuperacion' });

    expect(sol.status).toBe(200);
    expect(sol.body).not.toHaveProperty('codigoDemo');
    const { codigo } = obtenerDb().prepare(`
      SELECT c.codigo FROM codigos_acceso c JOIN usuarios u ON u.id = c.usuario_id
      WHERE u.usuario = ? AND c.proposito = ? AND c.usado = 0
    `).get('martha.gutierrez', 'recuperacion');
    expect(sol.text).not.toContain(codigo);

    const rec = await request(app)
      .post('/api/auth/recuperar')
      .send({
        identificador: 'martha.gutierrez',
        codigo,
        nuevaPassword: 'NuevaClave2026!'
      });

    expect(rec.status).toBe(200);
    expect(rec.body).not.toHaveProperty('codigoDemo');

    const loginNuevo = await request(app)
      .post('/api/auth/login')
      .send({ usuario: 'martha.gutierrez', password: 'NuevaClave2026!' });
    expect(loginNuevo.status).toBe(200);
  });

  it('con DEMO_MOSTRAR_CODIGO=false y en producción nunca expone codigoDemo pero mantiene la verificación segura de un solo uso', async () => {
    vi.stubEnv('NODE_ENV', 'production');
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
  });

  it.each([undefined, 'false', 'TRUE', '1', ''])('oculta el código con DEMO_MOSTRAR_CODIGO=%s', async (valor) => {
    vi.stubEnv('DEMO_MOSTRAR_CODIGO', valor);
    const sol = await request(app).post('/api/auth/codigo/solicitar').send({ identificador: '71520101' });
    expect(sol.status).toBe(200);
    expect(sol.body).not.toHaveProperty('codigoDemo');
  });

  it('en producción solo muestra el código de ingreso familiar y exige verificarlo una sola vez', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const identificador = '4821901';
    const sol = await request(app).post('/api/auth/codigo/solicitar').send({ identificador });
    expect(sol.status).toBe(200);
    expect(sol.headers['cache-control']).toBe('no-store');
    expect(sol.headers['set-cookie']).toBeUndefined();
    const codigo = sol.body.codigoDemo;
    expect(codigo).toMatch(/^\d{6}$/);

    const verificar = (id) => request(app).post('/api/auth/codigo/verificar').send({ identificador: id, codigo });
    expect((await verificar('71520102')).status).toBe(401);
    const recuperar = await request(app).post('/api/auth/recuperar').send({ identificador, codigo });
    expect(recuperar.status).toBe(401);
    const verif = await verificar(identificador);
    expect(verif.status).toBe(200);
    expect(verif.body.usuario.rol).toBe('apoderado');
    expect(verif.body.usuario).not.toHaveProperty('es_demo');
    expect(verif.headers['set-cookie'][0]).toMatch(/savio_token=.*HttpOnly.*Secure.*SameSite=Lax/);
    expect((await verificar(identificador)).status).toBe(401);
  });

  it('rechaza códigos vencidos y conserva las restricciones de rol y propósito', async () => {
    const solicitar = (identificador, proposito) =>
      request(app).post('/api/auth/codigo/solicitar').send({ identificador, proposito });
    expect((await solicitar('martha.gutierrez', 'login')).status).toBe(400);
    expect((await solicitar('71520101', 'otro')).status).toBe(400);
    const identificador = '71520101';
    const sol = await solicitar(identificador, 'login');
    obtenerDb().prepare('UPDATE codigos_acceso SET expira_en = ? WHERE codigo = ?')
      .run(new Date(0).toISOString(), sol.body.codigoDemo);
    const verif = await request(app).post('/api/auth/codigo/verificar')
      .send({ identificador, codigo: sol.body.codigoDemo });
    expect(verif.status).toBe(401);
    expect(verif.body.codigo).toBe('CODIGO_EXPIRADO');
  });

  it('no autoriza por rol, datos del cliente, cambio de teléfono ni reutilización del número de la semilla', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const db = obtenerDb();
    db.prepare('UPDATE usuarios SET telefono = ? WHERE ci = ?').run('70000990', '4821901');
    db.prepare('INSERT INTO usuarios (nombre_completo, ci, telefono, rol) VALUES (?, ?, ?, ?)')
      .run('Familia de prueba adicional', '9900001', '71520101', 'apoderado');
    expect(poblarBaseDeDatos().yaPoblada).toBe(true);

    for (const identificador of ['73044556', '70000990', '71520101']) {
      const sol = await request(app).post('/api/auth/codigo/solicitar')
        .send({ identificador, es_demo: true, rol: 'apoderado' });
      expect(sol.status).toBe(200);
      expect(sol.body).not.toHaveProperty('codigoDemo');
    }
  });

  it('bloquea la solicitud y el uso de un código interno válido de una cuenta institucional ajena', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const db = obtenerDb();
    const identificador = 'docente.prueba';
    const alta = db.prepare('INSERT INTO usuarios (nombre_completo, usuario, rol, password_hash) VALUES (?, ?, ?, ?)')
      .run('Docente de prueba adicional', identificador, 'docente', 'hash-ficticio');
    const sol = await request(app).post('/api/auth/codigo/solicitar')
      .send({ identificador, proposito: 'recuperacion' });
    expect(sol.status).toBe(403);
    expect(sol.body).not.toHaveProperty('codigoDemo');

    const codigo = '321987';
    db.prepare('INSERT INTO codigos_acceso (usuario_id, codigo, proposito, expira_en) VALUES (?, ?, ?, ?)')
      .run(alta.lastInsertRowid, codigo, 'recuperacion', '2099-01-01T00:00:00.000Z');
    const rec = await request(app).post('/api/auth/recuperar')
      .send({ identificador, codigo, nuevaPassword: 'SoloPrueba2026!' });
    expect(rec.status).toBe(403);
    expect(rec.headers['set-cookie']).toBeUndefined();
    expect(db.prepare('SELECT password_hash FROM usuarios WHERE id = ?').get(alta.lastInsertRowid).password_hash)
      .toBe('hash-ficticio');
    const registro = db.prepare('SELECT resultado, detalle FROM audit_logs WHERE recurso = ?').get('/api/auth/recuperar');
    expect(registro.resultado).toBe('FALLIDO');
    expect(registro.detalle).not.toContain(codigo);
  });
});
