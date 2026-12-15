import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore, RUTAS_POR_ROL } from '../stores/authStore';
import LoginView from '../views/LoginView.vue';
import DocenteView from '../views/DocenteView.vue';
import ApoderadoView from '../views/ApoderadoView.vue';
import EstudianteView from '../views/EstudianteView.vue';
import RegenteView from '../views/RegenteView.vue';
import SecretariaView from '../views/SecretariaView.vue';
import DirectorView from '../views/DirectorView.vue';
import PublicHomeView from '../views/PublicHomeView.vue';

const routes = [
  { path: '/', name: 'inicio-publico', component: PublicHomeView, meta: { publico: true, portada: true } },
  { path: '/login', name: 'login', component: LoginView, meta: { publico: true } },
  { path: '/docente', name: 'docente', component: DocenteView, meta: { rol: 'docente' } },
  { path: '/apoderado', name: 'apoderado', component: ApoderadoView, meta: { rol: 'apoderado' } },
  { path: '/estudiante', name: 'estudiante', component: EstudianteView, meta: { rol: 'estudiante' } },
  { path: '/regente', name: 'regente', component: RegenteView, meta: { rol: 'regente' } },
  { path: '/secretaria', name: 'secretaria', component: SecretariaView, meta: { rol: 'secretaria' } },
  { path: '/director', name: 'director', component: DirectorView, meta: { rol: 'director' } },
  { path: '/:pathMatch(.*)*', redirect: '/login' }
];

const router = createRouter({
  history: createWebHistory(),
  routes
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  if (!auth.verificado) {
    await auth.cargarSesion();
  }

  if (to.meta.publico) {
    if (auth.estaAutenticado && !to.meta.portada) {
      return auth.rutaInicial;
    }
    return true;
  }

  if (!auth.estaAutenticado) {
    return '/login';
  }

  if (to.meta.rol && to.meta.rol !== auth.usuario.rol) {
    return RUTAS_POR_ROL[auth.usuario.rol] || '/login';
  }

  return true;
});

export default router;
