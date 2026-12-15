<template>
  <div class="estudiante-dashboard">
    <DashboardPageHeader
      eyebrow="Instituto Domingo Savio · Nivel Secundario"
      title="Mi espacio estudiantil"
      :user-name="nombreVisible"
      description="Consulta tu avance personal por dimensiones, tu asistencia y las actividades de tu curso. Este seguimiento es privado y sin rankings."
      :date-label="fechaHoyLabel"
    />

    <div v-if="resumen?.estudiante" class="estudiante-contexto-barra" aria-label="Datos de tu inscripción">
      <div class="estudiante-contexto-item">
        <span class="estudiante-kicker">Curso actual</span>
        <strong>{{ resumen.estudiante.cursoNombre }}</strong>
      </div>
      <div class="estudiante-contexto-item">
        <span class="estudiante-kicker">Código RUDE</span>
        <strong>{{ resumen.estudiante.rude }}</strong>
      </div>
      <div class="estudiante-contexto-nota">
        Seguimiento individual y confidencial (sin comparativas entre compañeros).
      </div>
    </div>

    <DashboardModuleNav label="Módulos del estudiante" :items="modulos" />

    <!-- SECCIÓN 1: INICIO Y RESUMEN PERSONAL -->
    <section v-if="seccionActual === 'inicio'" class="dashboard-panel" aria-labelledby="est-inicio-titulo">
      <div class="dashboard-panel-header">
        <div>
          <p class="dashboard-kicker">Tu panorama personal</p>
          <h2 id="est-inicio-titulo">Inicio</h2>
          <p>Revisa cómo vas en tus materias y qué actividades tienes próximas en tu curso.</p>
        </div>
        <button type="button" class="btn btn-primario" @click="irASeccion('notas')">
          Ver mis calificaciones
        </button>
      </div>

      <DashboardAsyncState
        v-if="estadoResumen !== 'ready'"
        :state="estadoResumen"
        loading-message="Cargando tu resumen académico personal…"
        error-title="No pudimos cargar tu resumen"
        error-message="Revisa tu conexión e inténtalo nuevamente para consultar tu avance."
        empty-title="Sin resumen disponible"
        empty-message="Aún no encontramos información académica registrada en tu cuenta."
        @retry="cargarResumen"
      />

      <template v-else>
        <div class="dashboard-metrics-grid" aria-label="Indicadores personales">
          <DashboardMetric
            label="Materias con avance"
            :value="resumen.calificaciones.length"
            context="Registradas en tu cuenta"
          />
          <DashboardMetric
            label="En proceso / apoyo (< 51)"
            :value="materiasConApoyo"
            context="Seguimiento pedagógico recuperable"
          />
          <DashboardMetric
            label="Licencias justificadas"
            :value="resumen.asistencia.licenciasMedicas.length"
            context="Registradas en Regencia o Secretaría"
          />
          <DashboardMetric
            label="Guías de estudio"
            :value="estadoGuias === 'ready' ? guias.length : '—'"
            :context="estadoGuias === 'error' ? 'No se pudieron consultar' : 'Disponibles para tu curso'"
          />
        </div>

        <div class="estudiante-inicio-grid">
          <article class="dashboard-subcard" aria-labelledby="est-proximo-titulo">
            <p class="dashboard-kicker">Lo próximo en tu curso</p>
            <h3 id="est-proximo-titulo">Próximas evaluaciones y entregas</h3>

            <DashboardAsyncState
              v-if="estadoCalendario !== 'ready'"
              :state="estadoCalendario"
              loading-message="Consultando tu calendario…"
              error-message="No se pudo cargar el calendario del curso."
              empty-title="Sin actividades próximas"
              empty-message="No hay exámenes ni entregas programadas en tu calendario por ahora."
              @retry="cargarCalendario"
            />
            <ul v-else class="dashboard-list">
              <li v-for="ev in proximosEventos" :key="ev.id" class="dashboard-list-item">
                <div class="dashboard-list-row">
                  <strong>{{ ev.titulo }}</strong>
                  <span class="badge badge-neutro">{{ etiquetaTipoEvento(ev.tipo) }}</span>
                </div>
                <p class="dashboard-meta">
                  {{ formatearFechaCorta(ev.fecha) }}
                  <span v-if="ev.materia_nombre"> · {{ ev.materia_nombre }}</span>
                </p>
                <p v-if="ev.descripcion" class="dashboard-desc">{{ ev.descripcion }}</p>
              </li>
            </ul>
            <div class="dashboard-card-footer">
              <button type="button" class="btn btn-secundario" @click="irASeccion('agenda')">
                Abrir calendario y guías
              </button>
            </div>
          </article>

          <article class="dashboard-subcard" aria-labelledby="est-accesos-titulo">
            <p class="dashboard-kicker">Accesos rápidos</p>
            <h3 id="est-accesos-titulo">¿Qué puedes consultar aquí?</h3>
            <div class="dashboard-quick-actions">
              <button type="button" class="dashboard-quick-btn" @click="irASeccion('notas')">
                <strong>Mis calificaciones</strong>
                <span>Revisa tus puntajes en Ser, Saber, Hacer, Decidir y Autoevaluación.</span>
              </button>
              <button type="button" class="dashboard-quick-btn" @click="irASeccion('agenda')">
                <strong>Guías y calendario</strong>
                <span>Descarga guías de repaso y consulta fechas de entregas.</span>
              </button>
              <button type="button" class="dashboard-quick-btn" @click="irASeccion('asistencia')">
                <strong>Asistencia y licencias</strong>
                <span>Verifica tus registros recientes y licencias médicas vigentes.</span>
              </button>
            </div>
          </article>
        </div>
      </template>
    </section>

    <!-- SECCIÓN 2: MIS NOTAS -->
    <section v-else-if="seccionActual === 'notas'" class="dashboard-panel" aria-labelledby="est-notas-titulo">
      <div class="dashboard-panel-header">
        <div>
          <p class="dashboard-kicker">Avance personal</p>
          <h2 id="est-notas-titulo">Mis calificaciones por dimensiones</h2>
          <p>Las notas parciales son formativas y recuperables. No se muestran promedios grupales ni posiciones.</p>
        </div>
      </div>

      <DashboardAsyncState
        v-if="estadoNotas !== 'ready'"
        :state="estadoNotas"
        loading-message="Cargando tus calificaciones…"
        error-message="No pudimos cargar tus calificaciones. Inténtalo nuevamente."
        empty-title="Aún no tienes calificaciones registradas"
        empty-message="Cuando tus docentes registren tus avances del trimestre, aparecerán aquí."
        @retry="cargarResumen"
      />

      <div v-else class="tabla-wrapper">
        <table>
          <caption class="visually-hidden">
            Calificaciones personales por dimensiones sobre 100 puntos
          </caption>
          <thead>
            <tr>
              <th scope="col">Materia</th>
              <th scope="col">Ser (5)</th>
              <th scope="col">Saber (45)</th>
              <th scope="col">Hacer (40)</th>
              <th scope="col">Decidir (5)</th>
              <th scope="col">Auto (5)</th>
              <th scope="col">Total</th>
              <th scope="col">Estado</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in resumen.calificaciones" :key="`${c.materiaId}-${c.trimestre}`">
              <td><strong>{{ c.materiaNombre }}</strong></td>
              <td>{{ c.ser }}</td>
              <td>{{ c.saber }}</td>
              <td>{{ c.hacer }}</td>
              <td>{{ c.decidir }}</td>
              <td>{{ c.autoevaluacion }}</td>
              <td><strong>{{ c.total }} / 100</strong></td>
              <td>
                <span class="badge" :class="c.requiereApoyo ? 'badge-ambar' : 'badge-verde'">
                  {{ c.estadoPedagogico }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- SECCIÓN 3: CALENDARIO Y GUÍAS -->
    <section v-else-if="seccionActual === 'agenda'" class="dashboard-panel" aria-labelledby="est-agenda-titulo">
      <div class="dashboard-panel-header">
        <div>
          <p class="dashboard-kicker">Organización escolar</p>
          <h2 id="est-agenda-titulo">Calendario y guías de estudio</h2>
          <p>Consulta las fechas clave de tu curso y descarga las guías de apoyo en formato liviano de texto.</p>
        </div>
      </div>

      <div class="grid-2">
        <article class="dashboard-subcard" aria-labelledby="est-cal-titulo">
          <h3 id="est-cal-titulo">Próximos exámenes y entregas</h3>
          <DashboardAsyncState
            v-if="estadoCalendario !== 'ready'"
            :state="estadoCalendario"
            loading-message="Cargando calendario del curso…"
            error-message="No se pudo cargar el calendario."
            empty-title="Sin eventos registrados"
            empty-message="Aún no hay evaluaciones o actividades cargadas para tu curso."
            @retry="cargarCalendario"
          />
          <ul v-else class="dashboard-list">
            <li v-for="ev in eventosOrdenados" :key="ev.id" class="dashboard-list-item">
              <div class="dashboard-list-row">
                <strong>{{ formatearFechaCorta(ev.fecha) }} · {{ ev.titulo }}</strong>
                <span class="badge badge-neutro">{{ etiquetaTipoEvento(ev.tipo) }}</span>
              </div>
              <p class="dashboard-meta">{{ ev.materia_nombre || 'Actividad general del curso' }}</p>
              <p v-if="ev.descripcion" class="dashboard-desc">{{ ev.descripcion }}</p>
            </li>
          </ul>
        </article>

        <article class="dashboard-subcard" aria-labelledby="est-guias-titulo">
          <h3 id="est-guias-titulo">Guías descargables de estudio</h3>
          <DashboardAsyncState
            v-if="estadoGuias !== 'ready'"
            :state="estadoGuias"
            loading-message="Cargando guías del curso…"
            error-message="No se pudieron cargar las guías disponibles."
            empty-title="Sin guías publicadas"
            empty-message="Todavía no hay guías disponibles para tu curso."
            @retry="cargarGuias"
          />
          <div v-else class="dashboard-stack">
            <div v-for="g in guias" :key="g.id" class="dashboard-item-card">
              <div class="dashboard-list-row">
                <strong>{{ g.titulo }}</strong>
                <span v-if="g.tamano_kb" class="badge badge-neutro">{{ g.tamano_kb }} KB</span>
              </div>
              <p class="dashboard-meta">{{ g.materia_nombre || 'General' }} · Archivo de texto liviano</p>
              <p v-if="g.descripcion" class="dashboard-desc">{{ g.descripcion }}</p>
              <button type="button" class="btn btn-secundario" @click="descargarGuia(g)">
                Descargar guía ({{ g.tamano_kb ? `${g.tamano_kb} KB` : 'texto' }})
              </button>
            </div>
          </div>
        </article>
      </div>
    </section>

    <!-- SECCIÓN 4: ASISTENCIA Y LICENCIAS -->
    <section v-else-if="seccionActual === 'asistencia'" class="dashboard-panel" aria-labelledby="est-asist-titulo">
      <div class="dashboard-panel-header">
        <div>
          <p class="dashboard-kicker">Control diario</p>
          <h2 id="est-asist-titulo">Asistencia y licencias médicas</h2>
          <p>Revisa tus licencias médicas justificadas y tus registros recientes de ingreso al colegio.</p>
        </div>
      </div>

      <DashboardAsyncState
        v-if="estadoResumen !== 'ready'"
        :state="estadoResumen"
        loading-message="Cargando tu historial de asistencia…"
        error-message="No se pudo cargar tu asistencia."
        empty-title="Sin información disponible"
        empty-message="No encontramos registros de asistencia todavía."
        @retry="cargarResumen"
      />

      <div v-else class="grid-2">
        <article class="dashboard-subcard" aria-labelledby="est-lic-titulo">
          <h3 id="est-lic-titulo">Mis licencias médicas justificadas</h3>
          <p v-if="resumen.asistencia.licenciasMedicas.length === 0" class="subtitulo">
            No registras licencias médicas recientes.
          </p>
          <div v-else class="dashboard-stack">
            <div v-for="l in resumen.asistencia.licenciasMedicas" :key="l.id" class="alerta alerta-ok">
              <strong>Justificada del {{ l.fechaInicio }} al {{ l.fechaFin }}</strong>
              <div>{{ l.observacion }}</div>
            </div>
          </div>
        </article>

        <article class="dashboard-subcard" aria-labelledby="est-reg-titulo">
          <h3 id="est-reg-titulo">Asistencia reciente</h3>
          <p v-if="resumen.asistencia.registrosRecientes.length === 0" class="subtitulo">
            Aún no hay registros de asistencia recientes.
          </p>
          <ul v-else class="dashboard-list">
            <li v-for="a in resumen.asistencia.registrosRecientes" :key="a.id" class="dashboard-list-item">
              <div class="dashboard-list-row">
                <strong>{{ a.fecha }} ({{ a.hora }})</strong>
                <span class="badge" :class="claseTipoAsistencia(a.tipo)">{{ etiquetaTipoAsistencia(a.tipo) }}</span>
              </div>
              <p v-if="a.faltaDosPrimerosPeriodos" class="dashboard-meta">
                Llegada posterior a las 08:00: falta registrada a los 2 primeros períodos.
              </p>
            </li>
          </ul>
        </article>
      </div>
    </section>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import api from '../services/api';
import { useAuthStore } from '../stores/authStore';
import { useUiStore } from '../stores/uiStore';
import DashboardPageHeader from '../components/dashboard/DashboardPageHeader.vue';
import DashboardModuleNav from '../components/dashboard/DashboardModuleNav.vue';
import DashboardMetric from '../components/dashboard/DashboardMetric.vue';
import DashboardAsyncState from '../components/dashboard/DashboardAsyncState.vue';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const ui = useUiStore();

const modulos = [
  { value: 'inicio', label: 'Inicio' },
  { value: 'notas', label: 'Mis notas' },
  { value: 'agenda', label: 'Calendario y guías' },
  { value: 'asistencia', label: 'Asistencia y licencias' }
];

const seccionActual = computed(() => {
  const valor = route.query.seccion;
  return modulos.some((m) => m.value === valor) ? valor : 'inicio';
});

const fechaHoyLabel = new Date().toLocaleDateString('es-BO', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric'
});

