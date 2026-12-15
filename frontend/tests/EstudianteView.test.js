import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter, RouterView } from 'vue-router';
import EstudianteView from '../src/views/EstudianteView.vue';
import api from '../src/services/api';
import { useAuthStore } from '../src/stores/authStore';

vi.mock('../src/services/api', () => ({
  default: { get: vi.fn() }
}));

const resumenPrueba = {
  estudiante: {
    id: 1,
    rude: '807300012026001',
    nombres: 'Ana Lucía',
    apellidos: 'Quispe',
    nombreCompleto: 'Ana Lucía Quispe',
    cursoId: 1,
    cursoNombre: '1.° Secundaria A'
  },
  calificaciones: [
    {
      materiaId: 1,
      materiaNombre: 'Matemática',
      trimestre: 1,
      ser: 4,
      saber: 20,
      hacer: 18,
      decidir: 3,
      autoevaluacion: 3,
      total: 48,
      requiereApoyo: true,
      estadoPedagogico: 'En proceso / recuperable'
    }
  ],
  asistencia: {
    atrasosMesActual: 1,
    licenciasMedicas: [
      { id: 7, fechaInicio: '2026-12-10', fechaFin: '2026-12-11', observacion: 'Reposo médico' }
    ],
    registrosRecientes: [
      { id: 12, fecha: '2026-12-14', hora: '07:32', tipo: 'presente', faltaDosPrimerosPeriodos: false }
    ],
    citaciones: []
  }
};

const eventosPrueba = [
  { id: 2, fecha: '2026-12-22', titulo: 'Entrega de laboratorio', tipo: 'entrega', materia_nombre: 'Física', descripcion: 'Informe grupal' },
  { id: 1, fecha: '2026-12-18', titulo: 'Evaluación parcial', tipo: 'examen', materia_nombre: 'Matemática', descripcion: 'Unidad 2' }
];

const guiasPrueba = [
  { id: 5, titulo: 'Guía de álgebra', materia_nombre: 'Matemática', tamano_kb: 14, descripcion: 'Ejercicios propuestos', contenido_texto: 'Tema 1', archivo_nombre: 'guia-algebra.txt' }
];

async function montarEstudiante(path = '/estudiante') {
  const pinia = createPinia();
  setActivePinia(pinia);
  const auth = useAuthStore();
  auth.usuario = { id: 10, nombreCompleto: 'Ana Lucía Quispe', rol: 'estudiante' };
  auth.verificado = true;

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/estudiante', component: EstudianteView }]
  });
  await router.push(path);
  await router.isReady();

  const wrapper = mount(RouterView, { attachTo: document.body, global: { plugins: [pinia, router] } });
  await flushPromises();
  return { wrapper, router };
}

describe('EstudianteView — bienvenida, resumen personal y aislamiento sin rankings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockImplementation((ruta) => {
      if (ruta === '/portal/mi-resumen') return Promise.resolve({ data: resumenPrueba });
      if (ruta === '/gestion/calendario') return Promise.resolve({ data: { eventos: eventosPrueba } });
      if (ruta === '/gestion/guias') return Promise.resolve({ data: { guias: guiasPrueba } });
      throw new Error(`Ruta inesperada: ${ruta}`);
    });
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('inicia en Inicio con bienvenida personalizada, curso, RUDE y orden cronológico de próximos eventos', async () => {
    const { wrapper } = await montarEstudiante();

    expect(wrapper.text()).toContain('Te damos la bienvenida, Ana Lucía Quispe.');
    expect(wrapper.text()).toContain('1.° Secundaria A');
    expect(wrapper.text()).toContain('807300012026001');
    expect(wrapper.text()).toContain('sin comparativas');
    expect(wrapper.text()).toContain('Evaluación parcial');
    const items = wrapper.findAll('.dashboard-list-item');
    expect(items[0].text()).toContain('Evaluación parcial');
    expect(items[1].text()).toContain('Entrega de laboratorio');
    wrapper.unmount();
  });

  it('muestra calificaciones personales por dimensiones con estado no punitivo', async () => {
    const { wrapper } = await montarEstudiante('/estudiante?seccion=notas');

    expect(wrapper.text()).toContain('Matemática');
    expect(wrapper.text()).toContain('48 / 100');
    expect(wrapper.text()).toContain('En proceso / recuperable');
    wrapper.unmount();
  });

  it('presenta guías de texto liviano y licencias justificadas', async () => {
    const { wrapper } = await montarEstudiante('/estudiante?seccion=agenda');
    expect(wrapper.text()).toContain('Guía de álgebra');
    expect(wrapper.text()).toContain('Archivo de texto liviano');

    await wrapper.get('a[href*="seccion=asistencia"]').trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('Reposo médico');
    expect(wrapper.text()).toContain('Presente');
    wrapper.unmount();
  });

  it('muestra error recuperable en calendario sin bloquear el resumen personal', async () => {
    api.get.mockImplementation((ruta) => {
      if (ruta === '/portal/mi-resumen') return Promise.resolve({ data: resumenPrueba });
      if (ruta === '/gestion/calendario') return Promise.reject(new Error('Sin red'));
      if (ruta === '/gestion/guias') return Promise.resolve({ data: { guias: [] } });
      throw new Error(`Ruta inesperada: ${ruta}`);
    });

    const { wrapper } = await montarEstudiante();
    expect(wrapper.text()).toContain('Te damos la bienvenida, Ana Lucía Quispe.');
    expect(wrapper.get('[role="alert"]').text()).toContain('No se pudo cargar el calendario del curso.');
    wrapper.unmount();
  });
});
