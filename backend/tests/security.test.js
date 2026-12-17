'use strict';

const jwt = require('jsonwebtoken');
const request = require('supertest');
const { inicializarBaseDeDatos, cerrarDb } = require('../src/db/connection');
const { poblarBaseDeDatos } = require('../src/db/seed');
const { crearApp } = require('../src/app');
const { obtenerSecretoJwt } = require('../src/middleware/authMiddleware');
const auditModel = require('../src/models/auditModel');

async function loginInstitucional(app, usuario) {
  const res = await request(app).post('/api/auth/login').send({ usuario, password: 'Savio2026!' });
  return res.headers['set-cookie'];
}

async function loginApoderado(app, celular) {
  const sol = await request(app).post('/api/auth/codigo/solicitar').send({ identificador: celular });
  const ver = await request(app).post('/api/auth/codigo/verificar').send({ identificador: celular, codigo: sol.body.codigoDemo });
  return ver.headers['set-cookie'];
}

describe('Suite de Seguridad AppSec (OWASP API Top 10 y Ley N.° 548)', () => {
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

  it('SE-01: Token expirado o manipulado responde 401 Unauthorized', async () => {
    const tokenExpirado = jwt.sign({ sub: 1, rol: 'director', jti: 'exp-1' }, obtenerSecretoJwt(), { expiresIn: '-10s' });
    const resExpirado = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [`savio_token=${tokenExpirado}`]);
    expect(resExpirado.status).toBe(401);

    const tokenManipulado = jwt.sign({ sub: 1, rol: 'director', jti: 'fake-1' }, 'secreto_incorrecto', { expiresIn: '10m' });
    const resManipulado = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [`savio_token=${tokenManipulado}`]);
    expect(resManipulado.status).toBe(401);
  });

  it('SE-02: Bloquea IDOR entre familias/estudiantes y escalamiento RBAC con 403 Forbidden + auditoría', async () => {
    const cookieRosa = await loginApoderado(app, '72033445'); // Abuela de Luis (est 3)
    const cookieEstAna = await loginInstitucional(app, 'ana.quispe'); // Ana (est 1)
    const cookieDocente = await loginInstitucional(app, 'diego.morales');

    // 1. Apoderada intenta consultar estudiante de otra familia (IDOR)
    const idorFamilia = await request(app)
      .get('/api/portal/estudiantes/1/resumen')
      .set('Cookie', cookieRosa);
    expect(idorFamilia.status).toBe(403);

    // 2. Estudiante intenta consultar notas de otro compañero (IDOR)
    const idorEstudiante = await request(app)
      .get('/api/portal/estudiantes/2/resumen')
      .set('Cookie', cookieEstAna);
    expect(idorEstudiante.status).toBe(403);

    // 3. Apoderada intenta leer historial disciplinario confidencial (RBAC)
    const rbacDisciplina = await request(app)
      .get('/api/regencia/disciplina/3')
      .set('Cookie', cookieRosa);
    expect(rbacDisciplina.status).toBe(403);

    // 4. Docente intenta exportar centralizador SIE restringido a Secretaría/Dirección (RBAC)
    const rbacSie = await request(app)
      .get('/api/academico/exportar-sie?trimestre=1')
      .set('Cookie', cookieDocente);
    expect(rbacSie.status).toBe(403);

    // Verificar registro en audit_logs
    const logs = auditModel.listarAuditoriaReciente(20);
    const denegados = logs.filter((l) => l.resultado.startsWith('DENEGADO'));
    expect(denegados.length).toBeGreaterThanOrEqual(4);
  });

  it('SE-03: Payloads de SQLi y XSS son rechazados o neutralizados sin error 500', async () => {
    // SQLi en login
    const sqliLogin = await request(app)
      .post('/api/auth/login')
      .send({ usuario: "' OR '1'='1", password: "' OR '1'='1" });
    expect(sqliLogin.status).toBe(401);

    // SQLi en búsqueda del directorio
    const cookieReg = await loginInstitucional(app, 'julio.garcia');
    const sqliDir = await request(app)
      .get("/api/regencia/directorio?q=' OR '1'='1; DROP TABLE estudiantes;--")
      .set('Cookie', cookieReg);
    expect(sqliDir.status).toBe(200);
    expect(Array.isArray(sqliDir.body.resultados)).toBe(true);

    // XSS en creación de comunicado (debe neutralizarse sin guardar <script> ni devolver 500)
    const cookieSec = await loginInstitucional(app, 'carmen.valdez');
    const xssCom = await request(app)
      .post('/api/comunicados')
      .set('Cookie', cookieSec)
      .send({
        titulo: '<script>alert(1)</script>Aviso oficial',
        contenido: '<img src=x onerror=alert(1)>Texto limpio para familias'
      });
    expect(xssCom.status).toBe(201);
    expect(xssCom.body.comunicado.titulo).not.toContain('<script>');
    expect(xssCom.body.comunicado.contenido).not.toContain('<img');
    expect(xssCom.body.comunicado.contenido).not.toContain('onerror=');
  });

  it('SE-04: Cabeceras seguras (helmet), cookies HttpOnly/SameSite y rate limiting en /login', async () => {
    const resHealth = await request(app).get('/health');
    expect(resHealth.headers['x-content-type-options']).toBe('nosniff');
    expect(resHealth.headers['x-frame-options']).toBeTruthy();

    const loginOk = await request(app)
      .post('/api/auth/login')
      .send({ usuario: 'eduardo.salinas', password: 'Savio2026!' });
    const cookieHeader = loginOk.headers['set-cookie'][0];
    expect(cookieHeader).toContain('HttpOnly');
    expect(cookieHeader).toContain('SameSite=Lax');

    // Probar rate limiting habilitado en una instancia dedicada
    process.env.DISABLE_RATE_LIMIT = 'false';
    const appConLimite = crearApp();
    let ultimoStatus = 200;
    for (let i = 0; i < 27; i += 1) {
      const r = await request(appConLimite)
        .post('/api/auth/login')
        .send({ usuario: 'no.existe', password: 'mal' });
      ultimoStatus = r.status;
      if (ultimoStatus === 429) {
        break;
      }
    }
    expect(ultimoStatus).toBe(429);
    process.env.DISABLE_RATE_LIMIT = 'true';
  });

  it('SE-05: confía únicamente en la cadena Render + Nginx configurada', () => {
    expect(app.get('trust proxy')).toBe(2);
  });

  it('SE-06: rechaza autenticación si falta JWT_SECRET', () => {
    const secretoOriginal = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;

    expect(() => obtenerSecretoJwt()).toThrow('JWT_SECRET debe estar configurado');

    process.env.JWT_SECRET = secretoOriginal;
  });
});
