import { describe, it, expect, beforeEach } from 'vitest';
import {
  calcularTotalFila,
  validarFilaDimensiones,
  guardarBorradorLocal,
  cargarBorradorLocal,
  limpiarBorradorLocal
} from '../src/utils/borradorLocal';

describe('Utilidades de planilla docente y autoguardado local (RNF-01, IT-02)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('calcula correctamente el total sobre 100 y rechaza valores fuera de tope', () => {
    expect(calcularTotalFila({ ser: 4, saber: 20, hacer: 18, decidir: 3, autoevaluacion: 4 })).toBe(49);
    expect(validarFilaDimensiones({ ser: 5, saber: 45, hacer: 40, decidir: 5, autoevaluacion: 5 })).toEqual([]);

    const errores = validarFilaDimensiones({ ser: 6, saber: 50, hacer: 10, decidir: 4, autoevaluacion: 4 });
    expect(errores.length).toBe(2);
    expect(errores[1]).toContain('Saber');
  });

  it('resguarda, recupera y limpia borradores de notas en localStorage ante cortes de Wi-Fi', () => {
    const filas = [{ estudianteId: 1, ser: 4, saber: 25, hacer: 24, decidir: 4, autoevaluacion: 4 }];
    guardarBorradorLocal(3, 1, 1, filas);

    const recuperado = cargarBorradorLocal(3, 1, 1);
    expect(recuperado).not.toBeNull();
    expect(recuperado.filas).toEqual(filas);

    limpiarBorradorLocal(3, 1, 1);
    expect(cargarBorradorLocal(3, 1, 1)).toBeNull();
  });
});
