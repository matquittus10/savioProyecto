import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import LoginView from '../src/views/LoginView.vue';
import api from '../src/services/api';

const pushMock = vi.fn();

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: pushMock })
}));

vi.mock('../src/services/api', () => ({
  default: {
    post: vi.fn(),
    get: vi.fn()
  }
}));

describe('LoginView — Acceso inclusivo sin correo ni jerga OTP (RF-10, IT-01)', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it('usa lenguaje llano ("Código de 6 números enviado a tu celular") sin siglas técnicas OTP y navega a /apoderado', async () => {
    api.post
      .mockResolvedValueOnce({
        data: { mensaje: 'Enviamos un código de 6 números a tu celular registrado.', codigoDemo: '654321' }
      })
      .mockResolvedValueOnce({
        data: { usuario: { id: 8, nombreCompleto: 'Sra. Rosa María Villarroel', rol: 'apoderado' } }
      });

    const wrapper = mount(LoginView);
    expect(wrapper.text()).not.toContain('OTP');

    await wrapper.find('#id-familia').setValue('72033445');
    await wrapper.find('form').trigger('submit.prevent');
    await flushPromises();

    expect(wrapper.text()).toContain('Código de 6 números enviado a tu celular');
    expect(wrapper.text()).toContain('654321');

    await wrapper.find('form').trigger('submit.prevent');
    await flushPromises();

    expect(pushMock).toHaveBeenCalledWith('/apoderado');
  });

  it('incluye un enlace visible de «Volver al inicio» que navega a la portada pública', async () => {
    const wrapper = mount(LoginView);
    const enlace = wrapper.get('.login-back-link');
    expect(enlace.text()).toContain('Volver al inicio');

    await enlace.trigger('click');
    expect(pushMock).toHaveBeenCalledWith('/');
  });

  it('cuando la API no devuelve codigoDemo (DEMO_MOSTRAR_CODIGO=false), no muestra código en pantalla e informa con lenguaje claro', async () => {
    api.post.mockResolvedValueOnce({
      data: { mensaje: 'Enviamos un código de 6 números a tu celular registrado.', expiraEnSegundos: 300 }
    });

    const wrapper = mount(LoginView);
    await wrapper.find('#id-familia').setValue('72033445');
    await wrapper.find('form').trigger('submit.prevent');
    await flushPromises();

    expect(wrapper.find('.login-demo-code').exists()).toBe(false);
    expect(wrapper.find('#codigo-6').element.value).toBe('');
    expect(wrapper.text()).not.toContain('OTP');
    expect(wrapper.text()).toContain('esta instancia no muestra el código en pantalla');
  });
});
