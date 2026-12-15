<template>
  <section class="regencia-dashboard">
    <DashboardPageHeader
      eyebrow="Instituto Domingo Savio · Regencia · Nivel Secundario"
      title="Seguimiento del día"
      :user-name="auth.usuario?.nombreCompleto || ''"
      :date-label="fechaActual"
      description="Registra asistencia, consulta autorizaciones y gestiona la información escolar desde un solo lugar."
    />

    <section class="regencia-resumen" aria-labelledby="resumen-dia-titulo">
      <div class="regencia-section-heading">
        <div>
          <p class="regencia-kicker">Panorama de la jornada</p>
          <h2 id="resumen-dia-titulo">Resumen del día</h2>
        </div>
        <time v-if="resumenDiaEstado === 'ready'" class="regencia-fecha-resumen" :datetime="resumenDia.fecha">
          {{ formatearFecha(resumenDia.fecha) }}
        </time>
      </div>

      <DashboardAsyncState
        v-if="resumenDiaEstado !== 'ready'"
        :state="resumenDiaEstado"
        loading-message="Cargando el resumen de asistencia…"
        error-message="No se pudo consultar el resumen. Puedes intentarlo de nuevo."
        @retry="cargarResumen"
      />
      <div v-else class="regencia-metricas">
        <DashboardMetric label="Presentes" :value="resumenDia.presentes" />
        <DashboardMetric label="Faltas" :value="resumenDia.faltas" />
        <DashboardMetric label="Atrasos" :value="resumenDia.atrasos" />
        <DashboardMetric label="Licencias de hoy" :value="resumenDia.licencias" />
      </div>
    </section>

    <DashboardModuleNav
      label="Módulos de Regencia"
      :items="modulos"
    />

    <section v-if="seccionActual === 'porteria'" class="regencia-modulo" aria-labelledby="porteria-titulo">
      <div class="regencia-section-heading">
        <div>
          <p class="regencia-kicker">Acción prioritaria</p>
          <h2 id="porteria-titulo">Operación de portería</h2>
          <p class="regencia-section-description">Busca al estudiante y elige el registro que corresponda a su ingreso.</p>
        </div>
      </div>

      <div v-if="ultimoRegistroId" class="regencia-deshacer" role="status" aria-live="polite">
        <div>
          <strong>{{ ultimoMensaje }}</strong>
          <p>Puedes revertir este registro durante {{ segundosRestantes }} segundos.</p>
        </div>
        <button type="button" class="regencia-boton-deshacer" @click="deshacerUltimo">
          Deshacer registro
        </button>
      </div>

      <div class="regencia-busqueda">
        <div class="campo">
          <label for="busq-est">Buscar estudiante por nombre, RUDE o curso</label>
          <input
            id="busq-est"
            v-model="termino"
            type="search"
            autocomplete="off"
            placeholder="Escribe un nombre, RUDE o curso"
            @input="programarBusquedaDirectorio"
          />
        </div>
        <div class="campo regencia-hora-campo">
          <label for="hora-reg">Hora propuesta para este registro</label>
          <input id="hora-reg" v-model="horaRegistro" type="time" required />
          <small>Verifica o ajusta la hora. Solo se registra al elegir una acción.</small>
        </div>
      </div>

      <div class="regencia-resultados-zona" :aria-busy="busquedaCargando">
        <p v-if="busquedaCargando" class="regencia-busqueda-cargando" role="status">
          Buscando estudiantes…
        </p>
        <div v-if="busquedaError" class="regencia-busqueda-error" role="alert">
          <p>{{ busquedaError }}</p>
          <button type="button" class="regencia-boton-secundario" @click="reintentarBusquedaDirectorio">
            Reintentar búsqueda
          </button>
        </div>
        <DashboardAsyncState
          v-if="!busquedaCargando && !busquedaError && directorio.length === 0"
          state="empty"
          empty-message="No se encontraron estudiantes con esos datos."
        />
        <ul v-if="directorio.length" class="regencia-resultados" aria-label="Estudiantes encontrados">
        <li v-for="est in directorio" :key="est.estudianteId" class="regencia-estudiante-fila">
          <div class="regencia-estudiante-identidad">
            <strong>{{ est.nombreCompleto }}</strong>
            <span>{{ est.cursoNombre }} · RUDE: {{ est.rude }}</span>
          </div>
          <div class="regencia-acciones" role="group" :aria-label="`Acciones para ${est.nombreCompleto}`">
            <button
              type="button"
              class="regencia-accion regencia-accion-presente"
              :disabled="Boolean(accionEnCurso) || busquedaCargando"
              :aria-label="`Registrar presente a ${est.nombreCompleto}`"
              @click="marcar(est, 'presente')"
            >
              Presente
            </button>
            <button
              type="button"
              class="regencia-accion regencia-accion-atraso"
              :disabled="Boolean(accionEnCurso) || busquedaCargando || !horaRegistro"
              :aria-label="`Registrar atraso a ${est.nombreCompleto} a las ${horaRegistro}`"
              @click="marcar(est, 'atraso')"
            >
              Atraso · {{ horaRegistro }}
            </button>
            <button
              type="button"
              class="regencia-accion regencia-accion-falta"
              :disabled="Boolean(accionEnCurso) || busquedaCargando"
              :aria-label="`Registrar falta a ${est.nombreCompleto}`"
              @click="marcar(est, 'falta')"
            >
              Falta
            </button>
          </div>
        </li>
        </ul>
      </div>
    </section>

    <section v-else-if="seccionActual === 'directorio'" class="regencia-modulo" aria-labelledby="directorio-titulo">
      <div class="regencia-section-heading">
        <div>
          <p class="regencia-kicker">Consulta confidencial de contacto</p>
          <h2 id="directorio-titulo">Directorio y autorizaciones de retiro</h2>
          <p class="regencia-section-description">Confirma la identidad y el permiso antes de entregar a un estudiante.</p>
        </div>
      </div>

      <div class="campo regencia-directorio-busqueda">
        <label for="busq-ret">Buscar por nombre, RUDE o curso</label>
        <input
          id="busq-ret"
          v-model="termino"
          type="search"
          autocomplete="off"
          placeholder="Escribe para consultar el directorio"
          @input="programarBusquedaDirectorio"
        />
      </div>

      <div class="regencia-resultados-zona" :aria-busy="busquedaCargando">
        <p v-if="busquedaCargando" class="regencia-busqueda-cargando" role="status">
          Actualizando resultados…
        </p>
        <div v-if="busquedaError" class="regencia-busqueda-error" role="alert">
          <p>{{ busquedaError }}</p>
          <button type="button" class="regencia-boton-secundario" @click="reintentarBusquedaDirectorio">
            Reintentar búsqueda
          </button>
        </div>
        <DashboardAsyncState
          v-if="!busquedaCargando && !busquedaError && directorio.length === 0"
          state="empty"
          empty-message="No se encontraron estudiantes con esos datos."
        />
        <ul v-if="directorio.length" class="regencia-directorio-lista" aria-label="Resultados del directorio">
        <li v-for="est in directorio" :key="est.estudianteId" class="regencia-directorio-persona">
          <header>
            <h3>{{ est.nombreCompleto }}</h3>
            <span>{{ est.cursoNombre }}</span>
          </header>

          <div class="regencia-directorio-detalle">
            <div>
              <h4>Contactos de emergencia</h4>
              <ul>
                <li v-for="(contacto, indice) in est.contactosEmergencia" :key="`${est.estudianteId}-contacto-${indice}`">
                  <span>{{ contacto.nombreCompleto }} · {{ contacto.parentesco }}</span>
                  <span class="regencia-dato-contacto">{{ contacto.telefono }}</span>
                  <span class="regencia-permiso" :class="contacto.puedeRetirar ? 'permiso-retiro' : 'permiso-consulta'">
                    {{ contacto.puedeRetirar ? 'Autorizado para retiro' : 'Solo consulta' }}
                  </span>
                </li>
              </ul>
            </div>

            <div>
              <h4>Personas autorizadas</h4>
              <ul>
                <li v-for="persona in est.autorizadosPermanentes" :key="persona.id">
                  <span>{{ persona.nombre_completo }} · {{ persona.parentesco }}</span>
                  <span class="regencia-dato-contacto">CI {{ persona.ci }} · {{ persona.telefono }}</span>
                </li>
              </ul>
            </div>
          </div>

          <div v-if="est.autorizadosTemporalesHoy.length" class="regencia-autorizacion-hoy">
            <strong>Autorización temporal aprobada para hoy</strong>
            <ul>
              <li v-for="persona in est.autorizadosTemporalesHoy" :key="persona.id">
                {{ persona.nombre_autorizado }} · {{ persona.parentesco }} · CI {{ persona.ci_autorizado }}
                <span v-if="persona.motivo">· {{ persona.motivo }}</span>
              </li>
            </ul>
          </div>
        </li>
        </ul>
      </div>
    </section>

    <section v-else-if="seccionActual === 'licencias'" class="regencia-modulo" aria-labelledby="licencias-titulo">
      <div class="regencia-section-heading">
        <div>
          <p class="regencia-kicker">Registro y consulta institucional</p>
          <h2 id="licencias-titulo">Licencias médicas</h2>
          <p class="regencia-section-description">Las licencias registradas se comparten con docentes del curso según las reglas del sistema.</p>
        </div>
        <button
          type="button"
          class="regencia-boton-secundario"
          :disabled="licenciasEstado === 'loading'"
          @click="cargarLicencias"
        >
          Actualizar lista
        </button>
      </div>

      <div class="regencia-licencias-grid">
        <form class="regencia-formulario" @submit.prevent="crearLicencia">
          <h3>Registrar licencia</h3>
          <p>Completa los datos para registrar el justificativo.</p>
          <div class="campo">
            <label for="lic-busq">Buscar estudiante</label>
            <input
              id="lic-busq"
              v-model="termino"
              type="search"
              autocomplete="off"
              placeholder="Nombre, RUDE o curso"
              @input="programarBusquedaDirectorio"
            />
            <small>Busca por nombre, RUDE o curso y selecciona una coincidencia.</small>
          </div>
          <div class="regencia-licencia-resultados" :aria-busy="busquedaCargando">
            <p v-if="busquedaCargando" class="regencia-busqueda-cargando" role="status">Buscando estudiantes…</p>
            <div v-if="busquedaError" class="regencia-busqueda-error" role="alert">
              <p>{{ busquedaError }}</p>
              <button type="button" class="regencia-boton-secundario" @click="reintentarBusquedaDirectorio">
                Reintentar búsqueda
              </button>
            </div>
            <p v-else-if="!termino.trim() && !busquedaCargando" class="regencia-ayuda-resultados">
              Escribe para consultar coincidencias.
            </p>
            <DashboardAsyncState
              v-else-if="!busquedaCargando && directorio.length === 0"
              state="empty"
              empty-message="No se encontraron estudiantes. Prueba con otro nombre, RUDE o curso."
            />
            <ul v-else-if="directorio.length" class="regencia-licencia-resultados-lista" aria-label="Coincidencias de estudiantes">
              <li v-for="est in directorio" :key="est.estudianteId">
                <button
                  type="button"
                  class="regencia-licencia-resultado"
                  :class="{ 'resultado-seleccionado': nuevaLicencia.estudianteId === est.estudianteId }"
                  :aria-pressed="nuevaLicencia.estudianteId === est.estudianteId"
                  @click="seleccionarEstudianteLicencia(est)"
                >
                  <span><strong>{{ est.nombreCompleto }}</strong><small>{{ est.cursoNombre }} · RUDE {{ est.rude }}</small></span>
                  <span v-if="nuevaLicencia.estudianteId === est.estudianteId" class="regencia-seleccion-label">Seleccionado</span>
                  <span v-else class="regencia-seleccion-label">Seleccionar</span>
                </button>
              </li>
            </ul>
          </div>
          <div v-if="estudianteLicenciaSeleccionado" class="regencia-estudiante-seleccionado" role="status">
            <strong>Estudiante seleccionado</strong>
            <span>{{ estudianteLicenciaSeleccionado.nombreCompleto }} · {{ estudianteLicenciaSeleccionado.cursoNombre }}</span>
          </div>
          <div class="campo">
            <label for="lic-est">Estudiante</label>
            <select id="lic-est" v-model.number="nuevaLicencia.estudianteId" required>
              <option :value="null" disabled>Selecciona un estudiante</option>
              <option v-for="est in estudiantesDisponibles" :key="est.estudianteId" :value="est.estudianteId">
                {{ est.nombreCompleto }} · {{ est.cursoNombre }}
              </option>
            </select>
          </div>
          <div class="regencia-fechas">
            <div class="campo">
              <label for="lic-ini">Desde</label>
              <input id="lic-ini" v-model="nuevaLicencia.fechaInicio" type="date" required />
            </div>
            <div class="campo">
              <label for="lic-fin">Hasta</label>
              <input id="lic-fin" v-model="nuevaLicencia.fechaFin" type="date" required />
            </div>
          </div>
          <div class="campo">
            <label for="lic-obs">Observación</label>
            <textarea id="lic-obs" v-model="nuevaLicencia.observacion" rows="3" maxlength="300" required />
            <small>Registra solo la información necesaria para justificar la ausencia.</small>
          </div>
          <button type="submit" class="regencia-accion-principal" :disabled="guardandoLicencia || !estudianteLicenciaSeleccionado">
            {{ guardandoLicencia ? 'Guardando licencia…' : 'Guardar licencia' }}
          </button>
        </form>

        <div class="regencia-licencias-listado">
          <div class="regencia-listado-heading">
            <div>
              <h3>Licencias registradas</h3>
              <p>Últimos registros disponibles.</p>
            </div>
            <span v-if="licenciasEstado === 'ready'" class="regencia-total-lista">{{ licencias.length }}</span>
          </div>
          <DashboardAsyncState
            :state="licenciasVistaEstado"
            loading-message="Cargando licencias registradas…"
            error-message="No se pudo cargar la lista. La consulta puede intentarse nuevamente."
            empty-title="Todavía no hay licencias registradas"
            empty-message="Cuando se registre una licencia, aparecerá en esta lista."
            @retry="cargarLicencias"
          >
            <ul class="regencia-licencias-lista" aria-label="Licencias registradas">
              <li v-for="licencia in licencias" :key="licencia.id">
                <div class="regencia-licencia-persona">
                  <strong>{{ licencia.nombres }} {{ licencia.apellidos }}</strong>
                  <span>{{ licencia.curso_nombre }}</span>
                </div>
                <p>{{ licencia.fecha_inicio }} al {{ licencia.fecha_fin }}</p>
                <p class="regencia-licencia-observacion">{{ licencia.observacion }}</p>
              </li>
            </ul>
          </DashboardAsyncState>
        </div>
      </div>
    </section>

    <section v-else class="regencia-modulo" aria-labelledby="disciplina-titulo">
      <div class="regencia-confidencialidad" role="note">
        <span class="regencia-confidencialidad-icono" aria-hidden="true">!</span>
        <div>
          <strong>Información confidencial</strong>
          <p>El historial disciplinario solo debe consultarse y registrarse para fines institucionales autorizados.</p>
        </div>
      </div>

      <div class="regencia-section-heading">
        <div>
          <p class="regencia-kicker">Acceso restringido</p>
          <h2 id="disciplina-titulo">Seguimiento disciplinario</h2>
          <p class="regencia-section-description">Selecciona al estudiante para consultar o registrar un seguimiento confidencial.</p>
        </div>
      </div>

      <DashboardAsyncState
        v-if="directorioEstado === 'loading' || directorioEstado === 'error' || directorioEstado === 'empty'"
        :state="directorioEstado"
        loading-message="Cargando estudiantes autorizados…"
        error-message="No se pudo cargar la lista de estudiantes. Vuelve a intentarlo."
        empty-message="No hay estudiantes disponibles para consultar."
        @retry="reintentarBusquedaDirectorio"
      />
      <div v-else class="regencia-disciplina-grid">
        <div class="regencia-formulario">
          <h3>Consultar historial</h3>
          <div class="campo">
            <label for="disc-est">Estudiante</label>
            <select id="disc-est" v-model.number="disciplinaEstId" @change="cargarDisciplina">
            <option v-for="est in estudiantesDisponibles" :key="est.estudianteId" :value="est.estudianteId">
                {{ est.nombreCompleto }} · {{ est.cursoNombre }}
              </option>
            </select>
          </div>
          <DashboardAsyncState
            :state="disciplinaVistaEstado"
            loading-message="Consultando el historial confidencial…"
            error-message="No se pudo consultar el historial. Puedes intentarlo nuevamente."
            empty-title="No hay seguimientos registrados"
            empty-message="Si corresponde, puedes registrar un nuevo seguimiento institucional."
            @retry="cargarDisciplina"
          >
            <ul class="regencia-disciplina-lista">
              <li v-for="registro in registrosDisciplina" :key="registro.id">
                <strong>{{ registro.fecha }} · {{ registro.categoria }}</strong>
                <p>{{ registro.descripcion }}</p>
                <small>Medida: {{ registro.medida_pedagogica || 'Seguimiento' }}</small>
              </li>
            </ul>
          </DashboardAsyncState>
        </div>

        <form class="regencia-formulario" @submit.prevent="guardarDisciplina">
          <h3>Registrar seguimiento</h3>
          <div class="campo">
            <label for="d-cat">Categoría</label>
            <input id="d-cat" v-model="nuevaDisciplina.categoria" required />
          </div>
          <div class="campo">
            <label for="d-desc">Descripción</label>
            <textarea id="d-desc" v-model="nuevaDisciplina.descripcion" rows="4" required />
          </div>
          <div class="campo">
            <label for="d-med">Medida pedagógica</label>
            <input id="d-med" v-model="nuevaDisciplina.medidaPedagogica" />
          </div>
          <button type="submit" class="regencia-accion-principal" :disabled="guardandoDisciplina || !disciplinaEstId">
            {{ guardandoDisciplina ? 'Guardando…' : 'Registrar seguimiento' }}
          </button>
        </form>
      </div>
    </section>
  </section>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useAuthStore } from '../stores/authStore';
