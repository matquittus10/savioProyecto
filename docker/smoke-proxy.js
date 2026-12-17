'use strict';

// Se ejecuta por stdin desde el directorio del backend, después del login desde el host.
const assert = require('node:assert/strict');
const { RATE_LIMIT_CONFIG } = require('./src/utils/constantes');
const [urlNginx, ipRender] = process.argv.slice(2);

async function comprobarPuertoInterno() {
  const salud = await fetch('http://127.0.0.1:3000/health');
  assert.equal(salud.status, 200);
  await assert.rejects(fetch(`http://${ipRender}:3000/health`), (error) => error.cause?.code === 'ECONNREFUSED');
}

async function comprobarCupo() {
  // Este segundo origen debe empezar con su propio cupo aunque cambien las cabeceras.
  const limite = RATE_LIMIT_CONFIG.AUTH_MAX_ATTEMPTS;
  for (let intento = 1; intento <= limite + 1; intento++) {
    const ipDeclarada = `192.0.2.${intento}`;
    const respuesta = await fetch(`${urlNginx}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Real-IP': ipDeclarada,
        'X-Forwarded-For': `203.0.113.1, ${ipDeclarada}`,
        Forwarded: `for=${ipDeclarada}`
      },
      body: JSON.stringify({ usuario: 'no.existe', password: 'invalida' })
    });
    assert.equal(respuesta.status, intento <= limite ? 401 : 429);
    assert.equal(respuesta.headers.get('ratelimit-remaining'), String(Math.max(limite - intento, 0)));
    await respuesta.body.cancel();
  }
}

async function verificarProxy() {
  if (ipRender) await comprobarPuertoInterno();
  await comprobarCupo();
}

verificarProxy().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
