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

  it('avisa de la simulación, muestra el código familiar y lo verifica antes de navegar', async () => {
    api.post
      .mockResolvedValueOnce({
        data: { mensaje: 'Se generó un código de 6 números para esta cuenta.', codigoDemo: '654321' }
      })
      .mockResolvedValueOnce({
        data: { usuario: { id: 8, nombreCompleto: 'Sra. Rosa María Villarroel', rol: 'apoderado' } }
      });

    const wrapper = mount(LoginView);
    expect(wrapper.text()).not.toContain('OTP');
    expect(wrapper.text()).toContain('Demostración académica');
    expect(wrapper.text()).toContain('autenticación simulada y datos ficticios');

    await wrapper.find('#id-familia').setValue('72033445');
    await wrapper.find('form').trigger('submit.prevent');
    await flushPromises();

    expect(wrapper.text()).toContain('Código de 6 números');
    expect(wrapper.get('.login-demo-code').text()).toContain('654321');
    expect(wrapper.get('#codigo-6').element.value).toBe('654321');
    expect(pushMock).not.toHaveBeenCalled();

    await wrapper.find('form').trigger('submit.prevent');
    await flushPromises();

    expect(api.post).toHaveBeenLastCalledWith('/auth/codigo/verificar', { identificador: '72033445', codigo: '654321' });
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
      data: { mensaje: 'Se generó un código de 6 números para esta cuenta.', expiraEnSegundos: 300 }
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

  it('borra el código familiar al cambiar de modo y nunca presenta códigos de recuperación', async () => {
    api.post.mockResolvedValueOnce({ data: { codigoDemo: '654321' } })
      .mockResolvedValueOnce({ data: { codigoDemo: '123456' } });
    const wrapper = mount(LoginView);
    await wrapper.get('.login-demo-button').trigger('click');
    await flushPromises();
    expect(wrapper.get('.login-demo-code').text()).toContain('654321');
    await wrapper.get('.login-recovery-link button').trigger('click');
    await wrapper.get('#rec-id').setValue('71520101');
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(wrapper.get('#rec-codigo').element.value).toBe('');
    expect(wrapper.text()).not.toMatch(/654321|123456/);
    expect(wrapper.text()).toContain('nunca se muestra en pantalla');
    await wrapper.get('.login-recovery-link button').trigger('click');
    expect(wrapper.find('#codigo-6').exists()).toBe(false);
    expect(wrapper.find('.login-demo-code').exists()).toBe(false);
  });
});
