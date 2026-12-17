'use strict';

const { isIP } = require('node:net');

function esIpValida(ip) {
  return Boolean(isIP(ip)) && !ip.includes('%');
}

function configurarProxy(app) {
  const ipProxy = process.env.TRUSTED_PROXY_IP?.trim();
  if (ipProxy && !esIpValida(ipProxy)) {
    throw new Error('TRUSTED_PROXY_IP debe ser una única dirección IP de Nginx.');
  }

  const esProxyConfiable = (ip) => Boolean(ipProxy) && (ip === ipProxy || ip === `::ffff:${ipProxy}`);
  app.set('trust proxy', esProxyConfiable);

  app.use((req, _res, next) => {
    const ipCliente = req.headers['x-real-ip'];
    delete req.headers['x-real-ip'];
    delete req.headers['x-forwarded-for'];
    delete req.headers['x-forwarded-host'];
    delete req.headers['x-forwarded-proto'];
    delete req.headers.forwarded;

    // Nginx sobrescribe X-Real-IP en la API, pero no en /health.
    // Express recibe una sola IP, sin la cadena que pudo aportar el cliente.
    if (req.path.startsWith('/api/') && esProxyConfiable(req.socket.remoteAddress) && esIpValida(ipCliente)) {
      req.headers['x-forwarded-for'] = ipCliente;
    }
    next();
  });
}

module.exports = { configurarProxy };
