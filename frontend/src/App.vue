<template>
  <div :class="{ 'modo-ahorro': ui.modoAhorroDatos }">
    <RouterView v-if="route.meta.portada" />

    <template v-else>
    <header class="topbar" role="banner">
      <div class="topbar-brand">
        <h1>Plataforma Educativa IDS</h1>
        <p>Instituto Domingo Savio · Nivel Secundario · La Paz</p>
      </div>
      <div class="topbar-actions">
        <button
          type="button"
          class="btn btn-claro-topbar"
          :aria-pressed="ui.modoAhorroDatos"
          @click="ui.alternarModoAhorro()"
        >
          {{ ui.modoAhorroDatos ? 'Ahorro de datos: ACTIVO' : 'Modo ahorro de datos' }}
        </button>

        <template v-if="auth.estaAutenticado">
          <span style="font-size: 0.9rem">
            {{ auth.usuario.nombreCompleto }} ({{ etiquetaRol(auth.usuario.rol) }})
          </span>
          <button type="button" class="btn btn-claro-topbar" @click="salir">Cerrar sesión</button>
        </template>
      </div>
    </header>

    <main class="contenedor" role="main">
      <div
        v-if="ui.notificacion"
        class="alerta toast"
        :class="ui.notificacion.tipo === 'error' ? 'alerta-error' : ui.notificacion.tipo === 'ambar' ? 'alerta-ambar' : 'alerta-ok'"
        role="status"
        aria-live="polite"
      >
        {{ ui.notificacion.texto }}
      </div>

      <router-view />

      <footer class="nota-etica" role="contentinfo">
        Plataforma complementaria al SIE (Ministerio de Educación). Datos de demostración 100 % ficticios conforme a la Ley N.° 548. Prohibidos los rankings comparativos entre estudiantes.
      </footer>
    </main>
    </template>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from './stores/authStore';
import { useUiStore } from './stores/uiStore';

const router = useRouter();
const route = useRoute();
const auth = useAuthStore();
const ui = useUiStore();

const NOMBRES_ROL = {
  docente: 'Docente',
  apoderado: 'Familia / Apoderado',
  estudiante: 'Estudiante',
  regente: 'Regencia',
  secretaria: 'Secretaría',
  director: 'Dirección General'
};

function etiquetaRol(rol) {
  return NOMBRES_ROL[rol] || rol;
}

async function salir() {
  await auth.cerrarSesion();
  ui.mostrarAviso('Sesión cerrada correctamente.', 'ok');
  router.push('/login');
}

const alConectar = () => ui.actualizarConexion(true);
const alDesconectar = () => ui.actualizarConexion(false);

onMounted(() => {
  window.addEventListener('online', alConectar);
  window.addEventListener('offline', alDesconectar);
});

onUnmounted(() => {
  window.removeEventListener('online', alConectar);
  window.removeEventListener('offline', alDesconectar);
});
</script>
