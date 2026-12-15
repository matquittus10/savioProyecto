import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter, RouterView } from 'vue-router';
import DocenteView from '../src/views/DocenteView.vue';
import api from '../src/services/api';
import { useAuthStore } from '../src/stores/authStore';
import { claveBorradorPlanilla, guardarBorradorLocal } from '../src/utils/borradorLocal';

vi.mock('../src/services/api', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn() }
}));

const asignacionesPrueba = [
  { id: 1, curso_id: 3, materia_id: 1, curso_nombre: '1.° Secundaria A', materia_nombre: 'Matemática' },
  { id: 2, curso_id: 4, materia_id: 2, curso_nombre: '2.° Secundaria B', materia_nombre: 'Comunicación' }
];

const filaPrueba = {
  estudianteId: 11,
  rude: '807300012026001',
  nombres: 'Estudiante',
  apellidos: 'de prueba',
  ser: 3,
  saber: 20,
  hacer: 18,
  decidir: 4,
  autoevaluacion: 4,
  total: 49,
  recuperacionPedagogica: false,
  esCierreTrimestral: false,
  alertaRiesgo: true,
  etiquetaPedagogica: 'En proceso / recuperable',
  licenciaMedicaVigente: null
};

function respuestaGet(ruta) {
  if (ruta === '/academico/cursos') return Promise.resolve({ data: { asignaciones: asignacionesPrueba } });
  if (ruta.startsWith('/academico/cursos/') && ruta.endsWith('/planilla')) {
    return Promise.resolve({ data: { filas: [{ ...filaPrueba }] } });
  }
  if (ruta === '/gestion/calendario') return Promise.resolve({ data: { eventos: [] } });
  if (ruta === '/gestion/guias') return Promise.resolve({ data: { guias: [] } });
  if (ruta === '/gestion/mensajes') return Promise.resolve({ data: { mensajes: [] } });
  throw new Error(`Ruta GET no configurada: ${ruta}`);
}

async function montarDocente(path = '/docente') {
  const pinia = createPinia();
  setActivePinia(pinia);
  const auth = useAuthStore();
  auth.usuario = { id: 21, nombreCompleto: 'Docente de prueba', rol: 'docente' };
  auth.verificado = true;
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/docente', component: DocenteView }]
  });
  await router.push(path);
  await router.isReady();
  const wrapper = mount(RouterView, { attachTo: document.body, global: { plugins: [pinia, router] } });
  await flushPromises();
  return { wrapper, router, pinia };
}

async function abrirSeccion(wrapper, seccion) {
  await wrapper.get(`a[href*="seccion=${seccion}"]`).trigger('click');
  await flushPromises();
}

