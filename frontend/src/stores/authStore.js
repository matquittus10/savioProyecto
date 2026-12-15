import { defineStore } from 'pinia';
import api from '../services/api';

export const RUTAS_POR_ROL = Object.freeze({
  docente: '/docente',
  apoderado: '/apoderado',
  estudiante: '/estudiante',
  regente: '/regente',
  secretaria: '/secretaria',
  director: '/director'
});

export const useAuthStore = defineStore('auth', {
  state: () => ({
    usuario: null,
    verificado: false,
    cargando: false
  }),
  getters: {
    estaAutenticado: (state) => Boolean(state.usuario),
    rutaInicial: (state) => (state.usuario ? RUTAS_POR_ROL[state.usuario.rol] || '/login' : '/login')
  },
  actions: {
    async cargarSesion() {
      this.cargando = true;
      try {
        const { data } = await api.get('/auth/me');
        this.usuario = data.usuario;
      } catch (_err) {
        this.usuario = null;
      } finally {
        this.verificado = true;
        this.cargando = false;
      }
    },
    async loginInstitucional(usuario, password) {
      const { data } = await api.post('/auth/login', { usuario, password });
      this.usuario = data.usuario;
      this.verificado = true;
      return data.usuario;
    },
    async loginSsoM365(correoInstitucional) {
      const { data } = await api.post('/auth/sso-m365', { correoInstitucional });
      this.usuario = data.usuario;
      this.verificado = true;
      return data.usuario;
    },
    async solicitarCodigoFamilia(identificador, proposito = 'login') {
      const { data } = await api.post('/auth/codigo/solicitar', { identificador, proposito });
      return data;
    },
    async verificarCodigoFamilia(identificador, codigo) {
      const { data } = await api.post('/auth/codigo/verificar', { identificador, codigo });
      this.usuario = data.usuario;
      this.verificado = true;
      return data.usuario;
    },
    async recuperarAcceso({ identificador, codigo, nuevaPassword }) {
      const { data } = await api.post('/auth/recuperar', { identificador, codigo, nuevaPassword });
      this.usuario = data.usuario;
      this.verificado = true;
      return data;
    },
    async cerrarSesion() {
      try {
        await api.post('/auth/logout');
      } finally {
        this.usuario = null;
        this.verificado = true;
      }
    }
  }
});
