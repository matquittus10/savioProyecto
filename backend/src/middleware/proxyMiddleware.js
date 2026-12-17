'use strict';

const { isIP } = require('node:net');

function esIpValida(ip) {
  return typeof ip === 'string' && Boolean(isIP(ip)) && !ip.includes('%');
}

function normalizarIpCabecera(valor) {
  if (typeof valor !== 'string') {
    return '';
  }
  const limpia = valor.trim();
  return esIpValida(limpia) ? limpia : '';
}

function resolverIpCliente(cabeceras, confiarCabeceraBorde) {
  if (confiarCabeceraBorde) {
    const ipCloudflare = normalizarIpCabecera(cabeceras.cfConnectingIp);
    if (ipCloudflare) {
      return ipCloudflare;
    }
    const ipTrueClient = normalizarIpCabecera(cabeceras.trueClientIp);
    if (ipTrueClient) {
      return ipTrueClient;
    }
  }
  return normalizarIpCabecera(cabeceras.realIp);
}

function configurarProxy(app) {
  const ipProxy = process.env.TRUSTED_PROXY_IP?.trim();
  if (ipProxy && !esIpValida(ipProxy)) {
    throw new Error('TRUSTED_PROXY_IP debe ser una única dirección IP de Nginx.');
  }

  const confiarCabeceraBorde = process.env.TRUST_EDGE_CLIENT_IP_HEADER === 'true';
  const esProxyConfiable = (ip) => Boolean(ipProxy) && (ip === ipProxy || ip === `::ffff:${ipProxy}`);
  app.set('trust proxy', esProxyConfiable);

  app.use((req, _res, next) => {
    const cabecerasOrigen = {
      realIp: req.headers['x-real-ip'],
      cfConnectingIp: req.headers['cf-connecting-ip'],
      trueClientIp: req.headers['true-client-ip']
    };

    delete req.headers['x-real-ip'];
    delete req.headers['cf-connecting-ip'];
    delete req.headers['true-client-ip'];
    delete req.headers['x-forwarded-for'];
    delete req.headers['x-forwarded-host'];
    delete req.headers['x-forwarded-proto'];
    delete req.headers.forwarded;

    // Nginx sobrescribe X-Real-IP en la API, pero no en /health.
    // En Render (TRUST_EDGE_CLIENT_IP_HEADER=true), prioriza la IP de borde
    // sobrescrita por Cloudflare/Render; fuera de Render solo usa el par TCP de Nginx.
    const esRutaApi = req.path.startsWith('/api/');
    const vieneDeProxyConfiable = esProxyConfiable(req.socket.remoteAddress);
    const ipCliente = resolverIpCliente(cabecerasOrigen, confiarCabeceraBorde);

    if (esRutaApi && vieneDeProxyConfiable && ipCliente) {
      req.headers['x-forwarded-for'] = ipCliente;
    }
    next();
  });
}

module.exports = { configurarProxy };