describe('DocenteView — navegación, planilla e importación existentes', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    api.get.mockImplementation(respuestaGet);
    api.post.mockImplementation(async (ruta) => {
      if (ruta === '/academico/calificaciones/importar-csv') return { data: { guardados: 1 } };
      if (ruta === '/gestion/calendario') return { data: { id: 1 } };
      if (ruta === '/gestion/guias') return { data: { id: 1 } };
      throw new Error(`Ruta POST no configurada: ${ruta}`);
    });
    api.put.mockResolvedValue({ data: { mensaje: 'Guardado.' } });
    api.patch.mockResolvedValue({ data: { mensaje: 'Respondido.' } });
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('presenta Inicio con asignaciones reales y permite abrir un curso asignado', async () => {
    const { wrapper, router } = await montarDocente();
    expect(wrapper.text()).toContain('Te damos la bienvenida, Docente de prueba.');
    expect(wrapper.get('.dashboard-metric-value').text()).toBe('2');
    expect(wrapper.text()).toContain('1.° Secundaria A');

    await abrirSeccion(wrapper, 'cursos');
    expect(wrapper.text()).toContain('2.° Secundaria B');
    await wrapper.get('.docente-curso-fila:last-child button').trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.query.seccion).toBe('calificaciones');
    expect(api.get).toHaveBeenCalledWith('/academico/cursos/4/planilla', {
      params: { materiaId: 2, trimestre: 1 }
    });
    expect(wrapper.get('#sel-asig').element.value).toBe('4:2');
    wrapper.unmount();
  });

  it('expone las dimensiones existentes y navega de regreso a las calificaciones', async () => {
    const { wrapper, router } = await montarDocente('/docente?seccion=dimensiones');
    expect(wrapper.text()).toContain('Ser5 puntos');
    expect(wrapper.text()).toContain('Saber45 puntos');
    expect(wrapper.text()).toContain('Hacer40 puntos');
    expect(wrapper.text()).toContain('Autoevaluación5 puntos');
    await wrapper.get('.docente-encabezado-seccion button').trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.query.seccion).toBe('calificaciones');
    expect(api.get).toHaveBeenCalledWith('/academico/cursos/3/planilla', {
      params: { materiaId: 1, trimestre: 1 }
    });
    wrapper.unmount();
  });

  it('edita y guarda dimensiones conservando validaciones y el borrador local', async () => {
    const { wrapper } = await montarDocente('/docente?seccion=calificaciones');
    expect(wrapper.text()).toContain('de prueba, Estudiante');
    expect(wrapper.text()).toContain('En proceso / recuperable');
    expect(wrapper.get('.docente-tabla-wrapper').element.contains(wrapper.get('.docente-tabla').element)).toBe(true);

    await wrapper.get('[aria-label="Ser de Estudiante de prueba"]').setValue('5');
    expect(wrapper.get('.dashboard-save-state').text()).toContain('pendiente de enviar');
    expect(localStorage.getItem(claveBorradorPlanilla(3, 1, 1))).toContain('"ser":5');
    await wrapper.get('.docente-barra-acciones button').trigger('click');
    await flushPromises();
    expect(api.put).toHaveBeenCalledWith('/academico/calificaciones', {
      cursoId: 3,
      materiaId: 1,
      trimestre: 1,
      registros: [{
        estudianteId: 11,
        ser: 5,
        saber: 20,
        hacer: 18,
        decidir: 4,
        autoevaluacion: 4,
        recuperacionPedagogica: false,
        esCierreTrimestral: false
      }]
    });
    expect(localStorage.getItem(claveBorradorPlanilla(3, 1, 1))).toBeNull();
    expect(wrapper.get('.dashboard-save-state').text()).toContain('Cambios enviados a la plataforma.');

    await wrapper.get('[aria-label="Ser de Estudiante de prueba"]').setValue('6');
    await wrapper.get('.docente-barra-acciones button').trigger('click');
    expect(wrapper.get('[role="alert"]').text()).toContain('Ser debe estar entre 0 y 5');
    expect(api.put).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  it('restaura el borrador local por asignación y trimestre sin presentarlo como sincronizado', async () => {
    const filasGuardadas = [{ ...filaPrueba, ser: 4 }];
    guardarBorradorLocal(3, 1, 1, filasGuardadas);
    const { wrapper } = await montarDocente('/docente?seccion=calificaciones');

    expect(wrapper.get('[aria-label="Ser de Estudiante de prueba"]').element.value).toBe('4');
    expect(wrapper.get('.dashboard-save-state').text()).toContain('guardado en este dispositivo');
    expect(wrapper.text()).not.toContain('Cambios enviados a la plataforma.');
    wrapper.unmount();
  });

  it('mantiene el borrador y comunica el error si el servidor no confirma el guardado', async () => {
    api.put.mockRejectedValueOnce(new Error('Sin conexión'));
    const { wrapper } = await montarDocente('/docente?seccion=calificaciones');
    await wrapper.get('[aria-label="Ser de Estudiante de prueba"]').setValue('4');
    await wrapper.get('.docente-barra-acciones button').trigger('click');
    await flushPromises();

    expect(wrapper.get('.dashboard-save-state').text()).toContain('No se pudo confirmar el envío');
    expect(localStorage.getItem(claveBorradorPlanilla(3, 1, 1))).not.toBeNull();
    wrapper.unmount();
  });

  it('muestra estado vacío cuando la cuenta no tiene asignaciones', async () => {
    api.get.mockResolvedValueOnce({ data: { asignaciones: [] } });
    const { wrapper } = await montarDocente();
    expect(wrapper.text()).toContain('Todavía no tienes cursos o materias asignadas.');
    expect(api.get).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  it('previsualiza un CSV, requiere confirmación y conserva el contrato de importación', async () => {
    const { wrapper } = await montarDocente();
    await abrirSeccion(wrapper, 'csv');
    await wrapper.get('#csv-texto').setValue('rude,ser,saber,hacer,decidir,autoevaluacion\n807300012026001,4,25,22,4,4');
    expect(wrapper.text()).toContain('1 filas de datos');
    await wrapper.get('.docente-csv-vista-previa button').trigger('click');
    expect(wrapper.text()).toContain('Confirma la importación');
    await wrapper.get('.docente-csv-confirmacion button').trigger('click');
    await flushPromises();

    expect(api.post).toHaveBeenCalledWith('/academico/calificaciones/importar-csv', {
      cursoId: 3,
      materiaId: 1,
      trimestre: 1,
      csvContenido: 'rude,ser,saber,hacer,decidir,autoevaluacion\n807300012026001,4,25,22,4,4'
    });
    expect(wrapper.text()).toContain('Se importaron 1 estudiantes.');
    wrapper.unmount();
  });

  it('lee el archivo CSV seleccionado y lo refleja en la vista previa', async () => {
    const { wrapper } = await montarDocente('/docente?seccion=csv');
    const contenido = 'rude,ser,saber,hacer,decidir,autoevaluacion\n807300012026001,4,25,22,4,4';
    const archivo = new File([contenido], 'notas-prueba.csv', { type: 'text/csv' });
    const selectorArchivo = wrapper.get('#csv-archivo');
    Object.defineProperty(selectorArchivo.element, 'files', { configurable: true, value: [archivo] });
    await selectorArchivo.trigger('change');
    await new Promise((resolve) => setTimeout(resolve, 0));
    await flushPromises();

    expect(wrapper.text()).toContain('Archivo seleccionado: notas-prueba.csv');
    expect(wrapper.get('#csv-texto').element.value).toBe(contenido);
    expect(wrapper.text()).toContain('807300012026001');
    wrapper.unmount();
  });

  it('presenta errores devueltos por el servidor sin ocultar el resultado de validación', async () => {
    api.post.mockRejectedValueOnce({
      response: {
        data: {
          error: 'El CSV contiene filas inválidas.',
          detalles: [{ fila: 2, rude: 'RUDE-INCORRECTO', motivo: 'RUDE no pertenece al curso.' }]
        }
      }
    });
    const { wrapper } = await montarDocente('/docente?seccion=csv');
    await wrapper.get('#csv-texto').setValue('rude,ser,saber,hacer,decidir,autoevaluacion\nRUDE-INCORRECTO,4,25,22,4,4');
    await wrapper.get('.docente-csv-vista-previa button').trigger('click');
    await wrapper.get('.docente-csv-confirmacion button').trigger('click');
    await flushPromises();

    expect(wrapper.get('.docente-alerta-error').text()).toContain('Fila 2 (RUDE-INCORRECTO)');
    expect(wrapper.text()).toContain('RUDE no pertenece al curso.');
    expect(wrapper.text()).not.toContain('Se importaron');
    wrapper.unmount();
  });

  it('carga la bandeja al entrar, muestra vacío y conserva el guardado del horario', async () => {
    const { wrapper } = await montarDocente();
    await abrirSeccion(wrapper, 'mensajes');
    expect(api.get).toHaveBeenCalledWith('/gestion/mensajes');
    expect(wrapper.text()).toContain('No hay consultas disponibles en este momento.');

    await wrapper.get('#h-desc').setValue('Lunes a viernes de 09:00 a 14:00');
    await wrapper.get('.docente-formulario').trigger('submit');
    await flushPromises();
    expect(api.put).toHaveBeenCalledWith('/gestion/mi-horario', {
      diasHabiles: '1,2,3,4,5',
      horaInicio: '08:00',
      horaFin: '13:00',
      descripcion: 'Lunes a viernes de 09:00 a 14:00'
    });
    expect(wrapper.get('.docente-formulario .dashboard-save-state').text()).toContain('Cambios enviados a la plataforma.');
    wrapper.unmount();
  });

  it('organiza eventos y guías por curso y conserva sus operaciones de publicación', async () => {
    api.get.mockImplementation((ruta, opciones) => {
      if (ruta === '/gestion/calendario') return Promise.resolve({ data: { eventos: [{ id: 5, titulo: 'Evaluación de prueba', fecha: '2026-12-20', tipo: 'examen', descripcion: 'Tema 1' }] } });
      if (ruta === '/gestion/guias') return Promise.resolve({ data: { guias: [{ id: 8, titulo: 'Guía de práctica', descripcion: 'Ejercicios de repaso', materia_nombre: 'Matemática', archivo_nombre: 'guia.txt' }] } });
      return respuestaGet(ruta, opciones);
    });
    const { wrapper } = await montarDocente();
    await abrirSeccion(wrapper, 'agenda');

    expect(api.get).toHaveBeenCalledWith('/gestion/calendario', { params: { cursoId: 3 } });
    expect(api.get).toHaveBeenCalledWith('/gestion/guias', { params: { cursoId: 3 } });
    expect(wrapper.text()).toContain('Evaluación de prueba');
    expect(wrapper.text()).toContain('Guía de práctica');

    await wrapper.get('#ev-titulo').setValue('Entrega de prueba');
    await wrapper.get('#ev-fecha').setValue('2026-12-22');
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(api.post).toHaveBeenCalledWith('/gestion/calendario', expect.objectContaining({
      cursoId: 3, materiaId: 1, titulo: 'Entrega de prueba', fecha: '2026-12-22'
    }));

    await wrapper.get('#g-titulo').setValue('Nueva guía');
    await wrapper.get('#g-desc').setValue('Repaso');
    await wrapper.get('#g-cont').setValue('Contenido de prueba');
    await wrapper.findAll('form')[1].trigger('submit');
    await flushPromises();
    expect(api.post).toHaveBeenCalledWith('/gestion/guias', {
      cursoId: 3, materiaId: 1, titulo: 'Nueva guía', descripcion: 'Repaso', contenidoTexto: 'Contenido de prueba'
    });
    wrapper.unmount();
  });

  it('muestra un estado recuperable si no se pueden cargar asignaciones', async () => {
    api.get.mockRejectedValueOnce(new Error('Sin conexión'));
    const { wrapper } = await montarDocente();
    expect(wrapper.get('[role="alert"]').text()).toContain('No se pudieron cargar tus cursos');
    wrapper.unmount();
  });
});