import { useUiStore } from '../stores/uiStore';
import api from '../services/api';
import DashboardPageHeader from '../components/dashboard/DashboardPageHeader.vue';
import DashboardModuleNav from '../components/dashboard/DashboardModuleNav.vue';
import DashboardMetric from '../components/dashboard/DashboardMetric.vue';
import DashboardAsyncState from '../components/dashboard/DashboardAsyncState.vue';

const route = useRoute();
const auth = useAuthStore();
const ui = useUiStore();

const modulos = [
  { value: 'porteria', label: 'Portería' },
  { value: 'directorio', label: 'Directorio y retiros' },
  { value: 'licencias', label: 'Licencias médicas' },
  { value: 'disciplina', label: 'Disciplina confidencial' }
];

const seccionActual = computed(() => {
  const seccion = route.query.seccion;
  return modulos.some((modulo) => modulo.value === seccion) ? seccion : 'porteria';
});
const fechaActual = new Intl.DateTimeFormat('es-BO', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric'
}).format(new Date());

const resumenDia = ref(null);
const resumenDiaEstado = ref('loading');
const termino = ref('');
const directorio = ref([]);
const estudiantesDisponibles = ref([]);
const directorioEstado = ref('loading');
const directorioCargado = ref(false);
const busquedaCargando = ref(false);
const busquedaError = ref('');
const horaRegistro = ref(horaLocalActual());
const accionEnCurso = ref(null);

