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

function fechaHoyIso() {
  const hoy = new Date();
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const dia = String(hoy.getDate()).padStart(2, '0');
  return `${hoy.getFullYear()}-${mes}-${dia}`;
}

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

  const wrapper = mount(RouterView, { attachTo: document.body, global: { plugins: [pinia, router] } });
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
    vi.useRealTimers();
  });

  it('agrupa el tecleo y mantiene el campo enfocado mientras actualiza los resultados', async () => {
    const { wrapper } = await montarRegencia();
    vi.useFakeTimers();
    const campo = wrapper.get('#busq-est').element;
    campo.focus();
    await wrapper.get('#busq-est').setValue('Estudiante de prueba');
    expect(document.activeElement).toBe(campo);
    expect(api.get).toHaveBeenCalledTimes(2); // resumen y consulta inicial
    await vi.advanceTimersByTimeAsync(299);
    expect(api.get).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    await flushPromises();

    expect(api.get).toHaveBeenCalledWith('/regencia/directorio', {
      params: { q: 'Estudiante de prueba' }
    });
    expect(wrapper.get('#busq-est').element).toBe(campo);
    expect(document.activeElement).toBe(campo);
    expect(wrapper.text()).toContain('Estudiante de prueba');
    wrapper.unmount();
  });

  it('ignora una respuesta de búsqueda anterior que llega después de la más reciente', async () => {
    const pendientes = new Map();
    api.get.mockImplementation((ruta, opciones) => {
      if (ruta !== '/regencia/directorio') return crearRespuestaApi(ruta, opciones);
      const q = opciones.params.q;
      if (!q) return Promise.resolve({ data: { resultados: [estudiantePrueba] } });
      return new Promise((resolve) => pendientes.set(q, resolve));
    });

    const { wrapper } = await montarRegencia();
    vi.useFakeTimers();
    await wrapper.get('#busq-est').setValue('primera búsqueda');
    await vi.advanceTimersByTimeAsync(300);
    await flushPromises();
    await wrapper.get('#busq-est').setValue('búsqueda vigente');
    await vi.advanceTimersByTimeAsync(300);
    await flushPromises();

    pendientes.get('búsqueda vigente')({ data: { resultados: [{ ...estudiantePrueba, estudianteId: 202, nombreCompleto: 'Resultado vigente' }] } });
    await flushPromises();
    pendientes.get('primera búsqueda')({ data: { resultados: [{ ...estudiantePrueba, estudianteId: 303, nombreCompleto: 'Resultado antiguo' }] } });
    await flushPromises();

    expect(wrapper.text()).toContain('Resultado vigente');
    expect(wrapper.text()).not.toContain('Resultado antiguo');
    expect(wrapper.get('#busq-est').element.value).toBe('búsqueda vigente');
    wrapper.unmount();
  });

  it('muestra estados vacío y de error en la zona de resultados del directorio', async () => {
    api.get.mockImplementation((ruta, opciones) => {
      if (ruta !== '/regencia/directorio') return crearRespuestaApi(ruta, opciones);
      if (opciones.params.q === 'sin coincidencias') return Promise.resolve({ data: { resultados: [] } });
      if (opciones.params.q === 'con error') return Promise.reject(new Error('Fallo de red'));
      return Promise.resolve({ data: { resultados: [estudiantePrueba] } });
    });

    const { wrapper } = await montarRegencia();
    vi.useFakeTimers();
    await wrapper.get('#busq-est').setValue('sin coincidencias');
    await vi.advanceTimersByTimeAsync(300);
    await flushPromises();
    expect(wrapper.text()).toContain('No se encontraron estudiantes con esos datos.');

    await wrapper.get('#busq-est').setValue('con error');
    await vi.advanceTimersByTimeAsync(300);
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toContain('No se pudo consultar el directorio.');
    expect(wrapper.find('[role="status"]').exists()).toBe(false);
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

    const fechaEsperada = fechaHoyIso();
    const { wrapper, router, pinia } = await montarRegencia();
    await wrapper.get('a[href*="seccion=licencias"]').trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.query.seccion).toBe('licencias');
    expect(api.get).toHaveBeenCalledWith('/regencia/licencias');
    expect(wrapper.text()).toContain('Todavía no hay licencias registradas');

    vi.useFakeTimers();
    expect(wrapper.get('button[type="submit"]').element.disabled).toBe(true);
    await wrapper.get('form.regencia-formulario').trigger('submit');
    await flushPromises();
    expect(api.post).not.toHaveBeenCalledWith('/regencia/licencias', expect.anything());
    await wrapper.get('#lic-busq').setValue('Estudiante de prueba');
    await vi.advanceTimersByTimeAsync(300);
    await flushPromises();
    expect(api.get).toHaveBeenCalledWith('/regencia/directorio', {
      params: { q: 'Estudiante de prueba' }
    });
    expect(wrapper.get('button[type="submit"]').element.disabled).toBe(true);
    expect(wrapper.text()).toContain('Seleccionar');
    await wrapper.get('.regencia-licencia-resultado').trigger('click');
    expect(wrapper.text()).toContain('Estudiante seleccionado');
    expect(wrapper.get('button[type="submit"]').element.disabled).toBe(false);
    await wrapper.get('#lic-obs').setValue('Justificativo de prueba');
    await wrapper.get('form.regencia-formulario').trigger('submit');
    await flushPromises();

    expect(api.post).toHaveBeenCalledWith('/regencia/licencias', {
      estudianteId: estudiantePrueba.estudianteId,
      fechaInicio: fechaEsperada,
      fechaFin: fechaEsperada,
      observacion: 'Justificativo de prueba'
    });
    expect(wrapper.text()).toContain('Justificativo de prueba');
    expect(useUiStore(pinia).notificacion.texto).toBe('Licencia registrada.');
    wrapper.unmount();
  });

  it('gestiona resultados vacíos y errores al buscar desde el formulario de licencias', async () => {
    api.get.mockImplementation((ruta, opciones) => {
      if (ruta !== '/regencia/directorio') return crearRespuestaApi(ruta, opciones);
      if (opciones.params.q === 'sin coincidencias') return Promise.resolve({ data: { resultados: [] } });
      if (opciones.params.q === 'fallo') return Promise.reject(new Error('Fallo de red'));
      return Promise.resolve({ data: { resultados: [estudiantePrueba] } });
    });

    const { wrapper } = await montarRegencia();
    await wrapper.get('a[href*="seccion=licencias"]').trigger('click');
    await flushPromises();
    vi.useFakeTimers();

    await wrapper.get('#lic-busq').setValue('sin coincidencias');
    expect(wrapper.find('.regencia-licencia-resultados [role="status"]').exists()).toBe(true);
    await vi.advanceTimersByTimeAsync(300);
    await flushPromises();
    expect(wrapper.get('.regencia-licencia-resultados').text()).toContain('No se encontraron estudiantes');

    await wrapper.get('#lic-busq').setValue('fallo');
    await vi.advanceTimersByTimeAsync(300);
    await flushPromises();
    expect(wrapper.get('.regencia-licencia-resultados [role="alert"]').text()).toContain('No se pudo consultar el directorio.');
    expect(wrapper.get('button[type="submit"]').element.disabled).toBe(true);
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
