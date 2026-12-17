'use strict';

const jwt = require('jsonwebtoken');
const request = require('supertest');
const { inicializarBaseDeDatos, cerrarDb } = require('../src/db/connection');
const { poblarBaseDeDatos } = require('../src/db/seed');
const { crearApp } = require('../src/app');
const { obtenerSecretoJwt } = require('../src/middleware/authMiddleware');
const { RATE_LIMIT_CONFIG } = require('../src/utils/constantes');
const auditModel = require('../src/models/auditModel');

const IP_LOCAL = '127.0.0.1';
const IP_NGINX_COMPOSE = '172.28.0.10';
const IP_CLIENTE = '192.0.2.31';

// Observa Express al terminar la petición sin exponer una ruta de diagnóstico.
async function observarOrigen(app, cabeceras, ipSocket, ruta = '/api/auth/me') {
  let origen;
  await request((req, res) => {
    if (ipSocket) {
      Object.defineProperty(req.socket, 'remoteAddress', { value: ipSocket });
    }
    res.once('finish', () => {
      origen = { ip: req.ip, ips: req.ips, protocolo: req.protocol, host: req.hostname };
    });
    app(req, res);
  }).get(ruta).set('Host', 'savio.test').set(cabeceras);
  return origen;
}

function cabecerasCliente(ip) {
  return {
    'X-Forwarded-For': ip,
    'X-Real-IP': ip,
    'X-Forwarded-Host': 'otro.test',
    'X-Forwarded-Proto': 'https',
    Forwarded: `for=${ip}`
  };
}

