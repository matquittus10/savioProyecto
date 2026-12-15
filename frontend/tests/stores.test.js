import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useAuthStore } from '../src/stores/authStore';
import { useUiStore } from '../src/stores/uiStore';
import api from '../src/services/api';

vi.mock('../src/services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn()
  }
}));

describe('Stores Pinia — authStore y uiStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('authStore autentica familia sin almacenar JWT en localStorage y calcula ruta inicial', async () => {
    api.post.mockResolvedValueOnce({
      data: {
        usuario: { id: 6, nombreCompleto: 'Sra. Patricia Arce', rol: 'apoderado' }
      }
    });

    const auth = useAuthStore();
    await auth.verificarCodigoFamilia('71520101', '123456');

    expect(auth.estaAutenticado).toBe(true);
    expect(auth.rutaInicial).toBe('/apoderado');
    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('savio_token')).toBeNull();

    api.post.mockResolvedValueOnce({ data: { mensaje: 'ok' } });
    await auth.cerrarSesion();
    expect(auth.estaAutenticado).toBe(false);
  });

  it('uiStore alterna y persiste el Modo ahorro de datos (IT-06)', () => {
    const ui = useUiStore();
    expect(ui.modoAhorroDatos).toBe(false);

    ui.alternarModoAhorro();
    expect(ui.modoAhorroDatos).toBe(true);
    expect(localStorage.getItem('savio_modo_ahorro_datos')).toBe('true');
  });
});
