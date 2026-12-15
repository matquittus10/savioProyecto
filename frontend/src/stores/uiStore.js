import { defineStore } from 'pinia';

const CLAVE_AHORRO = 'savio_modo_ahorro_datos';

export const useUiStore = defineStore('ui', {
  state: () => ({
    modoAhorroDatos: localStorage.getItem(CLAVE_AHORRO) === 'true',
    enLinea: typeof navigator !== 'undefined' ? navigator.onLine : true,
    notificacion: null
  }),
  actions: {
    alternarModoAhorro() {
      this.modoAhorroDatos = !this.modoAhorroDatos;
      localStorage.setItem(CLAVE_AHORRO, String(this.modoAhorroDatos));
      this.mostrarAviso(
        this.modoAhorroDatos
          ? 'Modo ahorro de datos activado (solo texto ligero).'
          : 'Modo ahorro de datos desactivado.',
        'ok'
      );
    },
    actualizarConexion(estado) {
      this.enLinea = estado;
    },
    mostrarAviso(texto, tipo = 'ok') {
      this.notificacion = { texto, tipo };
      setTimeout(() => {
        if (this.notificacion && this.notificacion.texto === texto) {
          this.notificacion = null;
        }
      }, 4500);
    },
    limpiarAviso() {
      this.notificacion = null;
    }
  }
});
