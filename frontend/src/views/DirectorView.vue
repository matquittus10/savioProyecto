<template>
  <div class="director-dashboard">
    <DashboardPageHeader
      eyebrow="Dirección General · Instituto Domingo Savio"
      title="Panel de Dirección Institucional"
      :user-name="auth.usuario?.nombreCompleto || ''"
      description="Revisa y aprueba comunicados oficiales, consulta las constancias de lectura y acompaña el seguimiento preventivo interno del Nivel Secundario."
      :date-label="fechaHoyLabel"
    />

    <DashboardModuleNav label="Módulos de Dirección General" :items="modulos" />

    <!-- SECCIÓN 1: INICIO / RESUMEN EJECUTIVO -->
    <section v-if="seccionActual === 'inicio'" class="dashboard-panel" aria-labelledby="dir-inicio-titulo">
      <div class="dashboard-panel-header">
        <div>
          <p class="dashboard-kicker">Panorama institucional</p>
          <h2 id="dir-inicio-titulo">Inicio y pendientes</h2>
          <p>Prioriza las aprobaciones pendientes y accede a los reportes institucionales.</p>
        </div>
        <button type="button" class="btn btn-primario" @click="irASeccion('comunicados')">
          Revisar comunicados pendientes
        </button>
      </div>

      <div class="dashboard-metrics-grid" aria-label="Indicadores de Dirección General">
        <DashboardMetric
          label="Comunicados por aprobar"
          :value="valorMetrica(estadoComunicados, pendientes.length)"
          :context="estadoComunicados === 'error' ? 'Error al consultar' : 'Esperando revisión de Dirección'"
        />
        <DashboardMetric
          label="Comunicados publicados"
          :value="valorMetrica(estadoComunicados, publicados.length)"
          :context="estadoComunicados === 'error' ? 'Error al consultar' : 'Disponibles para constancia de lectura'"
        />
        <DashboardMetric
          label="Seguimiento preventivo (< 51)"
          :value="valorMetrica(estadoRiesgo, riesgo.length)"
          :context="estadoRiesgo === 'error' ? 'Error al consultar' : `Trimestre ${trimestreRiesgo} · uso interno`"
        />
      </div>

      <div class="director-inicio-grid">
        <article class="dashboard-subcard" aria-labelledby="dir-cola-titulo">
          <p class="dashboard-kicker">Acción prioritaria</p>
          <h3 id="dir-cola-titulo">Comunicados en espera de aprobación</h3>
          <DashboardAsyncState
            v-if="estadoComunicados === 'loading' || estadoComunicados === 'error'"
            :state="estadoComunicados"
            loading-message="Consultando comunicados…"
            error-message="No se pudo consultar la bandeja de comunicados."
            @retry="cargarComunicados"
          />
          <p v-else-if="pendientes.length === 0" class="subtitulo">
            No hay comunicados pendientes de aprobación en este momento.
          </p>
          <ul v-else class="dashboard-list">
            <li v-for="c in pendientes.slice(0, 4)" :key="c.id" class="dashboard-list-item">
              <div class="dashboard-list-row">
                <strong>{{ c.titulo }}</strong>
                <span class="badge badge-ambar">Pendiente</span>
              </div>
              <p class="dashboard-meta">Para: {{ c.cursoNombre }} · Redactado por {{ c.creadorNombre }}</p>
            </li>
          </ul>
          <div class="dashboard-card-footer">
            <button type="button" class="btn btn-secundario" @click="irASeccion('comunicados')">
              Ir a bandeja de aprobación
            </button>
          </div>
        </article>

        <article class="dashboard-subcard" aria-labelledby="dir-accesos-titulo">
          <p class="dashboard-kicker">Accesos organizados</p>
          <h3 id="dir-accesos-titulo">Módulos de gestión directiva</h3>
          <div class="dashboard-quick-actions">
            <button type="button" class="dashboard-quick-btn" @click="irASeccion('comunicados')">
              <strong>Bandeja de aprobación</strong>
              <span>Aprueba y publica comunicados o devuélvelos a Secretaría con observaciones.</span>
            </button>
            <button type="button" class="dashboard-quick-btn" @click="irASeccion('reportes')">
              <strong>Reportes de constancia de lectura</strong>
              <span>Verifica el alcance y las confirmaciones registradas por comunicado publicado.</span>
            </button>
            <button type="button" class="dashboard-quick-btn" @click="irASeccion('riesgo')">
              <strong>Seguimiento preventivo (&lt; 51)</strong>
              <span>Consulta interna no pública para coordinar apoyo pedagógico oportuno.</span>
            </button>
          </div>
        </article>
      </div>
    </section>

    <!-- SECCIÓN 2: REVISAR COMUNICADOS (RF-03) -->
    <section v-else-if="seccionActual === 'comunicados'" class="dashboard-panel" aria-labelledby="dir-com-titulo">
      <div class="dashboard-panel-header">
        <div>
          <p class="dashboard-kicker">Revisión editorial</p>
          <h2 id="dir-com-titulo">Bandeja de aprobación de Dirección</h2>
          <p>Aprueba comunicados para su publicación inmediata o devuélvelos con observaciones a Secretaría.</p>
        </div>
      </div>

      <DashboardAsyncState
        v-if="estadoPendientes !== 'ready'"
        :state="estadoPendientes"
        loading-message="Cargando comunicados pendientes…"
        error-message="No se pudo cargar la bandeja de aprobación."
        empty-title="Sin comunicados pendientes"
        empty-message="No hay comunicados pendientes de aprobación en este momento."
        @retry="cargarComunicados"
      />

      <div v-else class="dashboard-stack">
        <article v-for="c in pendientes" :key="c.id" class="dashboard-item-card">
          <div class="dashboard-list-row">
            <strong>{{ c.titulo }}</strong>
            <span class="badge badge-ambar">Pendiente de aprobación</span>
          </div>
          <p class="dashboard-meta">Para: {{ c.cursoNombre }} · Redactado por {{ c.creadorNombre }}</p>
          <p class="dashboard-desc">{{ c.contenido }}</p>

          <div class="campo">
            <label :for="`com-${c.id}`">Comentario (obligatorio solo si se devuelve)</label>
            <input :id="`com-${c.id}`" v-model="comentarios[c.id]" placeholder="Observación para Secretaría…" />
          </div>

          <div class="fila-acciones">
            <button
              type="button"
              class="btn btn-primario"
              :disabled="revisandoId === c.id"
              @click="revisar(c.id, 'aprobar')"
            >
              {{ revisandoId === c.id ? 'Procesando…' : 'Aprobar y publicar' }}
            </button>
            <button
              type="button"
              class="btn btn-secundario"
              :disabled="revisandoId === c.id"
              @click="revisar(c.id, 'devolver')"
            >
              Devolver con comentario
            </button>
          </div>
        </article>
      </div>
    </section>

    <!-- SECCIÓN 3: REPORTES DE CONSTANCIA DE LECTURA (RF-03) -->
    <section v-else-if="seccionActual === 'reportes'" class="dashboard-panel" aria-labelledby="dir-rep-titulo">
      <div class="dashboard-panel-header">
        <div>
          <p class="dashboard-kicker">Trazabilidad de comunicación</p>
          <h2 id="dir-rep-titulo">Reportes de constancia de lectura</h2>
          <p>Selecciona un comunicado publicado para inspeccionar el detalle de confirmaciones registradas.</p>
        </div>
      </div>

      <div class="grid-2">
        <article class="dashboard-subcard" aria-labelledby="dir-pub-titulo">
          <h3 id="dir-pub-titulo">Comunicados publicados</h3>
          <DashboardAsyncState
            v-if="estadoPublicados !== 'ready'"
            :state="estadoPublicados"
            loading-message="Cargando comunicados publicados…"
            error-message="No se pudieron cargar los comunicados publicados."
            empty-title="Sin comunicados publicados"
            empty-message="Aún no hay comunicados publicados para consultar constancias."
            @retry="cargarComunicados"
          />
          <div v-else class="dashboard-stack">
            <article v-for="c in publicados" :key="c.id" class="dashboard-item-card">
              <div class="dashboard-list-row">
                <strong>{{ c.titulo }}</strong>
                <span v-if="c.esUrgentePreaprobado" class="badge badge-ambar">Urgente preaprobado</span>
              </div>
              <p class="dashboard-meta">{{ c.cursoNombre }}</p>
              <button
                type="button"
                class="btn"
                :class="comunicadoReporteId === c.id ? 'btn-primario' : 'btn-suave'"
                :aria-pressed="comunicadoReporteId === c.id"
                @click="verReporte(c.id)"
              >
                Ver constancia de lectura
              </button>
            </article>
          </div>
        </article>

        <article class="dashboard-subcard" aria-labelledby="dir-det-rep-titulo">
          <h3 id="dir-det-rep-titulo">Detalle de constancia de lectura</h3>
          <p v-if="estadoReporte === 'idle'" class="subtitulo">
            Selecciona un comunicado publicado para ver el alcance y las confirmaciones registradas.
          </p>
          <DashboardAsyncState
            v-else-if="estadoReporte !== 'ready'"
            :state="estadoReporte"
            loading-message="Consultando constancia de lectura…"
            error-message="No se pudo cargar el reporte de lectura de este comunicado."
            empty-title="Sin destinatarios registrados"
            empty-message="No se encontraron destinatarios asociados a este comunicado."
            @retry="reintentarReporte"
          />
          <div v-else-if="reporteActivo">
            <div class="director-reporte-resumen">
              <DashboardMetric
                label="Confirmaciones registradas"
                :value="`${reporteActivo.porcentajeLectura} %`"
                :context="`${reporteActivo.totalLeidos} de ${reporteActivo.totalObjetivo} destinatarios confirmaron lectura`"
              />
            </div>
            <div class="tabla-wrapper">
              <table>
                <caption class="visually-hidden">
                  Detalle de constancia de lectura del comunicado seleccionado
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Familia / Apoderado</th>
                    <th scope="col">Estado</th>
                    <th scope="col">Fecha y hora exacta</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="f in reporteActivo.detalleFamilias" :key="f.apoderadoId">
                    <td>{{ f.nombreCompleto }}</td>
                    <td>
                      <span class="badge" :class="f.leido ? 'badge-verde' : 'badge-ambar'">
                        {{ f.leido ? 'Leído' : 'Pendiente' }}
                      </span>
                    </td>
                    <td>{{ f.leidoEn ? new Date(f.leidoEn).toLocaleString('es-BO') : '—' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </article>
      </div>
    </section>

    <!-- SECCIÓN 4: SEGUIMIENTO PREVENTIVO < 51 -->
    <section v-else-if="seccionActual === 'riesgo'" class="dashboard-panel" aria-labelledby="dir-riesgo-titulo">
      <div class="dashboard-panel-header">
        <div>
          <p class="dashboard-kicker">Seguimiento interno (sin rankings)</p>
          <h2 id="dir-riesgo-titulo">Alerta temprana de rezago escolar (&lt; 51 puntos)</h2>
          <p>Vista institucional reservada para coordinación preventiva con docentes y familias. Nunca es pública ni comparativa.</p>
        </div>
        <div class="campo director-filtro-trimestre">
          <label for="dir-trim">Trimestre</label>
          <select id="dir-trim" v-model.number="trimestreRiesgo" @change="cargarRiesgo">
            <option :value="1">1.° Trimestre</option>
            <option :value="2">2.° Trimestre</option>
            <option :value="3">3.° Trimestre</option>
          </select>
        </div>
      </div>

      <DashboardAsyncState
        v-if="estadoRiesgo !== 'ready'"
        :state="estadoRiesgo"
        loading-message="Cargando seguimiento preventivo…"
        error-message="No se pudo consultar la lista de seguimiento preventivo."
        empty-title="Sin alertas en este trimestre"
        empty-message="No se registran calificaciones menores a 51 puntos en el trimestre seleccionado."
        @retry="cargarRiesgo"
      />

      <div v-else class="tabla-wrapper">
        <table>
          <caption class="visually-hidden">
            Estudiantes en seguimiento preventivo con calificación acumulada menor a 51 puntos
          </caption>
          <thead>
            <tr>
              <th scope="col">Estudiante</th>
              <th scope="col">Curso</th>
              <th scope="col">Materia</th>
              <th scope="col">Total acumulado</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(e, idx) in riesgo" :key="`${e.nombreCompleto}-${e.materiaNombre}-${idx}`">
              <td><strong>{{ e.nombreCompleto }}</strong></td>
              <td>{{ e.cursoNombre }}</td>
              <td>{{ e.materiaNombre }}</td>
              <td><span class="badge badge-ambar">{{ e.total }} / 100</span></td>
            </tr>
          </tbody>
        </table>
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

const fechaHoyLabel = new Date().toLocaleDateString('es-BO', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric'
});

const comunicados = ref([]);
const comentarios = ref({});
const reporteActivo = ref(null);
const comunicadoReporteId = ref(null);
const riesgo = ref([]);
const trimestreRiesgo = ref(1);

const estadoComunicados = ref('loading');
const estadoRiesgo = ref('loading');
const estadoReporte = ref('idle');
const revisandoId = ref(null);

const pendientes = computed(() => comunicados.value.filter((c) => c.estado === 'pendiente_aprobacion'));
const publicados = computed(() => comunicados.value.filter((c) => c.estado === 'publicado'));

const estadoPendientes = computed(() => {
  if (estadoComunicados.value === 'loading' || estadoComunicados.value === 'error') return estadoComunicados.value;
  return pendientes.value.length ? 'ready' : 'empty';
});

const estadoPublicados = computed(() => {
  if (estadoComunicados.value === 'loading' || estadoComunicados.value === 'error') return estadoComunicados.value;
  return publicados.value.length ? 'ready' : 'empty';
});

const modulos = computed(() => [
  { value: 'inicio', label: 'Inicio' },
  {
    value: 'comunicados',
    label: pendientes.value.length > 0 ? `Revisar comunicados (${pendientes.value.length})` : 'Revisar comunicados',
    ariaLabel: `Revisar comunicados, ${pendientes.value.length} pendientes`
  },
  { value: 'reportes', label: 'Constancia de lectura' },
  { value: 'riesgo', label: 'Seguimiento (< 51)' }
]);

const seccionActual = computed(() => {
  const valor = route.query.seccion;
  return modulos.value.some((m) => m.value === valor) ? valor : 'inicio';
});

function valorMetrica(estado, cantidad) {
  if (estado === 'loading' || estado === 'error') return '—';
  return cantidad;
}

function irASeccion(seccion) {
  router.push({ path: route.path, query: { ...route.query, seccion } });
}

async function cargarComunicados() {
  estadoComunicados.value = 'loading';
  try {
    const { data } = await api.get('/comunicados');
    comunicados.value = data.comunicados || [];
    estadoComunicados.value = comunicados.value.length ? 'ready' : 'empty';
  } catch (err) {
    comunicados.value = [];
    estadoComunicados.value = 'error';
    ui.mostrarAviso(err?.response?.data?.error || 'No se pudieron cargar los comunicados.', 'error');
  }
}

async function cargarRiesgo() {
  estadoRiesgo.value = 'loading';
  try {
    const { data } = await api.get('/academico/riesgo', { params: { trimestre: trimestreRiesgo.value } });
    riesgo.value = data.estudiantes || [];
    estadoRiesgo.value = riesgo.value.length ? 'ready' : 'empty';
  } catch (_err) {
    riesgo.value = [];
    estadoRiesgo.value = 'error';
  }
}

async function revisar(id, accion) {
  revisandoId.value = id;
  try {
    const { data } = await api.patch(`/comunicados/${id}/revision`, {
      accion,
      comentario: comentarios.value[id] || ''
    });
    ui.mostrarAviso(data.mensaje || 'Revisión registrada.', 'ok');
    delete comentarios.value[id];
    await cargarComunicados();
  } catch (err) {
    ui.mostrarAviso(err?.response?.data?.error || 'No se pudo procesar la revisión.', 'error');
  } finally {
    revisandoId.value = null;
  }
}

async function verReporte(id) {
  comunicadoReporteId.value = id;
  estadoReporte.value = 'loading';
  reporteActivo.value = null;
  try {
    const { data } = await api.get(`/comunicados/${id}/reporte-lectura`);
    reporteActivo.value = data;
    estadoReporte.value = data ? 'ready' : 'empty';
  } catch (err) {
    reporteActivo.value = null;
    estadoReporte.value = 'error';
    ui.mostrarAviso(err?.response?.data?.error || 'No se pudo cargar el reporte de lectura.', 'error');
  }
}

function reintentarReporte() {
  if (comunicadoReporteId.value) {
    verReporte(comunicadoReporteId.value);
  }
}

onMounted(async () => {
  await Promise.allSettled([cargarComunicados(), cargarRiesgo()]);
});
</script>

<style scoped>
.director-inicio-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 310px), 1fr));
  gap: 1rem;
  margin-top: 1.25rem;
}

.director-reporte-resumen {
  margin-bottom: 1rem;
}

.director-filtro-trimestre {
  min-width: 190px;
  margin-bottom: 0;
}
</style>