const resumen = ref(null);
const calendario = ref([]);
const guias = ref([]);

const estadoResumen = ref('loading');
const estadoCalendario = ref('loading');
const estadoGuias = ref('loading');

const nombreVisible = computed(() => resumen.value?.estudiante?.nombreCompleto || auth.usuario?.nombreCompleto || '');

const materiasConApoyo = computed(() =>
  resumen.value ? resumen.value.calificaciones.filter((c) => c.requiereApoyo).length : 0
);

const estadoNotas = computed(() => {
  if (estadoResumen.value !== 'ready') return estadoResumen.value;
  return resumen.value?.calificaciones?.length ? 'ready' : 'empty';
});

const eventosOrdenados = computed(() =>
  [...calendario.value].sort((a, b) => String(a.fecha || '').localeCompare(String(b.fecha || '')))
);

const proximosEventos = computed(() => eventosOrdenados.value.slice(0, 3));

const ETIQUETAS_EVENTO = {
  examen: 'Examen',
  entrega: 'Entrega',
  acto_civico: 'Acto cívico',
  cierre_trimestral: 'Cierre trimestral'
};

const ETIQUETAS_ASISTENCIA = {
  presente: 'Presente',
  atraso: 'Atraso',
  falta: 'Falta'
};

function etiquetaTipoEvento(tipo) {
  return ETIQUETAS_EVENTO[tipo] || tipo || 'Actividad';
}

