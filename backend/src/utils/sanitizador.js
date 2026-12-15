'use strict';

const PATRON_ETIQUETAS_PELIGROSAS = /<\s*\/?\s*(script|iframe|object|embed|style|link|meta|svg|img|form)[^>]*>/gi;
const PATRON_EVENTOS_INLINE = /\bon\w+\s*=/gi;
const PATRON_JAVASCRIPT_URI = /javascript\s*:/gi;

function sanitizarTexto(valor, longitudMaxima = 500) {
  if (valor === null || valor === undefined) {
    return '';
  }
  const texto = String(valor)
    .replace(PATRON_ETIQUETAS_PELIGROSAS, '')
    .replace(PATRON_EVENTOS_INLINE, '')
    .replace(PATRON_JAVASCRIPT_URI, '')
    .replace(/[<>]/g, '')
    .trim();

  return texto.slice(0, longitudMaxima);
}

function contienePatronXss(valor) {
  if (typeof valor !== 'string') {
    return false;
  }
  return (
    /<\s*script/i.test(valor) ||
    /javascript\s*:/i.test(valor) ||
    /\bon(load|error|click|mouseover)\s*=/i.test(valor)
  );
}

function escaparCeldaCsv(valor) {
  const texto = String(valor ?? '');
  const esPotencialFormula = /^[=+\-@\t\r]/.test(texto);
  const seguro = esPotencialFormula ? `'${texto}` : texto;
  if (/[",\n\r]/.test(seguro)) {
    return `"${seguro.replace(/"/g, '""')}"`;
  }
  return seguro;
}

module.exports = {
  sanitizarTexto,
  contienePatronXss,
  escaparCeldaCsv
};
