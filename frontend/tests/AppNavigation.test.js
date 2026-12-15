import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import App from '../src/App.vue';
import { useAuthStore } from '../src/stores/authStore';
import api from '../src/services/api';

const { routerMock, routeMock } = vi.hoisted(() => ({
  routerMock: { replace: vi.fn() },
  routeMock: { path: '/director', meta: {} }
}));

vi.mock('vue-router', () => ({
  useRoute: () => routeMock,
  useRouter: () => routerMock
}));

vi.mock('../src/services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn()
  }
}));

const stubsRouter = {
  RouterLink: {
    props: ['to'],
    template: '<a :href="to"><slot /></a>'
  },
  RouterView: { template: '<div data-test="router-view"></div>' }
};

function montarAppConSesion(rol = 'director') {
  const pinia = createPinia();
  setActivePinia(pinia);
  const auth = useAuthStore();
  auth.usuario = { id: 101, nombreCompleto: 'Usuario de prueba', rol };
  auth.verificado = true;

  const wrapper = mount(App, {
    global: {
      plugins: [pinia],
      components: stubsRouter
    }
  });

  return { auth, wrapper };
}

describe('App — navegación global y cierre de sesión', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    routeMock.path = '/director';
    routeMock.meta = {};
  });

  it.each([
    ['docente', '/docente', 'Docente'],
    ['apoderado', '/apoderado', 'Familia / Apoderado'],
    ['estudiante', '/estudiante', 'Estudiante'],
    ['regente', '/regente', 'Regencia'],
    ['secretaria', '/secretaria', 'Secretaría'],
    ['director', '/director', 'Dirección General']
  ])('ofrece enlaces de navegación correctos para %s', (rol, rutaPanel, etiqueta) => {
    const { wrapper } = montarAppConSesion(rol);
    const enlaces = wrapper.findAll('.app-shell-link');

    expect(enlaces.map((enlace) => enlace.attributes('href'))).toEqual(['/', rutaPanel]);
    expect(wrapper.text()).toContain('Usuario de prueba');
    expect(wrapper.text()).toContain(etiqueta);

    wrapper.unmount();
  });

  it('limpia el estado local y avisa si la API no confirma el logout', async () => {
    api.post.mockRejectedValueOnce(new Error('API no disponible'));
    const { auth, wrapper } = montarAppConSesion('docente');

    await wrapper.find('.app-shell-logout').trigger('click');
    await flushPromises();

    expect(auth.estaAutenticado).toBe(false);
    expect(routerMock.replace).toHaveBeenCalledWith('/login');
    expect(wrapper.find('[role="alert"]').text()).toContain('No se pudo confirmar el cierre de sesión');
    expect(wrapper.text()).not.toContain('Sesión cerrada correctamente.');

    wrapper.unmount();
  });
});
