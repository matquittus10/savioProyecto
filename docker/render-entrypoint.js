'use strict';

const fs = require('node:fs');
const { spawn, spawnSync } = require('node:child_process');

const PUERTO_PUBLICO = Number(process.env.PORT ?? 10000);
const PUERTO_BACKEND = '3000';
const IP_LOCAL = '127.0.0.1';
const PUERTO_MAXIMO = 65535;
const LONGITUD_MINIMA_SECRETO_JWT = 32;
const TIEMPO_MAXIMO_CIERRE_MS = 10000;
const EN_RENDER = process.env.RENDER === 'true';

function validarConfiguracion() {
  const secretoJwt = process.env.JWT_SECRET || '';
  const secretoJwtValido = Buffer.byteLength(secretoJwt, 'utf8') >= LONGITUD_MINIMA_SECRETO_JWT;
  const puertoValido = Number.isInteger(PUERTO_PUBLICO) && PUERTO_PUBLICO > 0 && PUERTO_PUBLICO <= PUERTO_MAXIMO;

  if (!secretoJwtValido) {
    throw new Error('JWT_SECRET debe configurarse con al menos 32 bytes antes de iniciar.');
  }
  if (!puertoValido) {
    throw new Error('PORT debe ser un número de puerto válido.');
  }
  if (PUERTO_PUBLICO === Number(PUERTO_BACKEND)) {
    throw new Error('PORT debe ser distinto del puerto interno de Express.');
  }
}

function prepararNginx() {
  const plantilla = fs.readFileSync('/etc/nginx/render.conf.template', 'utf8');
  const configuracion = spawnSync(
    'envsubst',
    ['${PORT} ${PROXY_CF_CONNECTING_IP} ${PROXY_TRUE_CLIENT_IP}'],
    {
      input: plantilla,
      encoding: 'utf8',
      env: {
        PORT: String(PUERTO_PUBLICO),
        PROXY_CF_CONNECTING_IP: EN_RENDER ? '$http_cf_connecting_ip' : '""',
        PROXY_TRUE_CLIENT_IP: EN_RENDER ? '$http_true_client_ip' : '""'
      }
    }
  );

  if (configuracion.error) {
    throw configuracion.error;
  }
  if (configuracion.status !== 0) {
    throw new Error('No se pudo generar la configuración de Nginx.');
  }

  fs.writeFileSync('/etc/nginx/conf.d/default.conf', configuracion.stdout);
  const validacion = spawnSync('nginx', ['-t'], { stdio: 'inherit' });
  if (validacion.error) {
    throw validacion.error;
  }
  if (validacion.status !== 0) {
    throw new Error('La configuración de Nginx no es válida.');
  }

  const commit = process.env.RENDER_GIT_COMMIT || 'local';
  fs.writeFileSync('/usr/share/nginx/html/__version', `${commit}\n`, { mode: 0o644 });
}

function iniciarServicios() {
  const procesos = new Set();
  let cerrando = false;
  let codigoSalida = 0;
  let temporizadorCierre;

  function cerrarServicios(codigo) {
    if (cerrando) {
      return;
    }
    cerrando = true;
    codigoSalida = codigo;

    for (const proceso of procesos) {
      if (proceso.exitCode === null && proceso.signalCode === null) {
        proceso.kill('SIGTERM');
      }
    }

    temporizadorCierre = setTimeout(() => {
      for (const proceso of procesos) {
        if (proceso.exitCode === null && proceso.signalCode === null) {
          proceso.kill('SIGKILL');
        }
      }
      process.exit(1);
    }, TIEMPO_MAXIMO_CIERRE_MS);
    temporizadorCierre.unref();

    if (procesos.size === 0) {
      process.exit(codigoSalida);
    }
  }

  function registrarProceso(proceso, nombre) {
    procesos.add(proceso);
    proceso.on('error', (error) => {
      console.error(`No se pudo iniciar ${nombre}: ${error.message}`);
      cerrarServicios(1);
    });
    proceso.on('exit', (codigo, senal) => {
      procesos.delete(proceso);
      if (!cerrando) {
        const codigoProceso = Number.isInteger(codigo) ? codigo : 1;
        console.error(`${nombre} terminó inesperadamente${senal ? ` por ${senal}` : ''}.`);
        cerrarServicios(codigoProceso || 1);
      } else if (procesos.size === 0) {
        clearTimeout(temporizadorCierre);
        process.exit(codigoSalida);
      }
    });
  }

  const entornoBackend = {
    ...process.env,
    PORT: PUERTO_BACKEND,
    BACKEND_HOST: IP_LOCAL,
    TRUSTED_PROXY_IP: IP_LOCAL,
    TRUST_EDGE_CLIENT_IP_HEADER: EN_RENDER ? 'true' : 'false',
    DISABLE_RATE_LIMIT: 'false'
  };
  registrarProceso(spawn(process.execPath, ['/app/backend/src/server.js'], {
    stdio: 'inherit',
    env: entornoBackend,
    uid: 1000,
    gid: 1000
  }), 'backend');
  registrarProceso(spawn('nginx', ['-g', 'daemon off;'], { stdio: 'inherit' }), 'Nginx');

  process.on('SIGTERM', () => cerrarServicios(0));
  process.on('SIGINT', () => cerrarServicios(0));
}

try {
  validarConfiguracion();
  prepararNginx();
  iniciarServicios();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