function etiquetaTipoAsistencia(tipo) {
  return ETIQUETAS_ASISTENCIA[tipo] || tipo;
}

function claseTipoAsistencia(tipo) {
  if (tipo === 'presente') return 'badge-verde';
  return 'badge-ambar';
}

function formatearFechaCorta(fecha) {
  if (!fecha) return 'Sin fecha';
  return fecha;
}

function irASeccion(seccion) {
  router.push({ path: route.path, query: { ...route.query, seccion } });
}

async function cargarResumen() {
  estadoResumen.value = 'loading';
  try {
    const { data } = await api.get('/portal/mi-resumen');
    resumen.value = data;
    estadoResumen.value = data?.estudiante ? 'ready' : 'empty';
  } catch (err) {
    resumen.value = null;
    estadoResumen.value = 'error';
    ui.mostrarAviso(err?.response?.data?.error || 'No se pudo cargar tu resumen estudiantil.', 'error');
  }
}

async function cargarCalendario() {
  estadoCalendario.value = 'loading';
  try {
    const { data } = await api.get('/gestion/calendario');
    calendario.value = data.eventos || [];
    estadoCalendario.value = calendario.value.length ? 'ready' : 'empty';
  } catch (_err) {
    calendario.value = [];
    estadoCalendario.value = 'error';
  }
}

