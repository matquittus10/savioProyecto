<template>
  <div class="secretaria-dashboard">
    <DashboardPageHeader
      eyebrow="Secretaría Académica · Instituto Domingo Savio"
      title="Gestión administrativa y ventanilla digital"
      :user-name="auth.usuario?.nombreCompleto || ''"
      description="Atiende solicitudes de trámites, valida cambios de contacto y retiros temporales, redacta comunicados oficiales y prepara el cierre SIE."
      :date-label="fechaHoyLabel"
    />

    <DashboardModuleNav label="Módulos de Secretaría Académica" :items="modulos" />

    <!-- SECCIÓN 1: INICIO / RESUMEN DE TAREAS -->
    <section v-if="seccionActual === 'inicio'" class="dashboard-panel" aria-labelledby="sec-inicio-titulo">
      <div class="dashboard-panel-header">
        <div>
          <p class="dashboard-kicker">Resumen de jornada</p>
          <h2 id="sec-inicio-titulo">Inicio y pendientes</h2>
          <p>Prioriza las solicitudes que requieren respuesta hoy y accede directamente a cada bandeja.</p>
        </div>
        <button type="button" class="btn btn-primario" @click="irASeccion('tramites')">
          Atender bandeja de trámites
        </button>
      </div>

      <div class="dashboard-metrics-grid" aria-label="Resumen de pendientes de Secretaría">
        <DashboardMetric
          label="Trámites por atender"
          :value="valorMetrica(estadoTramites, tramitesPendientes.length)"
          :context="estadoTramites === 'error' ? 'Error al consultar' : 'Solicitados o en proceso'"
        />
        <DashboardMetric
          label="Cambios de teléfono"
          :value="valorMetrica(estadoContactos, contactosPendientes.length)"
          :context="estadoContactos === 'error' ? 'Error al consultar' : 'Pendientes de validación'"
        />
        <DashboardMetric
          label="Retiros temporales hoy"
          :value="valorMetrica(estadoRetiros, retirosPendientes.length)"
          :context="estadoRetiros === 'error' ? 'Error al consultar' : 'Pendientes de validación'"
        />
        <DashboardMetric
          label="Seguimiento (< 51)"
          :value="valorMetrica(estadoRiesgo, estudiantesRiesgo.length)"
          :context="estadoRiesgo === 'error' ? 'Error al consultar' : `Trimestre ${trimestreSie} · filtro interno`"
        />
      </div>

      <div class="secretaria-inicio-grid">
        <article class="dashboard-subcard" aria-labelledby="sec-pendientes-titulo">
          <p class="dashboard-kicker">Prioridad operativa</p>
          <h3 id="sec-pendientes-titulo">Trámites recientes por gestionar</h3>
          <DashboardAsyncState
            v-if="estadoTramites === 'loading' || estadoTramites === 'error'"
            :state="estadoTramites"
            loading-message="Consultando trámites escolares…"
            error-message="No se pudo consultar la bandeja de trámites."
            @retry="cargarTramites"
          />
          <p v-else-if="tramitesPendientes.length === 0" class="subtitulo">
            No hay trámites pendientes de atención en este momento.
          </p>
          <ul v-else class="dashboard-list">
            <li v-for="t in tramitesPendientes.slice(0, 4)" :key="t.id" class="dashboard-list-item">
              <div class="dashboard-list-row">
                <strong>{{ etiquetaTipoTramite(t.tipo) }} — {{ t.estudiante_nombre }}</strong>
                <span class="badge badge-ambar">{{ etiquetaEstadoTramite(t.estado) }}</span>
              </div>
              <p class="dashboard-meta">{{ t.curso_nombre }} · Solicitante: {{ t.apoderado_nombre }}</p>
            </li>
          </ul>
          <div class="dashboard-card-footer">
            <button type="button" class="btn btn-secundario" @click="irASeccion('tramites')">
              Ver todos los trámites
            </button>
          </div>
        </article>

        <article class="dashboard-subcard" aria-labelledby="sec-accesos-titulo">
          <p class="dashboard-kicker">Accesos directos</p>
          <h3 id="sec-accesos-titulo">Tareas frecuentes</h3>
          <div class="dashboard-quick-actions">
            <button type="button" class="dashboard-quick-btn" @click="irASeccion('validaciones')">
              <strong>Validar contactos y retiros</strong>
              <span>
                {{
                  totalValidacionesPendientes > 0
                    ? `${totalValidacionesPendientes} solicitud(es) esperando confirmación.`
                    : 'Revisa cambios de celular y permisos temporales del día.'
                }}
              </span>
            </button>
            <button type="button" class="dashboard-quick-btn" @click="irASeccion('comunicados')">
              <strong>Redactar comunicado oficial</strong>
              <span>Envía borradores a Dirección o publica avisos urgentes preaprobados.</span>
            </button>
            <button type="button" class="dashboard-quick-btn" @click="irASeccion('sie')">
              <strong>Exportar centralizador SIE y riesgo &lt; 51</strong>
              <span>Genera el consolidado limpio excluyendo estudiantes retirados.</span>
            </button>
          </div>
        </article>
      </div>
    </section>

    <!-- SECCIÓN 2: BANDEJA DE TRÁMITES (RF-05) -->
    <section v-else-if="seccionActual === 'tramites'" class="dashboard-panel" aria-labelledby="sec-tramites-titulo">
      <div class="dashboard-panel-header">
        <div>
          <p class="dashboard-kicker">Ventanilla digital</p>
          <h2 id="sec-tramites-titulo">Bandeja de trámites escolares</h2>
          <p>Actualiza el avance de cada solicitud para notificar de inmediato a la familia.</p>
        </div>
        <div class="fila-acciones" role="group" aria-label="Filtrar trámites por estado">
          <button
            type="button"
            class="btn"
            :class="filtroTramites === 'pendientes' ? 'btn-primario' : 'btn-suave'"
            :aria-pressed="filtroTramites === 'pendientes'"
            @click="filtroTramites = 'pendientes'"
          >
            Pendientes ({{ tramitesPendientes.length }})
          </button>
          <button
            type="button"
            class="btn"
            :class="filtroTramites === 'todos' ? 'btn-primario' : 'btn-suave'"
            :aria-pressed="filtroTramites === 'todos'"
            @click="filtroTramites = 'todos'"
          >
            Todos ({{ tramites.length }})
          </button>
        </div>
      </div>

      <DashboardAsyncState
        v-if="estadoTramites !== 'ready'"
        :state="estadoTramites"
        loading-message="Cargando bandeja de trámites…"
        error-message="No se pudo cargar la bandeja de trámites."
        empty-title="No hay trámites registrados"
        empty-message="Cuando las familias soliciten certificados o constancias, aparecerán aquí."
        @retry="cargarTramites"
      />

      <p v-else-if="tramitesFiltrados.length === 0" class="subtitulo">
        No hay trámites en la vista seleccionada.
      </p>

      <div v-else class="dashboard-stack">
        <article v-for="t in tramitesFiltrados" :key="t.id" class="dashboard-item-card">
          <div class="dashboard-list-row">
            <strong>{{ etiquetaTipoTramite(t.tipo) }} — {{ t.estudiante_nombre }} ({{ t.curso_nombre }})</strong>
            <span class="badge" :class="claseEstadoTramite(t.estado)">{{ etiquetaEstadoTramite(t.estado) }}</span>
          </div>
          <p class="dashboard-meta">Solicitante: {{ t.apoderado_nombre }} · Código: {{ t.comprobante_codigo }}</p>
          <p v-if="t.detalle" class="dashboard-desc">{{ t.detalle }}</p>
          <div class="fila-acciones" style="margin-top: 0.65rem">
            <button
              type="button"
              class="btn btn-suave"
              :disabled="actualizandoTramiteId === t.id"
              @click="cambiarEstadoTramite(t.id, 'en_proceso')"
            >
              En proceso
            </button>
            <button
              type="button"
              class="btn btn-primario"
              :disabled="actualizandoTramiteId === t.id"
              @click="cambiarEstadoTramite(t.id, 'listo_retiro')"
            >
              Listo para retiro
            </button>
            <button
              type="button"
              class="btn btn-secundario"
              :disabled="actualizandoTramiteId === t.id"
              @click="cambiarEstadoTramite(t.id, 'entregado_pdf')"
            >
              Entregado en PDF
            </button>
          </div>
        </article>
      </div>
    </section>

    <!-- SECCIÓN 3: VALIDACIONES (RF-08, IT-04) -->
    <section v-else-if="seccionActual === 'validaciones'" class="dashboard-panel" aria-labelledby="sec-val-titulo">
      <div class="dashboard-panel-header">
        <div>
          <p class="dashboard-kicker">Control de identidad y seguridad</p>
          <h2 id="sec-val-titulo">Validar contactos y retiros temporales</h2>
          <p>Aprueba o rechaza cambios de celular familiar y autorizaciones de retiro válidas únicamente por hoy.</p>
        </div>
      </div>

      <div class="grid-2">
        <article class="dashboard-subcard" aria-labelledby="sec-tel-titulo">
          <h3 id="sec-tel-titulo">Solicitudes de cambio de teléfono</h3>
          <DashboardAsyncState
            v-if="estadoContactos !== 'ready'"
            :state="estadoContactos"
            loading-message="Cargando solicitudes de teléfono…"
            error-message="No se pudieron cargar las solicitudes de cambio de teléfono."
            empty-title="Sin solicitudes registradas"
            empty-message="No hay cambios de teléfono pendientes ni históricos."
            @retry="cargarContactos"
          />
          <div v-else class="dashboard-stack">
            <article v-for="c in cambiosContacto" :key="c.id" class="dashboard-item-card">
              <div class="dashboard-list-row">
                <strong>{{ c.apoderado_nombre }}</strong>
                <span class="badge" :class="claseEstadoValidacion(c.estado)">{{ etiquetaEstadoValidacion(c.estado) }}</span>
              </div>
              <p class="dashboard-meta">Estudiante: {{ c.estudiante_nombre }}</p>
              <p class="dashboard-desc">
                De <code>{{ c.telefono_anterior }}</code> a <strong>{{ c.telefono_nuevo }}</strong>
              </p>
              <div v-if="c.estado === 'pendiente_validacion'" class="fila-acciones" style="margin-top: 0.5rem">
                <button
                  type="button"
                  class="btn btn-primario"
                  :disabled="validandoContactoId === c.id"
                  @click="validarContacto(c.id, 'aprobado')"
                >
                  Aprobar
                </button>
                <button
                  type="button"
                  class="btn btn-secundario"
                  :disabled="validandoContactoId === c.id"
                  @click="validarContacto(c.id, 'rechazado')"
                >
                  Rechazar
                </button>
              </div>
            </article>
          </div>
        </article>

        <article class="dashboard-subcard" aria-labelledby="sec-ret-titulo">
          <h3 id="sec-ret-titulo">Autorizaciones temporales de retiro (hoy)</h3>
          <DashboardAsyncState
            v-if="estadoRetiros !== 'ready'"
            :state="estadoRetiros"
            loading-message="Cargando autorizaciones temporales…"
            error-message="No se pudieron cargar las autorizaciones de retiro temporal."
            empty-title="Sin autorizaciones registradas"
            empty-message="No hay solicitudes temporales de retiro para hoy."
            @retry="cargarRetiros"
          />
          <div v-else class="dashboard-stack">
            <article v-for="r in retirosTemp" :key="r.id" class="dashboard-item-card">
              <div class="dashboard-list-row">
                <strong>{{ r.estudiante_nombre }}</strong>
                <span class="badge" :class="claseEstadoValidacion(r.estado)">{{ etiquetaEstadoValidacion(r.estado) }}</span>
              </div>
              <p class="dashboard-desc">
                Retira: <strong>{{ r.nombre_autorizado }}</strong> (CI {{ r.ci_autorizado }})
              </p>
              <p class="dashboard-meta">Solicitado por: {{ r.solicitante_nombre }} · Motivo: {{ r.motivo }}</p>
              <div v-if="r.estado === 'pendiente_validacion'" class="fila-acciones" style="margin-top: 0.5rem">
                <button
                  type="button"
                  class="btn btn-primario"
                  :disabled="validandoRetiroId === r.id"
                  @click="validarRetiro(r.id, 'aprobado')"
                >
                  Aprobar y avisar a Regencia
                </button>
                <button
                  type="button"
                  class="btn btn-secundario"
                  :disabled="validandoRetiroId === r.id"
                  @click="validarRetiro(r.id, 'rechazado')"
                >
                  Rechazar
                </button>
              </div>
            </article>
          </div>
        </article>
      </div>
    </section>

    <!-- SECCIÓN 4: REDACTAR COMUNICADOS (RF-03) -->
    <section v-else-if="seccionActual === 'comunicados'" class="dashboard-panel" aria-labelledby="sec-com-titulo">
      <div class="dashboard-panel-header">
        <div>
          <p class="dashboard-kicker">Comunicación oficial</p>
          <h2 id="sec-com-titulo">Redactar comunicado oficial</h2>
          <p>Los comunicados regulares se envían a revisión de Dirección. Las plantillas urgentes se publican con copia auditable a Dirección.</p>
        </div>
      </div>

      <article class="dashboard-subcard">
        <form @submit.prevent="publicarComunicado">
          <div class="campo">
            <label for="c-tit">Título del comunicado</label>
            <input id="c-tit" v-model="nuevoCom.titulo" required placeholder="Ej. Circular de evaluación trimestral" />
          </div>
          <div class="campo">
            <label for="c-cur">Destinatario</label>
            <select id="c-cur" v-model="nuevoCom.cursoId">
              <option value="">Todo Nivel Secundario</option>
              <option v-for="c in cursos" :key="c.id" :value="c.id">{{ c.nombre }}</option>
            </select>
          </div>
          <div class="campo">
            <label for="c-cont">Contenido</label>
            <textarea id="c-cont" v-model="nuevoCom.contenido" rows="5" required />
          </div>
          <div class="fila-acciones">
            <button
              type="submit"
              class="btn btn-primario"
              :disabled="enviandoComunicado"
              @click="nuevoCom.esUrgentePreaprobado = false"
            >
              {{ enviandoComunicado && !nuevoCom.esUrgentePreaprobado ? 'Enviando…' : 'Enviar a aprobación de Dirección' }}
            </button>
            <button
              type="submit"
              class="btn btn-ambar"
              :disabled="enviandoComunicado"
              @click="nuevoCom.esUrgentePreaprobado = true"
            >
              {{
                enviandoComunicado && nuevoCom.esUrgentePreaprobado
                  ? 'Publicando…'
                  : 'Publicar plantilla urgente preaprobada (copia a Dirección)'
              }}
            </button>
          </div>
        </form>
      </article>
    </section>

    <!-- SECCIÓN 5: EXPORTACIÓN SIE Y RIESGO < 51 (IT-05) -->
    <section v-else-if="seccionActual === 'sie'" class="dashboard-panel" aria-labelledby="sec-sie-titulo">
      <div class="dashboard-panel-header">
        <div>
          <p class="dashboard-kicker">Cierre académico y seguimiento preventivo</p>
          <h2 id="sec-sie-titulo">Exportación SIE y alerta &lt; 51</h2>
          <p>Genera el centralizador limpio sobre el padrón RUDE activo excluyendo automáticamente estudiantes retirados.</p>
        </div>
      </div>

      <article class="dashboard-subcard" aria-labelledby="sec-export-titulo">
        <h3 id="sec-export-titulo">Exportación consolidada compatible con el SIE</h3>
        <div class="grid-2">
          <div class="campo">
            <label for="sie-curso">Curso</label>
            <select id="sie-curso" v-model="cursoSie" @change="cargarRiesgo">
              <option value="">Todos los cursos de Secundaria</option>
              <option v-for="c in cursos" :key="c.id" :value="c.id">{{ c.nombre }}</option>
            </select>
          </div>
          <div class="campo">
            <label for="sie-trim">Trimestre</label>
            <select id="sie-trim" v-model.number="trimestreSie" @change="cargarRiesgo">
              <option :value="1">1.° Trimestre</option>
              <option :value="2">2.° Trimestre</option>
              <option :value="3">3.° Trimestre</option>
            </select>
          </div>
        </div>
        <button type="button" class="btn btn-primario" :disabled="descargandoSie" @click="descargarSie">
          {{ descargandoSie ? 'Generando archivo CSV…' : 'Descargar centralizador CSV para SIE (sin retirados)' }}
        </button>
      </article>

      <article class="dashboard-subcard" style="margin-top: 1rem" aria-labelledby="sec-riesgo-titulo">
        <h3 id="sec-riesgo-titulo">Estudiantes con nota menor a 51 (uso interno preventivo)</h3>
        <p class="subtitulo">
          Registros en seguimiento para el filtro actual: <strong>{{ estudiantesRiesgo.length }}</strong>.
        </p>
        <DashboardAsyncState
          v-if="estadoRiesgo !== 'ready'"
          :state="estadoRiesgo"
          loading-message="Consultando seguimiento preventivo…"
          error-message="No se pudo consultar el filtro de riesgo académico."
          empty-title="Sin registros menores a 51"
          empty-message="No se encontraron calificaciones menores a 51 para el curso y trimestre seleccionados."
          @retry="cargarRiesgo"
        />
        <div v-else class="tabla-wrapper">
          <table>
            <caption class="visually-hidden">
              Listado interno de estudiantes con calificación menor a 51 puntos
            </caption>
            <thead>
              <tr>
                <th scope="col">RUDE</th>
                <th scope="col">Estudiante</th>
                <th scope="col">Curso</th>
                <th scope="col">Materia</th>
                <th scope="col">Total</th>
                <th scope="col">Recuperación</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(e, idx) in estudiantesRiesgo" :key="`${e.rude}-${e.materiaNombre}-${idx}`">
                <td>{{ e.rude }}</td>
                <td><strong>{{ e.nombreCompleto }}</strong></td>
                <td>{{ e.cursoNombre }}</td>
                <td>{{ e.materiaNombre }}</td>
                <td><span class="badge badge-ambar">{{ e.total }} / 100</span></td>
                <td>{{ e.recuperacionPedagogica ? 'En recuperación' : 'Pendiente' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </article>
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

const cursos = ref([]);
const cursoSie = ref('');
const trimestreSie = ref(1);
const estudiantesRiesgo = ref([]);
const tramites = ref([]);
const cambiosContacto = ref([]);
const retirosTemp = ref([]);
const nuevoCom = ref({ titulo: '', contenido: '', cursoId: '', esUrgentePreaprobado: false });
const filtroTramites = ref('pendientes');

const estadoTramites = ref('loading');
const estadoContactos = ref('loading');
const estadoRetiros = ref('loading');
const estadoRiesgo = ref('loading');

const actualizandoTramiteId = ref(null);
const validandoContactoId = ref(null);
const validandoRetiroId = ref(null);
const enviandoComunicado = ref(false);
const descargandoSie = ref(false);

const tramitesPendientes = computed(() =>
  tramites.value.filter((t) => t.estado === 'solicitado' || t.estado === 'en_proceso')
);

const contactosPendientes = computed(() =>
  cambiosContacto.value.filter((c) => c.estado === 'pendiente_validacion')
);

const retirosPendientes = computed(() =>
  retirosTemp.value.filter((r) => r.estado === 'pendiente_validacion')
);

const totalValidacionesPendientes = computed(
  () => contactosPendientes.value.length + retirosPendientes.value.length
);

const tramitesFiltrados = computed(() =>
  filtroTramites.value === 'pendientes' ? tramitesPendientes.value : tramites.value
);

const modulos = computed(() => [
  { value: 'inicio', label: 'Inicio' },
  {
    value: 'tramites',
    label: tramitesPendientes.value.length > 0 ? `Trámites (${tramitesPendientes.value.length})` : 'Trámites',
    ariaLabel: `Trámites, ${tramitesPendientes.value.length} pendientes`
  },
  {
    value: 'validaciones',
    label: totalValidacionesPendientes.value > 0 ? `Validaciones (${totalValidacionesPendientes.value})` : 'Validaciones',
    ariaLabel: `Validaciones, ${totalValidacionesPendientes.value} pendientes`
  },
  { value: 'comunicados', label: 'Comunicados' },
  { value: 'sie', label: 'Exportación SIE y riesgo' }
]);

const seccionActual = computed(() => {
  const valor = route.query.seccion;
  return modulos.value.some((m) => m.value === valor) ? valor : 'inicio';
});

const ETIQUETAS_TRAMITE = {
  certificado_estudios: 'Certificado de estudios',
  constancia_inscripcion: 'Constancia de inscripción',
  reposicion_boleta: 'Reposición de boleta interna',
  pre_reinscripcion: 'Pre-registro de reinscripción',
  traslado: 'Solicitud de traslado'
};

const ETIQUETAS_ESTADO_TRAMITE = {
  solicitado: 'Solicitado',
  en_proceso: 'En proceso',
  listo_retiro: 'Listo para retiro',
  entregado_pdf: 'Entregado en PDF'
};

const ETIQUETAS_VALIDACION = {
  pendiente_validacion: 'Pendiente de validación',
  aprobado: 'Aprobado',
  rechazado: 'Rechazado'
};

function valorMetrica(estado, cantidad) {
  if (estado === 'loading' || estado === 'error') return '—';
  return cantidad;
}

function etiquetaTipoTramite(tipo) {
  return ETIQUETAS_TRAMITE[tipo] || tipo;
}

function etiquetaEstadoTramite(estado) {
  return ETIQUETAS_ESTADO_TRAMITE[estado] || estado;
}

function claseEstadoTramite(estado) {
  if (estado === 'listo_retiro' || estado === 'entregado_pdf') return 'badge-verde';
  if (estado === 'solicitado' || estado === 'en_proceso') return 'badge-ambar';
  return 'badge-neutro';
}

function etiquetaEstadoValidacion(estado) {
  return ETIQUETAS_VALIDACION[estado] || estado;
}

function claseEstadoValidacion(estado) {
  if (estado === 'aprobado') return 'badge-verde';
  if (estado === 'pendiente_validacion') return 'badge-ambar';
  return 'badge-neutro';
}

function irASeccion(seccion) {
  router.push({ path: route.path, query: { ...route.query, seccion } });
}

async function cargarCursos() {
  try {
    const { data } = await api.get('/academico/cursos');
    cursos.value = data.cursos || [];
  } catch (_err) {
    cursos.value = [];
  }
}

async function cargarTramites() {
  estadoTramites.value = 'loading';
  try {
    const { data } = await api.get('/gestion/tramites');
    tramites.value = data.tramites || [];
    estadoTramites.value = tramites.value.length ? 'ready' : 'empty';
  } catch (_err) {
    tramites.value = [];
    estadoTramites.value = 'error';
  }
}

async function cargarContactos() {
  estadoContactos.value = 'loading';
  try {
    const { data } = await api.get('/regencia/cambios-contacto');
    cambiosContacto.value = data.solicitudes || [];
    estadoContactos.value = cambiosContacto.value.length ? 'ready' : 'empty';
  } catch (_err) {
    cambiosContacto.value = [];
    estadoContactos.value = 'error';
  }
}

async function cargarRetiros() {
  estadoRetiros.value = 'loading';
  try {
    const { data } = await api.get('/regencia/retiros-temporales');
    retirosTemp.value = data.solicitudes || [];
    estadoRetiros.value = retirosTemp.value.length ? 'ready' : 'empty';
  } catch (_err) {
    retirosTemp.value = [];
    estadoRetiros.value = 'error';
  }
}

async function cargarRiesgo() {
  estadoRiesgo.value = 'loading';
  try {
    const { data } = await api.get('/academico/riesgo', {
      params: { cursoId: cursoSie.value || undefined, trimestre: trimestreSie.value }
    });
    estudiantesRiesgo.value = data.estudiantes || [];
    estadoRiesgo.value = estudiantesRiesgo.value.length ? 'ready' : 'empty';
  } catch (_err) {
    estudiantesRiesgo.value = [];
    estadoRiesgo.value = 'error';
  }
}

async function descargarSie() {
  if (descargandoSie.value) return;
  descargandoSie.value = true;
  try {
    const res = await api.get('/academico/exportar-sie', {
      params: { cursoId: cursoSie.value || undefined, trimestre: trimestreSie.value },
      responseType: 'blob'
    });
    const url = URL.createObjectURL(res.data);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `centralizador-sie-t${trimestreSie.value}.csv`;
    enlace.click();
    URL.revokeObjectURL(url);
    ui.mostrarAviso('Centralizador SIE exportado limpiamente sin estudiantes retirados.', 'ok');
  } catch (err) {
    ui.mostrarAviso(err?.response?.data?.error || 'No se pudo generar el centralizador CSV.', 'error');
  } finally {
    descargandoSie.value = false;
  }
}

async function cambiarEstadoTramite(id, estado) {
  actualizandoTramiteId.value = id;
  try {
    await api.patch(`/gestion/tramites/${id}`, {
      estado,
      observacionSecretaria:
        estado === 'listo_retiro'
          ? 'Documento listo para retiro en ventanilla (08:00 a 12:30).'
          : estado === 'entregado_pdf'
            ? 'Constancia digital entregada en plataforma.'
            : 'En preparación por Secretaría.'
    });
    ui.mostrarAviso('Estado del trámite actualizado y notificado a la familia.', 'ok');
    await cargarTramites();
  } catch (err) {
    ui.mostrarAviso(err?.response?.data?.error || 'No se pudo actualizar el estado del trámite.', 'error');
  } finally {
    actualizandoTramiteId.value = null;
  }
}

async function publicarComunicado() {
  if (enviandoComunicado.value) return;
  enviandoComunicado.value = true;
  try {
    const { data } = await api.post('/comunicados', {
      titulo: nuevoCom.value.titulo,
      contenido: nuevoCom.value.contenido,
      cursoId: nuevoCom.value.cursoId || null,
      esUrgentePreaprobado: nuevoCom.value.esUrgentePreaprobado,
      enviarAAprobacion: true
    });
    nuevoCom.value = { titulo: '', contenido: '', cursoId: '', esUrgentePreaprobado: false };
    ui.mostrarAviso(data.mensaje || 'Comunicado registrado correctamente.', 'ok');
  } catch (err) {
    ui.mostrarAviso(err?.response?.data?.error || 'No se pudo enviar el comunicado.', 'error');
  } finally {
    enviandoComunicado.value = false;
  }
}

async function validarContacto(id, estado) {
  validandoContactoId.value = id;
  try {
    const { data } = await api.patch(`/regencia/cambios-contacto/${id}`, { estado });
    ui.mostrarAviso(data.mensaje || 'Solicitud actualizada.', 'ok');
    await cargarContactos();
  } catch (err) {
    ui.mostrarAviso(err?.response?.data?.error || 'No se pudo actualizar la solicitud de contacto.', 'error');
  } finally {
    validandoContactoId.value = null;
  }
}

async function validarRetiro(id, estado) {
  validandoRetiroId.value = id;
  try {
    const { data } = await api.patch(`/regencia/retiros-temporales/${id}`, { estado });
    ui.mostrarAviso(data.mensaje || 'Autorización actualizada.', 'ok');
    await cargarRetiros();
  } catch (err) {
    ui.mostrarAviso(err?.response?.data?.error || 'No se pudo actualizar la autorización temporal.', 'error');
  } finally {
    validandoRetiroId.value = null;
  }
}

onMounted(async () => {
  await Promise.allSettled([
    cargarCursos(),
    cargarTramites(),
    cargarContactos(),
    cargarRetiros(),
    cargarRiesgo()
  ]);
});
</script>

<style scoped>
.secretaria-inicio-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 310px), 1fr));
  gap: 1rem;
  margin-top: 1.25rem;
}
</style>
