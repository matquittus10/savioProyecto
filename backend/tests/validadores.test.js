'use strict';

const {
  validarCalificacionPorDimensiones,
  evaluarReglaAtraso,
  evaluarVentanaLaboralDocente,
  esTelefonoBolivianoValido,
  esCiValido
} = require('../src/utils/validadores');
const { sanitizarTexto, escaparCeldaCsv } = require('../src/utils/sanitizador');

describe('Pruebas Unitarias — Validadores y Sanitizador Puro', () => {
  it('valida topes de dimensiones bolivianas (5/45/40/5/5) y detecta alerta < 51', () => {
    const ok = validarCalificacionPorDimensiones({
      ser: 4,
      saber: 20,
      hacer: 18,
      decidir: 4,
      autoevaluacion: 4
    });
    expect(ok.esValido).toBe(true);
    expect(ok.valores.total).toBe(50);
    expect(ok.valores.tieneAlertaRiesgo).toBe(true);

    const invalido = validarCalificacionPorDimensiones({
      ser: 6,
      saber: 46,
      hacer: -1,
      decidir: 5,
      autoevaluacion: 5
    });
    expect(invalido.esValido).toBe(false);
    expect(invalido.errores.length).toBe(3);
  });

  it('evalúa correctamente tolerancia 07:40 y falta a 2 primeros períodos pasado 08:00', () => {
    expect(evaluarReglaAtraso('07:40')).toEqual({
      esValido: true,
      cuentaComoAtraso: false,
      faltaDosPrimerosPeriodos: false
    });
    expect(evaluarReglaAtraso('07:45')).toEqual({
      esValido: true,
      cuentaComoAtraso: true,
      faltaDosPrimerosPeriodos: false
    });
    expect(evaluarReglaAtraso('08:05')).toEqual({
      esValido: true,
      cuentaComoAtraso: true,
      faltaDosPrimerosPeriodos: true
    });
  });

  it('evalúa ventana laboral docente reteniendo envíos de domingo noche hasta lunes hábil', () => {
    const horario = { dias_habiles: '1,2,3,4,5', hora_inicio: '08:00', hora_fin: '13:00' };
    const domingo = evaluarVentanaLaboralDocente('2026-12-13T21:00:00', horario);
    expect(domingo.estaEnHorario).toBe(false);
    expect(new Date(domingo.notificarDesde).getDay()).toBe(1);

    const lunesManana = evaluarVentanaLaboralDocente('2026-12-14T09:30:00', horario);
    expect(lunesManana.estaEnHorario).toBe(true);
  });

  it('valida teléfonos/CI bolivianos y neutraliza fórmulas CSV y etiquetas XSS', () => {
    expect(esTelefonoBolivianoValido('71520101')).toBe(true);
    expect(esTelefonoBolivianoValido('123')).toBe(false);
    expect(esCiValido('4821901-LP')).toBe(true);
    expect(sanitizarTexto('<script>alert(1)</script>Hola')).toBe('alert(1)Hola');
    expect(escaparCeldaCsv('=CMD|calc')).toBe("'=CMD|calc");
  });
});