async function cargarGuias() {
  estadoGuias.value = 'loading';
  try {
    const { data } = await api.get('/gestion/guias');
    guias.value = data.guias || [];
    estadoGuias.value = guias.value.length ? 'ready' : 'empty';
  } catch (_err) {
    guias.value = [];
    estadoGuias.value = 'error';
  }
}

function descargarGuia(guia) {
  const contenido = guia.contenido_texto || guia.descripcion || '';
  const blob = new Blob([contenido], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = guia.archivo_nombre || `guia-${guia.id}.txt`;
  enlace.click();
  URL.revokeObjectURL(url);
  ui.mostrarAviso(`Guía «${guia.titulo}» descargada en tu dispositivo.`, 'ok');
}

onMounted(async () => {
  await Promise.allSettled([cargarResumen(), cargarCalendario(), cargarGuias()]);
});
</script>

<style scoped>
.estudiante-contexto-barra {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem 1.5rem;
  margin-bottom: 1rem;
  padding: 0.9rem 1.15rem;
  background: #fff;
  border: 1px solid var(--ids-borde);
  border-radius: 14px;
}

.estudiante-contexto-item {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.estudiante-contexto-item strong {
  color: var(--ids-verde-oscuro);
  font-size: 1rem;
}

.estudiante-kicker {
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--ids-verde);
}

.estudiante-contexto-nota {
  color: var(--ids-texto-sec);
  font-size: 0.9rem;
}

.estudiante-inicio-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 310px), 1fr));
  gap: 1rem;
  margin-top: 1.25rem;
}
</style>
