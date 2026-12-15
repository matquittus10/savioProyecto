import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter, RouterView } from 'vue-router';
import SecretariaView from '../src/views/SecretariaView.vue';
import api from '../src/services/api';
import { useAuthStore } from '../src/stores/authStore';

vi.mock('../src/services/api', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() }
}));

const tramitesPrueba = [
  {
    id: 1,
    tipo: 'certificado_estudios',
    estado: 'solicitado',
    estudiante_nombre: 'Mateo Flores',
    curso_nombre: '1.° Secundaria A',
    apoderado_nombre: 'Patricia Arce',
    comprobante_codigo: 'TRM-001',
    detalle: 'Para seguro'
  }
];

const contactosPrueba = [
  {
    id: 4,
    apoderado_nombre: 'Patricia Arce',
    estudiante_nombre: 'Mateo Flores',
    telefono_anterior: '71520101',
    telefono_nuevo: '71529999',
    estado: 'pendiente_validacion'
  }
];

const retirosPrueba = [
  {
    id: 7,
    estudiante_nombre: 'Mateo Flores',
    nombre_autorizado: 'Carlos Flores',
    ci_autorizado: '6012345',
    solicitante_nombre: 'Patricia Arce',
    motivo: 'Médico',
    estado: 'pendiente_validacion'
  }
];

async function montarSecretaria(path = '/secretaria') {
  const pinia = createPinia();
  setActivePinia(pinia);
  const auth = useAuthStore();
  auth.usuario = { id: 4, nombreCompleto: 'Carmen Valdez', rol: 'secretaria' };
  auth.verificado = true;

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/secretaria', component: SecretariaView }]
  });
  await router.push(path);
  await router.isReady();

  const wrapper = mount(RouterView, { attachTo: document.body, global: { plugins: [pinia, router] } });
  await flushPromises();
  return { wrapper, router };
}

describe('SecretariaView — bienvenida, resumen de pendientes y contratos operativos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockImplementation((ruta) => {
      if (ruta === '/academico/cursos') return Promise.resolve({ data: { cursos: [{ id: 1, nombre: '1.° Secundaria A' }] } });
      if (ruta === '/gestion/tramites') return Promise.resolve({ data: { tramites: tramitesPrueba } });
      if (ruta === '/regencia/cambios-contacto') return Promise.resolve({ data: { solicitudes: contactosPrueba } });
      if (ruta === '/regencia/retiros-temporales') return Promise.resolve({ data: { solicitudes: retirosPrueba } });
      if (ruta === '/academico/riesgo') {
        return Promise.resolve({
          data: {
            estudiantes: [{ rude: '80730001', nombreCompleto: 'Mateo Flores', cursoNombre: '1.° Secundaria A', materiaNombre: 'Matemática', total: 45, recuperacionPedagogica: false }]
          }
        });
      }
      throw new Error(`Ruta GET inesperada: ${ruta}`);
    });
    api.patch.mockResolvedValue({ data: { mensaje: 'Actualizado correctamente.' } });
    api.post.mockResolvedValue({ data: { mensaje: 'Comunicado registrado.' } });
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('abre en Inicio con bienvenida y resumen de trámites y validaciones pendientes (sin aterrizar en SIE)', async () => {
    const { wrapper } = await montarSecretaria();

    expect(wrapper.text()).toContain('Te damos la bienvenida, Carmen Valdez.');
    expect(wrapper.text()).toContain('Inicio y pendientes');
    expect(wrapper.text()).toContain('Trámites por atender');
    expect(wrapper.text()).toContain('Certificado de estudios — Mateo Flores');
    expect(wrapper.text()).not.toContain('Descargar centralizador CSV para SIE');
    wrapper.unmount();
  });

  it('actualiza estado de trámites y valida contactos y retiros conservando endpoints', async () => {
    const { wrapper } = await montarSecretaria('/secretaria?seccion=tramites');
    const botonesTramite = wrapper.findAll('.dashboard-item-card button');
    await botonesTramite[1].trigger('click');
    await flushPromises();

    expect(api.patch).toHaveBeenCalledWith('/gestion/tramites/1', expect.objectContaining({ estado: 'listo_retiro' }));

    await wrapper.get('a[href*="seccion=validaciones"]').trigger('click');
    await flushPromises();

    const botonesVal = wrapper.findAll('.dashboard-item-card button');
    await botonesVal[0].trigger('click');
    await flushPromises();
    expect(api.patch).toHaveBeenCalledWith('/regencia/cambios-contacto/4', { estado: 'aprobado' });

    await botonesVal[2].trigger('click');
    await flushPromises();
    expect(api.patch).toHaveBeenCalledWith('/regencia/retiros-temporales/7', { estado: 'aprobado' });
    wrapper.unmount();
  });

  it('envía comunicados oficiales y consulta riesgo en sección SIE', async () => {
    const { wrapper } = await montarSecretaria('/secretaria?seccion=comunicados');
    await wrapper.get('#c-tit').setValue('Aviso trimestral');
    await wrapper.get('#c-cont').setValue('Recordatorio de fechas.');
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(api.post).toHaveBeenCalledWith('/comunicados', {
      titulo: 'Aviso trimestral',
      contenido: 'Recordatorio de fechas.',
      cursoId: null,
      esUrgentePreaprobado: false,
      enviarAAprobacion: true
    });

    await wrapper.get('a[href*="seccion=sie"]').trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('Descargar centralizador CSV para SIE (sin retirados)');
    expect(wrapper.text()).toContain('45 / 100');
    wrapper.unmount();
  });

  it('indica error en una fuente sin romper las demás métricas del resumen', async () => {
    api.get.mockImplementation((ruta) => {
      if (ruta === '/academico/cursos') return Promise.resolve({ data: { cursos: [] } });
      if (ruta === '/gestion/tramites') return Promise.resolve({ data: { tramites: tramitesPrueba } });
      if (ruta === '/regencia/cambios-contacto') return Promise.reject(new Error('Fallo temporal'));
      if (ruta === '/regencia/retiros-temporales') return Promise.resolve({ data: { solicitudes: [] } });
      if (ruta === '/academico/riesgo') return Promise.resolve({ data: { estudiantes: [] } });
      throw new Error(`Ruta GET inesperada: ${ruta}`);
    });

    const { wrapper } = await montarSecretaria();
    expect(wrapper.text()).toContain('Error al consultar');
    expect(wrapper.text()).toContain('Certificado de estudios — Mateo Flores');
    wrapper.unmount();
  });
});