const ultimoRegistroId = ref(null);
const ultimoMensaje = ref('');
const segundosRestantes = ref(0);
let temporizadorUndo = null;
let temporizadorBusquedaDirectorio = null;
let secuenciaBusquedaDirectorio = 0;
const DEMORA_BUSQUEDA_MS = 300;

const hoyIso = fechaLocalIso();
const nuevaLicencia = ref({ estudianteId: null, fechaInicio: hoyIso, fechaFin: hoyIso, observacion: '' });
const estudianteLicenciaSeleccionado = computed(() => estudiantesDisponibles.value
  .find((estudiante) => estudiante.estudianteId === nuevaLicencia.value.estudianteId) || null);
const licencias = ref([]);
const licenciasEstado = ref('loading');
const guardandoLicencia = ref(false);

const disciplinaEstId = ref(null);
const registrosDisciplina = ref([]);
const disciplinaEstado = ref('idle');
const nuevaDisciplina = ref({ categoria: '', descripcion: '', medidaPedagogica: '' });
const guardandoDisciplina = ref(false);

const licenciasVistaEstado = computed(() => (licenciasEstado.value === 'ready' && licencias.value.length === 0
  ? 'empty'
  : licenciasEstado.value));
const disciplinaVistaEstado = computed(() => (disciplinaEstado.value === 'ready' && registrosDisciplina.value.length === 0
  ? 'empty'
  : disciplinaEstado.value === 'idle' ? 'loading' : disciplinaEstado.value));

