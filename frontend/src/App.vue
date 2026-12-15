<template>
  <div>
    <RouterView v-if="route.meta.portada" />

    <template v-else>
      <a class="skip-link" href="#contenido-principal">Saltar al contenido principal</a>
      <header class="app-shell-header" role="banner">
        <div class="app-shell-header-inner">
          <RouterLink class="app-shell-brand" to="/" aria-label="Instituto Domingo Savio, portada pública">
            <span class="app-shell-brand-name">Instituto Domingo Savio</span>
            <span class="app-shell-brand-context">Plataforma Educativa · Nivel Secundario</span>
          </RouterLink>

          <nav class="app-shell-nav" aria-label="Navegación principal">
            <RouterLink class="app-shell-link" to="/" :aria-current="route.path === '/' ? 'page' : undefined">
              Portada pública
            </RouterLink>

            <template v-if="auth.estaAutenticado">
              <RouterLink
                class="app-shell-link"
                :to="auth.rutaInicial"
                :aria-current="route.path === auth.rutaInicial ? 'page' : undefined"
              >
                Inicio del panel
              </RouterLink>
              <div class="app-shell-user" aria-label="Sesión activa">
                <span class="app-shell-user-name">{{ auth.usuario.nombreCompleto }}</span>
                <span class="app-shell-user-role">{{ etiquetaRol(auth.usuario.rol) }}</span>
              </div>
              <button type="button" class="app-shell-logout" @click="salir">Cerrar sesión</button>
            </template>
            <RouterLink v-else class="app-shell-link app-shell-login-link" to="/login" aria-current="page">
              Ingresar
            </RouterLink>
          </nav>
        </div>
      </header>

      <main id="contenido-principal" class="contenedor app-shell-main" role="main">
        <div
          v-if="ui.notificacion"
          class="alerta toast"
          :class="ui.notificacion.tipo === 'error' ? 'alerta-error' : ui.notificacion.tipo === 'ambar' ? 'alerta-ambar' : 'alerta-ok'"
          :role="ui.notificacion.tipo === 'error' ? 'alert' : 'status'"
          aria-live="polite"
        >
          {{ ui.notificacion.texto }}
        </div>

        <RouterView />

        <footer class="nota-etica app-shell-footer" role="contentinfo">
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
  let revocacionConfirmada = true;
  try {
    await auth.cerrarSesion();
  } catch (_err) {
    revocacionConfirmada = false;
  }

  if (revocacionConfirmada) {
    ui.mostrarAviso('Sesión cerrada correctamente.', 'ok');
  } else {
    ui.mostrarAviso('No se pudo confirmar el cierre de sesión en el servidor. Inténtalo nuevamente.', 'error');
  }

  await router.replace('/login');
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