async function verificarLimite(app, ipTrasNginx) {
  vi.stubEnv('DISABLE_RATE_LIMIT', 'false');
  const maximo = RATE_LIMIT_CONFIG.AUTH_MAX_ATTEMPTS;
  for (let intento = 1; intento <= maximo + 1; intento += 1) {
    const cabeceras = cabecerasCliente(`198.51.100.${intento}`);
    if (ipTrasNginx) {
      // Simula las dos directivas de Nginx en /api/.
      cabeceras['X-Real-IP'] = ipTrasNginx;
      cabeceras['X-Forwarded-For'] += `, ${ipTrasNginx}`;
    }
    const respuesta = await request(app).post('/api/auth/login')
      .set(cabeceras).send({ usuario: 'no.existe', password: 'mal' });
    expect(respuesta.status).toBe(intento <= maximo ? 401 : 429);
    if (intento > maximo) {
      expect(respuesta.body.codigo).toBe('LIMITE_INTENTOS_EXCEDIDO');
    }
  }
}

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
    vi.stubEnv('TRUSTED_PROXY_IP', undefined);
    vi.stubEnv('TRUST_EDGE_CLIENT_IP_HEADER', undefined);
    vi.stubEnv('DISABLE_RATE_LIMIT', 'true');
    process.env.DEMO_MOSTRAR_CODIGO = 'true';
    inicializarBaseDeDatos(':memory:');
    poblarBaseDeDatos();
    app = crearApp();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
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

    await verificarLimite(app);
  });

  it('SE-05: el acceso directo local ignora las cabeceras reenviadas', async () => {
    const esperado = { ip: IP_LOCAL, ips: [], protocolo: 'http', host: 'savio.test' };
    expect(await observarOrigen(app, {})).toEqual(esperado);
    expect(await observarOrigen(app, cabecerasCliente(IP_CLIENTE))).toEqual(esperado);
  });

  it('SE-05: solo la IP de Nginx configurada en Compose puede identificar al cliente', async () => {
    vi.stubEnv('TRUSTED_PROXY_IP', IP_NGINX_COMPOSE);
    const conProxy = crearApp();
    const cabeceras = cabecerasCliente(IP_CLIENTE);
    cabeceras['X-Forwarded-For'] = `203.0.113.8, ${IP_CLIENTE}`;
    const directo = await observarOrigen(conProxy, cabeceras, '172.28.0.11');
    expect(directo).toMatchObject({ ip: '172.28.0.11', ips: [] });
    const nginx = await observarOrigen(conProxy, cabeceras, `::ffff:${IP_NGINX_COMPOSE}`);
    expect(nginx).toEqual({ ip: IP_CLIENTE, ips: [IP_CLIENTE], protocolo: 'http', host: 'savio.test' });
  });

  it('SE-05: Nginx local en Render solo acredita su par, sin inferir saltos externos', async () => {
    vi.stubEnv('TRUSTED_PROXY_IP', IP_LOCAL);
    const conProxy = crearApp();
    const parExterno = '2001:db8::9';
    const cabeceras = { 'X-Real-IP': parExterno };
    for (const cadena of [parExterno, `${IP_CLIENTE}, ${parExterno}`, `203.0.113.8, ${IP_CLIENTE}, ${parExterno}`]) {
      cabeceras['X-Forwarded-For'] = cadena;
      expect(await observarOrigen(conProxy, cabeceras)).toMatchObject({ ip: parExterno, ips: [parExterno] });
    }
    expect(await observarOrigen(conProxy, cabeceras, IP_LOCAL, '/health')).toMatchObject({ ip: IP_LOCAL, ips: [] });
  });

  it('SE-05: si falta una IP válida y única de Nginx se conserva la del socket', async () => {
    vi.stubEnv('TRUSTED_PROXY_IP', IP_LOCAL);
    const conProxy = crearApp();
    const cabeceras = { 'X-Forwarded-For': IP_CLIENTE };
    for (const ip of [undefined, 'desconocida', '192.0.2.1:1234', '192.0.2.1, 192.0.2.2', 'fe80::1%eth0']) {
      if (ip) cabeceras['X-Real-IP'] = ip;
      expect(await observarOrigen(conProxy, cabeceras)).toMatchObject({ ip: IP_LOCAL, ips: [] });
    }
  });

  it('SE-05: rechaza una red completa como identidad de Nginx', () => {
    vi.stubEnv('TRUSTED_PROXY_IP', '172.28.0.0/16');
    expect(() => crearApp()).toThrow('TRUSTED_PROXY_IP');
  });

  it('SE-05: cambiar cabeceras ante Nginx no renueva el cupo y otra IP conserva el suyo', async () => {
    vi.stubEnv('TRUSTED_PROXY_IP', IP_LOCAL);
    const conProxy = crearApp();
    await verificarLimite(conProxy, IP_CLIENTE);
    const otraIp = await request(conProxy).post('/api/auth/login')
      .set('X-Real-IP', '192.0.2.32').send({ usuario: 'no.existe', password: 'mal' });
    expect(otraIp.status).toBe(401);
    expect(Number(otraIp.headers['ratelimit-remaining'])).toBe(RATE_LIMIT_CONFIG.AUTH_MAX_ATTEMPTS - 1);
  });

  it('SE-05: fuera de Render ignora CF-Connecting-IP y True-Client-IP aunque lleguen desde Nginx', async () => {
    vi.stubEnv('TRUSTED_PROXY_IP', IP_LOCAL);
    vi.stubEnv('TRUST_EDGE_CLIENT_IP_HEADER', 'false');
    const conProxy = crearApp();

    const origen = await observarOrigen(conProxy, {
      'X-Real-IP': IP_CLIENTE,
      'CF-Connecting-IP': '198.51.100.77',
      'True-Client-IP': '198.51.100.88'
    });
    expect(origen).toEqual({ ip: IP_CLIENTE, ips: [IP_CLIENTE], protocolo: 'http', host: 'savio.test' });
  });

  it('SE-05: en Render aísla clientes detrás del mismo proxy interno mediante cabeceras de borde válidas', async () => {
    vi.stubEnv('TRUSTED_PROXY_IP', IP_LOCAL);
    vi.stubEnv('TRUST_EDGE_CLIENT_IP_HEADER', 'true');
    vi.stubEnv('DISABLE_RATE_LIMIT', 'false');
    const conRender = crearApp();
    const ipInternaRender = '10.214.0.5';

    // Verifica resolución de CF-Connecting-IP, respaldo True-Client-IP, rechazo de inválidas y aislamiento en /health
    expect(await observarOrigen(conRender, {
      'X-Real-IP': ipInternaRender,
      'CF-Connecting-IP': '198.51.100.10',
      'X-Forwarded-For': '203.0.113.1, 198.51.100.10'
    })).toMatchObject({ ip: '198.51.100.10', ips: ['198.51.100.10'] });

    expect(await observarOrigen(conRender, {
      'X-Real-IP': ipInternaRender,
      'CF-Connecting-IP': '198.51.100.10, 198.51.100.11',
      'True-Client-IP': '2001:db8::42'
    })).toMatchObject({ ip: '2001:db8::42', ips: ['2001:db8::42'] });

    expect(await observarOrigen(conRender, {
      'X-Real-IP': ipInternaRender,
      'CF-Connecting-IP': '198.51.100.10'
    }, IP_LOCAL, '/health')).toMatchObject({ ip: IP_LOCAL, ips: [] });

    expect(await observarOrigen(conRender, {
      'X-Real-IP': ipInternaRender,
      'CF-Connecting-IP': '198.51.100.10'
    }, '172.28.0.99')).toMatchObject({ ip: '172.28.0.99', ips: [] });

    // Cliente A agota su cupo con intentos fallidos sin poder evadirlo cambiando X-Forwarded-For
    const maximo = RATE_LIMIT_CONFIG.AUTH_MAX_ATTEMPTS;
    for (let intento = 1; intento <= maximo + 1; intento += 1) {
      const resA = await request(conRender)
        .post('/api/auth/login')
        .set({
          'X-Real-IP': ipInternaRender,
          'CF-Connecting-IP': '198.51.100.10',
          'X-Forwarded-For': `203.0.113.${intento}`
        })
        .send({ usuario: 'no.existe', password: 'mal' });
      expect(resA.status).toBe(intento <= maximo ? 401 : 429);
    }

    // Cliente B detrás de la misma IP interna de Render conserva su cupo íntegro e inicia sesión
    const resB = await request(conRender)
      .post('/api/auth/login')
      .set({
        'X-Real-IP': ipInternaRender,
        'CF-Connecting-IP': '198.51.100.20'
      })
      .send({ usuario: 'eduardo.salinas', password: 'Savio2026!' });
    expect(resB.status).toBe(200);
  });

  it('SE-05: inicios de sesión exitosos no agotan el cupo de fuerza bruta, pero solicitar códigos sí tiene límite', async () => {
    vi.stubEnv('TRUSTED_PROXY_IP', IP_LOCAL);
    vi.stubEnv('DISABLE_RATE_LIMIT', 'false');
    const conProxy = crearApp();
    const maximo = RATE_LIMIT_CONFIG.AUTH_MAX_ATTEMPTS;

    for (let intento = 1; intento <= maximo + 2; intento += 1) {
      const ok = await request(conProxy)
        .post('/api/auth/login')
        .set('X-Real-IP', '192.0.2.50')
        .send({ usuario: 'eduardo.salinas', password: 'Savio2026!' });
      expect(ok.status).toBe(200);
    }

    for (let intento = 1; intento <= maximo + 1; intento += 1) {
      const sol = await request(conProxy)
        .post('/api/auth/codigo/solicitar')
        .set('X-Real-IP', '192.0.2.51')
        .send({ identificador: '72033445' });
      expect(sol.status).toBe(intento <= maximo ? 200 : 429);
    }
  });

  it('SE-06: rechaza autenticación si falta JWT_SECRET', () => {
    const secretoOriginal = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;

    expect(() => obtenerSecretoJwt()).toThrow('JWT_SECRET debe estar configurado');

    process.env.JWT_SECRET = secretoOriginal;
  });
});
