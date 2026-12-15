export const LIMITES_BOLIVIA = Object.freeze({
  ser: 5,
  saber: 45,
  hacer: 40,
  decidir: 5,
  autoevaluacion: 5,
  notaMinima: 51
});

export function calcularTotalFila(fila) {
  const suma =
    Number(fila.ser || 0) +
    Number(fila.saber || 0) +
    Number(fila.hacer || 0) +
    Number(fila.decidir || 0) +
    Number(fila.autoevaluacion || 0);
  return Math.round(suma * 100) / 100;
}

export function validarFilaDimensiones(fila) {
  const errores = [];
  const campos = [
    ['ser', 'Ser', LIMITES_BOLIVIA.ser],
    ['saber', 'Saber', LIMITES_BOLIVIA.saber],
    ['hacer', 'Hacer', LIMITES_BOLIVIA.hacer],
    ['decidir', 'Decidir', LIMITES_BOLIVIA.decidir],
    ['autoevaluacion', 'Autoevaluación', LIMITES_BOLIVIA.autoevaluacion]
  ];

  for (const [clave, etiqueta, max] of campos) {
    const val = Number(fila[clave]);
    if (Number.isNaN(val) || val < 0 || val > max) {
      errores.push(`${etiqueta} debe estar entre 0 y ${max}`);
    }
  }
  return errores;
}

export function claveBorradorPlanilla(cursoId, materiaId, trimestre) {
  return `savio_borrador_notas_${cursoId}_${materiaId}_t${trimestre}`;
}

export function guardarBorradorLocal(cursoId, materiaId, trimestre, filas) {
  const clave = claveBorradorPlanilla(cursoId, materiaId, trimestre);
  const payload = {
    guardadoEn: new Date().toISOString(),
    filas
  };
  localStorage.setItem(clave, JSON.stringify(payload));
  return payload;
}

export function cargarBorradorLocal(cursoId, materiaId, trimestre) {
  const clave = claveBorradorPlanilla(cursoId, materiaId, trimestre);
  const crudo = localStorage.getItem(clave);
  if (!crudo) {
    return null;
  }
  try {
    return JSON.parse(crudo);
  } catch (_err) {
    return null;
  }
}

export function limpiarBorradorLocal(cursoId, materiaId, trimestre) {
  const clave = claveBorradorPlanilla(cursoId, materiaId, trimestre);
  localStorage.removeItem(clave);
}
