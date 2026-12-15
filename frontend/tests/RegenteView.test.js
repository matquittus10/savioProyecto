import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter, RouterView } from 'vue-router';
import RegenteView from '../src/views/RegenteView.vue';
import api from '../src/services/api';
import { useAuthStore } from '../src/stores/authStore';
import { useUiStore } from '../src/stores/uiStore';

vi.mock('../src/services/api', () => ({
  default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() }
}));

const estudiantePrueba = {
  estudianteId: 101,
  nombreCompleto: 'Estudiante de prueba',
  rude: '807300012026001',
  cursoNombre: '3.° Secundaria A',
  contactosEmergencia: [],
  autorizadosPermanentes: [],
  autorizadosTemporalesHoy: []
};

function crearRespuestaApi(ruta, opciones = {}) {
  if (ruta === '/regencia/resumen-dia') {
    return Promise.resolve({ data: {
      fecha: '2026-12-15',
      presentes: 12,
      faltas: 1,
      atrasos: 2,
      licencias: 1,
      recientes: []
    } });
  }
  if (ruta === '/regencia/directorio') {
    return Promise.resolve({ data: { resultados: [estudiantePrueba], fechaConsulta: '2026-12-15', total: 1 } });
  }
  if (ruta === '/regencia/licencias') {
    return Promise.resolve({ data: { licencias: opciones.licencias || [] } });
  }
  if (ruta === '/regencia/disciplina/101') {
    return Promise.resolve({ data: { registros: [] } });
  }
  return Promise.reject(new Error(`Ruta no esperada: ${ruta}`));
}

async function montarRegencia(path = '/regente') {
  const pinia = createPinia();
  setActivePinia(pinia);
  const auth = useAuthStore();
  auth.usuario = { id: 8, nombreCompleto: 'Regente de prueba', rol: 'regente' };
  auth.verificado = true;

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/regente', component: RegenteView }]
  });
  await router.push(path);
  await router.isReady();

  const wrapper = mount(RouterView, { global: { plugins: [pinia, router] } });
  await flushPromises();
  return { wrapper, router, pinia };
}

describe('RegenteView — navegación y operaciones conservadas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockImplementation((ruta, opciones) => crearRespuestaApi(ruta, opciones));
    api.post.mockImplementation(async (ruta) => {
      if (ruta === '/regencia/asistencia') {
        return { data: { registro: { id: 305 }, mensaje: 'Asistencia registrada.' } };
      }
      if (ruta === '/regencia/licencias') {
        return { data: { mensaje: 'Licencia registrada.' } };
      }
      if (ruta === '/regencia/disciplina') return { data: { registro: { id: 18 } } };
      throw new Error(`Ruta no esperada: ${ruta}`);
    });
    api.delete.mockResolvedValue({ data: { mensaje: 'Registro deshecho correctamente.' } });
  });

  afterEach(() => {
    vi.clearAllTimers();
  });

  it('busca estudiantes con el endpoint actual y permite reintentar una búsqueda', async () => {
    const { wrapper } = await montarRegencia();
    await wrapper.get('#busq-est').setValue('Estudiante de prueba');
    await flushPromises();

    expect(api.get).toHaveBeenCalledWith('/regencia/directorio', {
      params: { q: 'Estudiante de prueba' }
    });
    expect(wrapper.text()).toContain('Estudiante de prueba');
    wrapper.unmount();
  });

  it('registra asistencia con la hora editable y permite deshacer dentro de la ventana visible', async () => {
    const { wrapper } = await montarRegencia();
    const hora = wrapper.get('#hora-reg').element.value;
    expect(hora).toMatch(/^\d{2}:\d{2}$/);
    expect(hora).not.toBe('07:47');
    expect(wrapper.text()).toContain('Solo se registra al elegir una acción.');

    await wrapper.get('[aria-label="Registrar presente a Estudiante de prueba"]').trigger('click');
    await flushPromises();
    expect(api.post).toHaveBeenCalledWith('/regencia/asistencia', {
      estudianteId: estudiantePrueba.estudianteId,
      tipo: 'presente',
      hora
    });
    expect(wrapper.text()).toContain('Puedes revertir este registro durante 5 segundos.');

    await wrapper.get('.regencia-boton-deshacer').trigger('click');
    await flushPromises();
    expect(api.delete).toHaveBeenCalledWith('/regencia/asistencia/305');
    expect(wrapper.text()).not.toContain('Puedes revertir este registro');
    wrapper.unmount();
  });

  it('consulta y registra licencias con las operaciones ya disponibles', async () => {
    api.get.mockImplementation((ruta, opciones) => {
      if (ruta === '/regencia/licencias') {
        const yaRegistradas = api.post.mock.calls.some(([url]) => url === '/regencia/licencias');
        return crearRespuestaApi(ruta, {
          licencias: yaRegistradas ? [{
            id: 12,
            nombres: 'Estudiante',
            apellidos: 'de prueba',
            curso_nombre: '3.° Secundaria A',
            fecha_inicio: '2026-12-15',
            fecha_fin: '2026-12-16',
            observacion: 'Justificativo de prueba'
          }] : []
        });
      }
      return crearRespuestaApi(ruta, opciones);
    });

    const { wrapper, router, pinia } = await montarRegencia();
    await wrapper.get('a[href*="seccion=licencias"]').trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.query.seccion).toBe('licencias');
    expect(api.get).toHaveBeenCalledWith('/regencia/licencias');
    expect(wrapper.text()).toContain('Todavía no hay licencias registradas');

    await wrapper.get('#lic-busq').setValue('Estudiante de prueba');
    await flushPromises();
    expect(api.get).toHaveBeenCalledWith('/regencia/directorio', {
      params: { q: 'Estudiante de prueba' }
    });
    await wrapper.get('#lic-obs').setValue('Justificativo de prueba');
    await wrapper.get('form.regencia-formulario').trigger('submit');
    await flushPromises();

    expect(api.post).toHaveBeenCalledWith('/regencia/licencias', {
      estudianteId: estudiantePrueba.estudianteId,
      fechaInicio: '2026-12-15',
      fechaFin: '2026-12-15',
      observacion: 'Justificativo de prueba'
    });
    expect(wrapper.text()).toContain('Justificativo de prueba');
    expect(useUiStore(pinia).notificacion.texto).toBe('Licencia registrada.');
    wrapper.unmount();
  });

  it('mantiene el historial en un módulo identificado como confidencial', async () => {
    const { wrapper } = await montarRegencia();
    await wrapper.get('a[href*="seccion=disciplina"]').trigger('click');
    await flushPromises();

    expect(wrapper.get('.regencia-confidencialidad').text()).toContain('Información confidencial');
    expect(api.get).toHaveBeenCalledWith('/regencia/disciplina/101');
    wrapper.unmount();
  });
});