function horaLocalActual() {
  const ahora = new Date();
  return `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
}

function fechaLocalIso() {
  const hoy = new Date();
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const dia = String(hoy.getDate()).padStart(2, '0');
  return `${hoy.getFullYear()}-${mes}-${dia}`;
}

function formatearFecha(fechaIso) {
  const [anio, mes, dia] = fechaIso.split('-').map(Number);
  return new Intl.DateTimeFormat('es-BO', { day: 'numeric', month: 'long', year: 'numeric' })
    .format(new Date(anio, mes - 1, dia));
}

function mensajeError(error, fallback) {
  return error?.response?.data?.error || fallback;
}

async function cargarResumen() {
  resumenDiaEstado.value = 'loading';
  try {
    const { data } = await api.get('/regencia/resumen-dia');
    resumenDia.value = data;
    resumenDiaEstado.value = 'ready';
  } catch (_error) {
    resumenDiaEstado.value = 'error';
  }
}

function programarBusquedaDirectorio() {
  secuenciaBusquedaDirectorio += 1;
  const secuencia = secuenciaBusquedaDirectorio;
  if (temporizadorBusquedaDirectorio) clearTimeout(temporizadorBusquedaDirectorio);
  busquedaError.value = '';
  if (directorioCargado.value) directorioEstado.value = 'ready';
  if (nuevaLicencia.value.estudianteId) nuevaLicencia.value.estudianteId = null;
  busquedaCargando.value = true;
  temporizadorBusquedaDirectorio = setTimeout(() => {
    temporizadorBusquedaDirectorio = null;
    buscarDirectorio(termino.value.trim(), secuencia);
  }, DEMORA_BUSQUEDA_MS);
}

async function buscarDirectorio(consulta = termino.value.trim(), secuencia = ++secuenciaBusquedaDirectorio) {
  if (secuencia !== secuenciaBusquedaDirectorio) return;
  busquedaCargando.value = true;
  busquedaError.value = '';
  if (!directorioCargado.value) directorioEstado.value = 'loading';
  try {
    const { data } = await api.get('/regencia/directorio', { params: { q: consulta } });
    if (secuencia !== secuenciaBusquedaDirectorio) return;
    directorio.value = data.resultados || [];
    const estudiantesActualizados = new Map(estudiantesDisponibles.value.map((est) => [est.estudianteId, est]));
    for (const estudiante of directorio.value) estudiantesActualizados.set(estudiante.estudianteId, estudiante);
    estudiantesDisponibles.value = [...estudiantesActualizados.values()];
    if (!disciplinaEstId.value && estudiantesDisponibles.value.length > 0) {
      disciplinaEstId.value = estudiantesDisponibles.value[0].estudianteId;
    }
    directorioCargado.value = true;
    directorioEstado.value = directorio.value.length > 0 ? 'ready' : 'empty';
  } catch (error) {
    if (secuencia !== secuenciaBusquedaDirectorio) return;
    directorio.value = [];
    busquedaError.value = mensajeError(error, 'No se pudo consultar el directorio. Inténtalo nuevamente.');
    directorioEstado.value = 'error';
  } finally {
    if (secuencia === secuenciaBusquedaDirectorio) busquedaCargando.value = false;
  }
}

function reintentarBusquedaDirectorio() {
  if (temporizadorBusquedaDirectorio) clearTimeout(temporizadorBusquedaDirectorio);
  temporizadorBusquedaDirectorio = null;
  buscarDirectorio(termino.value.trim());
}

function seleccionarEstudianteLicencia(estudiante) {
  nuevaLicencia.value.estudianteId = estudiante.estudianteId;
}

function iniciarVentanaDeshacer(id, mensaje) {
  if (temporizadorUndo) clearInterval(temporizadorUndo);
  ultimoRegistroId.value = id;
  ultimoMensaje.value = mensaje;
  segundosRestantes.value = 5;
  temporizadorUndo = setInterval(() => {
    segundosRestantes.value -= 1;
    if (segundosRestantes.value <= 0) {
      clearInterval(temporizadorUndo);
      temporizadorUndo = null;
      ultimoRegistroId.value = null;
    }
  }, 1000);
}

async function marcar(estudiante, tipo) {
  if (accionEnCurso.value) return;
  accionEnCurso.value = estudiante.estudianteId;
  try {
    const { data } = await api.post('/regencia/asistencia', {
      estudianteId: estudiante.estudianteId,
      tipo,
      hora: horaRegistro.value
    });
    iniciarVentanaDeshacer(data.registro.id, data.mensaje);
    if (data.mensaje) ui.mostrarAviso(data.mensaje, 'ok');
    await cargarResumen();
  } catch (error) {
    ui.mostrarAviso(mensajeError(error, 'No se pudo registrar la asistencia. Inténtalo nuevamente.'), 'error');
  } finally {
    accionEnCurso.value = null;
  }
}

async function deshacerUltimo() {
  if (!ultimoRegistroId.value || accionEnCurso.value) return;
  accionEnCurso.value = ultimoRegistroId.value;
  try {
    await api.delete(`/regencia/asistencia/${ultimoRegistroId.value}`);
    if (temporizadorUndo) clearInterval(temporizadorUndo);
    temporizadorUndo = null;
    ultimoRegistroId.value = null;
    ui.mostrarAviso('Registro deshecho correctamente.', 'ok');
    await cargarResumen();
  } catch (error) {
    ui.mostrarAviso(mensajeError(error, 'No se pudo deshacer el registro. Inténtalo nuevamente.'), 'error');
  } finally {
    accionEnCurso.value = null;
  }
}

async function cargarLicencias() {
  licenciasEstado.value = 'loading';
  try {
    const { data } = await api.get('/regencia/licencias');
    licencias.value = data.licencias;
    licenciasEstado.value = 'ready';
  } catch (_error) {
    licenciasEstado.value = 'error';
  }
}

async function crearLicencia() {
  if (guardandoLicencia.value || !estudianteLicenciaSeleccionado.value) {
    if (!estudianteLicenciaSeleccionado.value) {
      ui.mostrarAviso('Busca y selecciona un estudiante válido antes de guardar la licencia.', 'error');
    }
    return;
  }
  guardandoLicencia.value = true;
  try {
    const { data } = await api.post('/regencia/licencias', {
      ...nuevaLicencia.value,
      estudianteId: estudianteLicenciaSeleccionado.value.estudianteId
    });
    nuevaLicencia.value = {
      ...nuevaLicencia.value,
      estudianteId: null,
      fechaInicio: hoyIso,
      fechaFin: hoyIso,
      observacion: ''
    };
    ui.mostrarAviso(data.mensaje, 'ok');
    await Promise.all([cargarResumen(), cargarLicencias()]);
  } catch (error) {
    ui.mostrarAviso(mensajeError(error, 'No se pudo registrar la licencia. Revisa los datos e inténtalo nuevamente.'), 'error');
  } finally {
    guardandoLicencia.value = false;
  }
}

async function cargarDisciplina() {
  if (!disciplinaEstId.value) return;
  disciplinaEstado.value = 'loading';
  try {
    const { data } = await api.get(`/regencia/disciplina/${disciplinaEstId.value}`);
    registrosDisciplina.value = data.registros;
    disciplinaEstado.value = 'ready';
  } catch (_error) {
    disciplinaEstado.value = 'error';
  }
}

async function guardarDisciplina() {
  if (!disciplinaEstId.value || guardandoDisciplina.value) return;
  guardandoDisciplina.value = true;
  try {
    await api.post('/regencia/disciplina', {
      estudianteId: disciplinaEstId.value,
      ...nuevaDisciplina.value
    });
    nuevaDisciplina.value = { categoria: '', descripcion: '', medidaPedagogica: '' };
    ui.mostrarAviso('Registro disciplinario guardado.', 'ok');
    await cargarDisciplina();
  } catch (error) {
    ui.mostrarAviso(mensajeError(error, 'No se pudo guardar el seguimiento. Inténtalo nuevamente.'), 'error');
  } finally {
    guardandoDisciplina.value = false;
  }
}

watch(seccionActual, (seccion) => {
  if (seccion === 'licencias' && licenciasEstado.value === 'loading') {
    cargarLicencias();
  }
  if (seccion === 'disciplina' && disciplinaEstado.value === 'idle') {
    cargarDisciplina();
  }
});

onMounted(async () => {
  await Promise.all([cargarResumen(), buscarDirectorio()]);
  if (seccionActual.value === 'licencias') await cargarLicencias();
  if (seccionActual.value === 'disciplina') await cargarDisciplina();
});

onUnmounted(() => {
  if (temporizadorUndo) clearInterval(temporizadorUndo);
  if (temporizadorBusquedaDirectorio) clearTimeout(temporizadorBusquedaDirectorio);
  secuenciaBusquedaDirectorio += 1;
});
</script>

<style scoped>
.regencia-dashboard {
  --regencia-texto: var(--ids-texto, #202b25);
  --regencia-secundario: var(--ids-texto-sec, #536159);
  --regencia-borde: var(--ids-borde, #dce3dd);
  color: var(--regencia-texto);
}

.regencia-dashboard :deep(input),
.regencia-dashboard :deep(select),
.regencia-dashboard :deep(textarea) {
  min-height: 48px;
}

.regencia-resumen,
.regencia-modulo {
  margin-bottom: 1.35rem;
}

.regencia-section-heading {
  margin-bottom: 0.9rem;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.regencia-kicker {
  margin: 0 0 0.15rem;
  color: var(--ids-verde);
  font-size: 0.8125rem;
  font-weight: 750;
  letter-spacing: 0.045em;
  text-transform: uppercase;
}

.regencia-section-heading h2 {
  margin: 0;
  color: var(--ids-verde-oscuro);
  font-size: clamp(1.35rem, 2.5vw, 1.8rem);
  line-height: 1.2;
}

.regencia-section-description {
  margin: 0.35rem 0 0;
  color: var(--regencia-secundario);
}

.regencia-fecha-resumen {
  flex: none;
  color: var(--regencia-secundario);
  font-size: 0.9rem;
  text-transform: capitalize;
}

.regencia-metricas {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.75rem;
}

.regencia-modulo {
  padding: clamp(1rem, 2.5vw, 1.5rem);
  background: #fff;
  border: 1px solid var(--regencia-borde);
  border-radius: 16px;
  box-shadow: 0 10px 28px rgba(23, 49, 35, 0.04);
}

.regencia-busqueda {
  margin-bottom: 1rem;
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(220px, 0.8fr);
  align-items: start;
  gap: 1rem;
}

.regencia-busqueda .campo,
.regencia-directorio-busqueda {
  margin-bottom: 0;
}

.regencia-hora-campo small,
.regencia-formulario small {
  display: block;
  margin-top: 0.25rem;
  color: var(--regencia-secundario);
  font-size: 0.875rem;
}

.regencia-error-busqueda {
  margin: 0.3rem 0 0;
  color: #7f1d1d;
  font-size: 0.9rem;
}

.regencia-resultados-zona,
.regencia-licencia-resultados {
  min-height: 3rem;
}

.regencia-busqueda-cargando,
.regencia-ayuda-resultados {
  margin: 0.5rem 0;
  color: var(--regencia-secundario);
}

.regencia-busqueda-error {
  margin: 0.5rem 0;
  color: #7f1d1d;
}

.regencia-busqueda-error p {
  margin: 0 0 0.5rem;
}

.regencia-licencia-resultados-lista {
  max-height: 15rem;
  margin: 0.5rem 0 0;
  padding: 0;
  display: grid;
  gap: 0.4rem;
  overflow: auto;
  list-style: none;
}

.regencia-licencia-resultado {
  width: 100%;
  padding: 0.65rem 0.75rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  color: var(--regencia-texto);
  text-align: left;
  background: #fff;
  border: 1px solid var(--regencia-borde);
  border-radius: 9px;
}

.regencia-licencia-resultado > span:first-child {
  display: grid;
  gap: 0.15rem;
}

.regencia-licencia-resultado small,
.regencia-seleccion-label {
  color: var(--regencia-secundario);
  font-size: 0.85rem;
}

.regencia-licencia-resultado.resultado-seleccionado {
  background: #edf7ef;
  border-color: var(--ids-verde);
}

.regencia-estudiante-seleccionado {
  margin: 0.75rem 0;
  padding: 0.65rem 0.75rem;
  display: grid;
  gap: 0.15rem;
  color: #14532d;
  background: #edf7ef;
  border: 1px solid #b9d8c0;
  border-radius: 9px;
}

.regencia-estudiante-seleccionado span {
  overflow-wrap: anywhere;
}

.regencia-resultados,
.regencia-directorio-lista,
.regencia-licencias-lista,
.regencia-disciplina-lista {
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.65rem;
  list-style: none;
}

.regencia-estudiante-fila {
  padding: 0.9rem 1rem;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 1rem;
  background: #fbfcfb;
  border: 1px solid var(--regencia-borde);
  border-radius: 12px;
}

.regencia-estudiante-identidad {
  min-width: 0;
  display: grid;
  gap: 0.15rem;
}

.regencia-estudiante-identidad strong {
  color: var(--ids-verde-oscuro);
  font-size: 1.025rem;
}

.regencia-estudiante-identidad span {
  color: var(--regencia-secundario);
  font-size: 0.875rem;
  overflow-wrap: anywhere;
}

.regencia-acciones {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0;
}

.regencia-accion,
.regencia-accion-principal,
.regencia-boton-deshacer,
.regencia-boton-secundario {
  min-height: 48px;
  padding: 0.65rem 0.9rem;
  border: 1px solid transparent;
  border-radius: 9px;
  font: inherit;
  font-weight: 750;
  cursor: pointer;
  transition: background-color 150ms ease, border-color 150ms ease, transform 150ms ease;
}

.regencia-accion:hover:not(:disabled),
.regencia-accion-principal:hover:not(:disabled),
.regencia-boton-deshacer:hover,
.regencia-boton-secundario:hover {
  transform: translateY(-1px);
}

.regencia-accion:focus-visible,
.regencia-accion-principal:focus-visible,
.regencia-boton-deshacer:focus-visible,
.regencia-boton-secundario:focus-visible {
  outline: 3px solid #216b4b;
  outline-offset: 3px;
}

.regencia-accion:disabled,
.regencia-accion-principal:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.regencia-accion-presente {
  color: #174f38;
  background: #e8f0eb;
  border-color: #c2d6c8;
}

.regencia-accion-atraso {
  color: #78350f;
  background: #fef3c7;
  border-color: #e7c76a;
}

.regencia-accion-falta {
  color: #3c4540;
  background: #fff;
  border-color: #9aa79e;
}

.regencia-deshacer {
  margin-bottom: 1rem;
  padding: 0.9rem 1rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  color: #563b0d;
  background: #fff6d9;
  border: 1px solid #e7c76a;
  border-radius: 12px;
}

.regencia-deshacer p {
  margin: 0.2rem 0 0;
}

.regencia-boton-deshacer {
  flex: none;
  color: #fff;
  background: var(--ids-verde-oscuro);
}

.regencia-boton-secundario {
  color: var(--ids-verde-oscuro);
  background: #fff;
  border-color: var(--ids-verde);
}

.regencia-boton-secundario:disabled {
  opacity: 0.6;
  cursor: wait;
}

.regencia-directorio-lista {
  margin-top: 1rem;
}

.regencia-directorio-persona {
  padding: 1rem;
  background: #fbfcfb;
  border: 1px solid var(--regencia-borde);
  border-radius: 12px;
}

.regencia-directorio-persona > header,
.regencia-listado-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75rem;
}

.regencia-directorio-persona h3,
.regencia-listado-heading h3,
.regencia-formulario h3 {
  margin: 0;
  color: var(--ids-verde-oscuro);
  font-size: 1.1rem;
}

.regencia-directorio-persona > header > span,
.regencia-listado-heading p,
.regencia-formulario > p {
  margin: 0.2rem 0 0;
  color: var(--regencia-secundario);
}

.regencia-directorio-detalle {
  margin-top: 0.9rem;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.25rem;
}

.regencia-directorio-detalle h4 {
  margin: 0 0 0.35rem;
  color: var(--regencia-texto);
  font-size: 0.95rem;
}

.regencia-directorio-detalle ul,
.regencia-autorizacion-hoy ul {
  margin: 0;
  padding-left: 1.2rem;
}

.regencia-directorio-detalle li {
  margin-top: 0.35rem;
  overflow-wrap: anywhere;
}

.regencia-dato-contacto {
  margin-left: 0.25rem;
  color: var(--regencia-secundario);
}

.regencia-permiso {
  margin-left: 0.35rem;
  font-size: 0.875rem;
  font-weight: 700;
}

.permiso-retiro {
  color: #14532d;
}

.permiso-consulta {
  color: #78350f;
}

.regencia-autorizacion-hoy {
  margin-top: 0.9rem;
  padding: 0.75rem 0.9rem;
  color: #14532d;
  background: #edf7ef;
  border: 1px solid #b9d8c0;
  border-radius: 9px;
}

.regencia-licencias-grid,
.regencia-disciplina-grid {
  display: grid;
  grid-template-columns: minmax(270px, 0.85fr) minmax(0, 1.15fr);
  align-items: start;
  gap: 1rem;
}

.regencia-formulario {
  padding: 1.1rem;
  background: #fbfcfb;
  border: 1px solid var(--regencia-borde);
  border-radius: 12px;
}

.regencia-formulario > p {
  margin-bottom: 1rem;
}

.regencia-fechas {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}

.regencia-accion-principal {
  width: 100%;
  color: #fff;
  background: var(--ids-verde-oscuro);
}

.regencia-listado-heading {
  margin-bottom: 0.75rem;
  align-items: center;
}

.regencia-total-lista {
  min-width: 2.25rem;
  min-height: 2.25rem;
  padding: 0.25rem;
  display: grid;
  place-items: center;
  color: var(--ids-verde-oscuro);
  background: #e8f0eb;
  border-radius: 50%;
  font-weight: 750;
}

.regencia-licencias-lista li,
.regencia-disciplina-lista li {
  padding: 0.9rem;
  background: #fff;
  border: 1px solid var(--regencia-borde);
  border-radius: 10px;
}

.regencia-licencia-persona {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
}

.regencia-licencia-persona strong {
  color: var(--ids-verde-oscuro);
}

.regencia-licencia-persona span,
.regencia-licencias-lista p,
.regencia-disciplina-lista p,
.regencia-disciplina-lista small {
  color: var(--regencia-secundario);
}

.regencia-licencias-lista p,
.regencia-disciplina-lista p {
  margin: 0.35rem 0 0;
}

.regencia-licencia-observacion {
  overflow-wrap: anywhere;
}

.regencia-confidencialidad {
  margin-bottom: 1rem;
  padding: 0.85rem 1rem;
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  color: #543e14;
  background: #fff8df;
  border: 1px solid #e7d18c;
  border-radius: 10px;
}

.regencia-confidencialidad-icono {
  width: 1.5rem;
  height: 1.5rem;
  flex: none;
  display: grid;
  place-items: center;
  border: 1px solid currentColor;
  border-radius: 50%;
  font-weight: 800;
}

.regencia-confidencialidad p {
  margin: 0.2rem 0 0;
}

@media (max-width: 860px) {
  .regencia-metricas {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .regencia-licencias-grid,
  .regencia-disciplina-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 620px) {
  .regencia-busqueda,
  .regencia-directorio-detalle {
    grid-template-columns: 1fr;
  }

  .regencia-estudiante-fila {
    grid-template-columns: 1fr;
  }

  .regencia-acciones {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .regencia-accion {
    min-width: 0;
    padding-inline: 0.45rem;
    font-size: 0.9rem;
  }

  .regencia-deshacer,
  .regencia-section-heading {
    align-items: stretch;
    flex-direction: column;
  }

  .regencia-boton-deshacer,
  .regencia-boton-secundario {
    width: 100%;
  }

  .regencia-fechas {
    grid-template-columns: 1fr;
  }

  .regencia-directorio-persona > header,
  .regencia-licencia-persona {
    align-items: flex-start;
    flex-direction: column;
  }
}

@media (prefers-reduced-motion: reduce) {
  .regencia-dashboard *,
  .regencia-dashboard *::before,
  .regencia-dashboard *::after {
    scroll-behavior: auto !important;
    transition: none !important;
  }
}
</style>
