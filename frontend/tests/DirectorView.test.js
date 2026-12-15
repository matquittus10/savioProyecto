import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter, RouterView } from 'vue-router';
import DirectorView from '../src/views/DirectorView.vue';
import api from '../src/services/api';
import { useAuthStore } from '../src/stores/authStore';

vi.mock('../src/services/api', () => ({
  default: { get: vi.fn(), patch: vi.fn() }
}));

const comunicadosPrueba = [
  {
    id: 1,
    titulo: 'Circular de inicio',
    estado: 'pendiente_aprobacion',
    cursoNombre: 'Todo Nivel Secundario',
    creadorNombre: 'Carmen Valdez',
    contenido: 'Detalle del comunicado.'
  },
  {
    id: 2,
    titulo: 'Horario de exámenes',
    estado: 'publicado',
    cursoNombre: '1.° Secundaria A',
    esUrgentePreaprobado: false
  }
];

const reportePrueba = {
  porcentajeLectura: 75,
  totalLeidos: 3,
  totalObjetivo: 4,
  detalleFamilias: [
    { apoderadoId: 6, nombreCompleto: 'Patricia Arce', leido: true, leidoEn: '2026-12-15T09:00:00Z' }
  ]
};

async function montarDirector(path = '/director') {
  const pinia = createPinia();
  setActivePinia(pinia);
  const auth = useAuthStore();
  auth.usuario = { id: 5, nombreCompleto: 'Eduardo Salinas', rol: 'director' };
  auth.verificado = true;

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/director', component: DirectorView }]
  });
  await router.push(path);
  await router.isReady();

  const wrapper = mount(RouterView, { attachTo: document.body, global: { plugins: [pinia, router] } });
  await flushPromises();
  return { wrapper, router };
}

describe('DirectorView — bienvenida, aprobaciones, reportes de lectura y seguimiento interno', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockImplementation((ruta) => {
      if (ruta === '/comunicados') return Promise.resolve({ data: { comunicados: comunicadosPrueba } });
      if (ruta === '/academico/riesgo') {
        return Promise.resolve({
          data: {
            estudiantes: [{ nombreCompleto: 'Mateo Flores', cursoNombre: '1.° Secundaria A', materiaNombre: 'Física', total: 44 }]
          }
        });
      }
      if (ruta === '/comunicados/2/reporte-lectura') return Promise.resolve({ data: reportePrueba });
      throw new Error(`Ruta GET inesperada: ${ruta}`);
    });
    api.patch.mockResolvedValue({ data: { mensaje: 'Comunicado actualizado.' } });
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('presenta Inicio con bienvenida personalizada, conteos reales y accesos organizados', async () => {
    const { wrapper } = await montarDirector();

    expect(wrapper.text()).toContain('Te damos la bienvenida, Eduardo Salinas.');
    expect(wrapper.text()).toContain('Inicio y pendientes');
    expect(wrapper.text()).toContain('Comunicados por aprobar');
    expect(wrapper.text()).toContain('Circular de inicio');
    wrapper.unmount();
  });

  it('aprueba o devuelve comunicados enviando comentario al endpoint de revisión', async () => {
    const { wrapper } = await montarDirector('/director?seccion=comunicados');
    await wrapper.get('#com-1').setValue('Ajustar fecha del cierre.');
    const botones = wrapper.findAll('.dashboard-item-card button');
    await botones[1].trigger('click');
    await flushPromises();

    expect(api.patch).toHaveBeenCalledWith('/comunicados/1/revision', {
      accion: 'devolver',
      comentario: 'Ajustar fecha del cierre.'
    });
    wrapper.unmount();
  });

  it('consulta constancia de lectura y maneja fallos de reporte con reintento', async () => {
    const { wrapper } = await montarDirector('/director?seccion=reportes');
    await wrapper.get('.dashboard-item-card button').trigger('click');
    await flushPromises();

    expect(api.get).toHaveBeenCalledWith('/comunicados/2/reporte-lectura');
    expect(wrapper.text()).toContain('75 %');
    expect(wrapper.text()).toContain('Patricia Arce');

    api.get.mockRejectedValueOnce(new Error('Fallo de red'));
    await wrapper.get('.dashboard-item-card button').trigger('click');
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toContain('No se pudo cargar el reporte de lectura');
    wrapper.unmount();
  });

  it('permite consultar seguimiento preventivo interno por trimestre sin rankings', async () => {
    const { wrapper } = await montarDirector('/director?seccion=riesgo');
    expect(wrapper.text()).toContain('Mateo Flores');
    expect(wrapper.text()).toContain('44 / 100');

    await wrapper.get('#dir-trim').setValue('2');
    await flushPromises();
    expect(api.get).toHaveBeenCalledWith('/academico/riesgo', { params: { trimestre: 2 } });
    wrapper.unmount();
  });
});
