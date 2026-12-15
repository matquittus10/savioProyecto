import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter, RouterView } from 'vue-router';
import ApoderadoView from '../src/views/ApoderadoView.vue';
import api from '../src/services/api';
import { useAuthStore } from '../src/stores/authStore';

vi.mock('../src/services/api', () => ({
  default: { get: vi.fn(), post: vi.fn() }
}));

const representadosPrueba = [
  {
    estudianteId: 1,
    nombres: 'Mateo',
    apellidos: 'Flores',
    nombreCompleto: 'Mateo Flores',
    cursoNombre: '1.° Secundaria A',
    parentesco: 'Madre',
    esApoderadoNoParental: false,
    puedeRetirar: true,
    etiquetaPermiso: 'Autorizado para retiro escolar'
  },
  {
    estudianteId: 2,
    nombres: 'Sofía',
    apellidos: 'Flores',
    nombreCompleto: 'Sofía Flores',
    cursoNombre: '3.° Secundaria B',
    parentesco: 'Madre',
    esApoderadoNoParental: false,
    puedeRetirar: false,
    etiquetaPermiso: 'Solo consulta académica'
  }
];

function resumenPorId(id) {
  return {
    estudiante: { id, nombreCompleto: id === 1 ? 'Mateo Flores' : 'Sofía Flores' },
    resumenSemanal: {
      materiasConSeguimiento: id === 1 ? 4 : 6,
      materiasEnProcesoRecuperable: id === 1 ? 1 : 0,
      atrasosMesActual: id === 1 ? 2 : 0
    },
    calificaciones: [
      {
        materiaId: 1,
        materiaNombre: id === 1 ? 'Matemática' : 'Literatura',
        trimestre: 1,
        ser: 4,
        saber: 30,
        hacer: 25,
        decidir: 4,
        autoevaluacion: 4,
        total: 67,
        requiereApoyo: false,
        estadoPedagogico: 'En proceso / recuperable'
      }
    ],
    asistencia: {
      licenciasMedicas: [],
      registrosRecientes: [],
      citaciones: []
    }
  };
}

async function montarApoderado(path = '/apoderado') {
  const pinia = createPinia();
  setActivePinia(pinia);
  const auth = useAuthStore();
  auth.usuario = { id: 6, nombreCompleto: 'Patricia Arce', rol: 'apoderado' };
  auth.verificado = true;

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/apoderado', component: ApoderadoView }]
  });
  await router.push(path);
  await router.isReady();

  const wrapper = mount(RouterView, { attachTo: document.body, global: { plugins: [pinia, router] } });
  await flushPromises();
  return { wrapper, router };
}

describe('ApoderadoView — bienvenida, selector multihijo, permisos y contratos API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockImplementation((ruta) => {
      if (ruta === '/portal/representados') return Promise.resolve({ data: { representados: representadosPrueba } });
      if (ruta === '/portal/estudiantes/1/resumen') return Promise.resolve({ data: resumenPorId(1) });
      if (ruta === '/portal/estudiantes/2/resumen') return Promise.resolve({ data: resumenPorId(2) });
      if (ruta === '/comunicados') {
        return Promise.resolve({
          data: {
            comunicados: [
              { id: 10, titulo: 'Reunión general', cursoNombre: '1.° Secundaria A', contenido: 'Viernes 18:00', leido: false, leidoEn: null }
            ]
          }
        });
      }
      if (ruta === '/gestion/tramites') return Promise.resolve({ data: { tramites: [] } });
      if (ruta === '/gestion/docentes-horarios') {
        return Promise.resolve({ data: { docentes: [{ docente_id: 2, docente_nombre: 'Prof. Diego', descripcion: 'Lun-Vie 08:00-13:00' }] } });
      }
      if (ruta === '/gestion/mensajes') return Promise.resolve({ data: { mensajes: [] } });
      if (ruta === '/gestion/calendario') return Promise.resolve({ data: { eventos: [] } });
      throw new Error(`Ruta GET inesperada: ${ruta}`);
    });
    api.post.mockImplementation(async (ruta) => {
      if (ruta === '/comunicados/10/leer') return { data: { leidoEn: '2026-12-15T10:00:00Z' } };
      if (ruta === '/regencia/retiros-temporales') return { data: { mensaje: 'Autorización enviada.' } };
      if (ruta === '/gestion/tramites') return { data: { mensaje: 'Trámite enviado.', tramite: { id: 9, tipo: 'certificado_estudios', estado: 'solicitado', comprobante_codigo: 'IDS-009' } } };
      throw new Error(`Ruta POST inesperada: ${ruta}`);
    });
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('saluda por nombre, muestra al primer representado y permite cambiar de hijo actualizando resumen y permisos', async () => {
    const { wrapper } = await montarApoderado();

    expect(wrapper.text()).toContain('Te damos la bienvenida, Patricia Arce.');
    expect(wrapper.text()).toContain('Mateo Flores');
    expect(wrapper.text()).toContain('Autorizado para retiro escolar');

    const botonesHijos = wrapper.findAll('.familia-selector-lista button');
    await botonesHijos[1].trigger('click');
    await flushPromises();

    expect(api.get).toHaveBeenCalledWith('/portal/estudiantes/2/resumen');
    expect(wrapper.text()).toContain('Sofía Flores');
    expect(wrapper.text()).toContain('Solo consulta académica');
    wrapper.unmount();
  });

  it('permite solicitar retiro temporal solo cuando el vínculo tiene puedeRetirar=true', async () => {
    const { wrapper } = await montarApoderado('/apoderado?seccion=tramites');

    await wrapper.get('#rt-nom').setValue('Carlos Flores');
    await wrapper.get('#rt-par').setValue('Tío');
    await wrapper.get('#rt-ci').setValue('6012345');
    await wrapper.get('#rt-mot').setValue('Consulta médica');
    await wrapper.findAll('form')[1].trigger('submit');
    await flushPromises();

    expect(api.post).toHaveBeenCalledWith('/regencia/retiros-temporales', {
      estudianteId: 1,
      nombreAutorizado: 'Carlos Flores',
      parentesco: 'Tío',
      ciAutorizado: '6012345',
      motivo: 'Consulta médica'
    });

    const botonesHijos = wrapper.findAll('.familia-selector-lista button');
    await botonesHijos[1].trigger('click');
    await flushPromises();

    expect(wrapper.find('#rt-nom').exists()).toBe(false);
    expect(wrapper.text()).toContain('Solo consulta académica');
    wrapper.unmount();
  });

  it('registra constancia de lectura de comunicado en el endpoint existente', async () => {
    const { wrapper } = await montarApoderado('/apoderado?seccion=avisos');

    await wrapper.get('.dashboard-item-card button').trigger('click');
    await flushPromises();

    expect(api.post).toHaveBeenCalledWith('/comunicados/10/leer');
    expect(wrapper.text()).toContain('Viernes 18:00');
    wrapper.unmount();
  });

  it('muestra error recuperable si falla la carga de representados', async () => {
    api.get.mockRejectedValueOnce(new Error('Error de red'));
    const { wrapper } = await montarApoderado();

    expect(wrapper.get('[role="alert"]').text()).toContain('No pudimos cargar tus estudiantes vinculados');
    wrapper.unmount();
  });
});
