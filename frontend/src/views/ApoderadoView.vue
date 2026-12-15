<template>
  <section>
    <div class="etiqueta-rol">Portal Familiar · Multihijo y Multitutor</div>
    <h2 class="card-titulo" style="font-size: 1.4rem">Hola, familia</h2>

    <!-- Selector multihijo en 1 toque (RF-02) -->
    <div v-if="representados.length" class="card">
      <div class="fila-acciones" style="justify-content: space-between">
        <div>
          <strong style="font-size: 1.15rem">{{ hijoActivo?.nombreCompleto }}</strong>
          <div style="color: var(--ids-texto-sec)">
            {{ hijoActivo?.cursoNombre }} · Vínculo: {{ hijoActivo?.parentesco }}
            <span v-if="hijoActivo?.esApoderadoNoParental">(Apoderado no parental)</span>
          </div>
        </div>
        <span class="badge" :class="hijoActivo?.puedeRetirar ? 'badge-verde' : 'badge-ambar'">
          {{ hijoActivo?.etiquetaPermiso }}
        </span>
      </div>

      <div v-if="representados.length > 1" class="fila-acciones" style="margin-top: 0.75rem">
        <button
          v-for="h in representados"
          :key="h.estudianteId"
          type="button"
          class="btn"
          :class="h.estudianteId === estudianteSeleccionadoId ? 'btn-primario' : 'btn-suave'"
          @click="seleccionarHijo(h.estudianteId)"
        >
          Ver a {{ h.nombres }} ({{ h.cursoNombre }})
        </button>
      </div>
    </div>

    <div class="tabs">
      <button type="button" class="tab-btn" :class="{ activo: tab === 'resumen' }" @click="tab = 'resumen'">
        Resumen semanal
      </button>
      <button type="button" class="tab-btn" :class="{ activo: tab === 'avisos' }" @click="tab = 'avisos'">
        Avisos ({{ noLeidosCount }})
      </button>
      <button type="button" class="tab-btn" :class="{ activo: tab === 'tramites' }" @click="tab = 'tramites'">
        Trámites y retiros
      </button>
      <button type="button" class="tab-btn" :class="{ activo: tab === 'mensajes' }" @click="tab = 'mensajes'">
        Docentes y citas
      </button>
      <button type="button" class="tab-btn" :class="{ activo: tab === 'calendario' }" @click="tab = 'calendario'">
        Calendario
      </button>
    </div>

    <!-- TAB 1: Resumen Semanal (sin rankings, tono pedagógico ámbar) -->
    <div v-if="tab === 'resumen' && resumen">
      <div class="grid-4" style="margin-bottom: 1rem">
        <div class="stat-card">
          <div class="stat-valor">{{ resumen.resumenSemanal.materiasConSeguimiento }}</div>
          <div class="stat-label">Materias con avance</div>
        </div>
        <div class="stat-card">
          <div class="stat-valor">{{ resumen.resumenSemanal.materiasEnProcesoRecuperable }}</div>
          <div class="stat-label">En seguimiento (&lt; 51)</div>
        </div>
        <div class="stat-card">
          <div class="stat-valor">{{ resumen.resumenSemanal.atrasosMesActual }}</div>
          <div class="stat-label">Atrasos este mes</div>
        </div>
        <div class="stat-card">
          <div class="stat-valor">{{ resumen.asistencia.licenciasMedicas.length }}</div>
          <div class="stat-label">Licencias registradas</div>
        </div>
      </div>

      <div v-if="resumen.asistencia.citaciones.length" class="alerta alerta-ambar">
        <strong>Citación de Regencia:</strong>
        <div v-for="c in resumen.asistencia.citaciones" :key="c.id">{{ c.motivo }}</div>
      </div>

      <div class="card">
        <h3 class="card-titulo">Notas parciales por dimensiones (sin rankings comparativos)</h3>
        <div class="tabla-wrapper">
          <table>
            <thead>
              <tr>
                <th>Materia</th>
                <th>Ser (5)</th>
                <th>Saber (45)</th>
                <th>Hacer (40)</th>
                <th>Decidir (5)</th>
                <th>Auto (5)</th>
                <th>Total</th>
                <th>Estado pedagógico</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="cal in resumen.calificaciones" :key="`${cal.materiaId}-${cal.trimestre}`">
                <td><strong>{{ cal.materiaNombre }}</strong></td>
                <td>{{ cal.ser }}</td>
                <td>{{ cal.saber }}</td>
                <td>{{ cal.hacer }}</td>
                <td>{{ cal.decidir }}</td>
                <td>{{ cal.autoevaluacion }}</td>
                <td><strong>{{ cal.total }} / 100</strong></td>
                <td>
                  <span class="badge" :class="cal.requiereApoyo ? 'badge-ambar' : 'badge-verde'">
                    {{ cal.estadoPedagogico }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <h3 class="card-titulo">Asistencia y licencias médicas</h3>
        <div v-for="l in resumen.asistencia.licenciasMedicas" :key="l.id" class="alerta alerta-ok">
          Licencia médica justificada: {{ l.fechaInicio }} al {{ l.fechaFin }} — {{ l.observacion }}
        </div>
        <ul>
          <li v-for="a in resumen.asistencia.registrosRecientes" :key="a.id">
            {{ a.fecha }} ({{ a.hora }}): <strong>{{ a.tipo }}</strong>
            <span v-if="a.faltaDosPrimerosPeriodos"> — Falta a 2 primeros períodos (&gt; 08:00)</span>
          </li>
        </ul>
      </div>
    </div>

    <!-- TAB 2: Comunicados con constancia exacta de lectura (RF-03) -->
    <div v-if="tab === 'avisos'" class="card">
      <h3 class="card-titulo">Tablero oficial de comunicados</h3>
      <div v-for="c in comunicados" :key="c.id" class="card" style="padding: 1rem">
        <div class="fila-acciones" style="justify-content: space-between">
          <strong>{{ c.titulo }}</strong>
          <span class="badge" :class="c.leido ? 'badge-verde' : 'badge-ambar'">
            {{ c.leido ? `Leído (${formatearFecha(c.leidoEn)})` : 'No leído' }}
          </span>
        </div>
        <div style="font-size: 0.88rem; color: var(--ids-texto-sec); margin: 0.25rem 0">{{ c.cursoNombre }}</div>
        <p v-if="comunicadoAbiertoId === c.id || c.leido">{{ c.contenido }}</p>
        <button v-if="!c.leido" type="button" class="btn btn-primario" @click="abrirYMarcarLeido(c)">
          Abrir aviso y confirmar lectura
        </button>
      </div>
    </div>

    <!-- TAB 3: Trámites, cambio telefónico y permiso temporal de retiro (RF-05, RF-08, IT-04) -->
    <div v-if="tab === 'tramites'" class="grid-2">
      <div class="card">
        <h3 class="card-titulo">Solicitar trámite escolar en línea</h3>
        <form @submit.prevent="crearTramite">
          <div class="campo">
            <label for="trm-tipo">Tipo de trámite</label>
            <select id="trm-tipo" v-model="nuevoTramite.tipo">
              <option value="certificado_estudios">Certificado de estudios</option>
              <option value="constancia_inscripcion">Constancia de inscripción</option>
              <option value="reposicion_boleta">Reposición de boleta interna</option>
              <option value="pre_reinscripcion">Pre-registro de reinscripción</option>
              <option value="traslado">Solicitud de traslado</option>
            </select>
          </div>
          <div class="campo">
            <label for="trm-det">Detalle adicional</label>
            <input id="trm-det" v-model="nuevoTramite.detalle" placeholder="Ej. Para trámite de seguro" />
          </div>
          <button type="submit" class="btn btn-primario">Enviar solicitud</button>
        </form>

        <h4 style="margin-top: 1.25rem">Mis trámites</h4>
        <div v-for="t in tramites" :key="t.id" style="border-top: 1px solid var(--ids-borde); padding: 0.6rem 0">
          <strong>{{ t.tipo }}</strong> ({{ t.comprobante_codigo }}) —
          <span class="badge badge-neutro">{{ t.estado }}</span>
          <div v-if="t.observacion_secretaria" style="font-size: 0.9rem; color: var(--ids-texto-sec)">
            Secretaría: {{ t.observacion_secretaria }}
          </div>
        </div>
      </div>

      <div>
        <div class="card">
          <h3 class="card-titulo">Autorización temporal de retiro (válida solo hoy)</h3>
          <p v-if="!hijoActivo?.puedeRetirar" class="alerta alerta-ambar">
            Tu vínculo está configurado como <strong>Solo consulta académica</strong>. Solo el tutor autorizado para retiro puede solicitar permisos temporales.
          </p>
          <form v-else @submit.prevent="solicitarRetiroTemporal">
            <div class="campo">
              <label for="rt-nom">Persona autorizada hoy</label>
              <input id="rt-nom" v-model="nuevoRetiro.nombreAutorizado" required placeholder="Nombre completo" />
            </div>
            <div class="grid-2">
              <div class="campo">
                <label for="rt-par">Parentesco</label>
                <input id="rt-par" v-model="nuevoRetiro.parentesco" required placeholder="Ej. Tío" />
              </div>
              <div class="campo">
                <label for="rt-ci">Carnet (CI)</label>
                <input id="rt-ci" v-model="nuevoRetiro.ciAutorizado" required placeholder="Ej. 6012345" />
              </div>
            </div>
            <div class="campo">
              <label for="rt-mot">Motivo</label>
              <input id="rt-mot" v-model="nuevoRetiro.motivo" required placeholder="Ej. Consulta médica" />
            </div>
            <button type="submit" class="btn btn-primario">Solicitar autorización por hoy</button>
          </form>
        </div>

        <div class="card">
          <h3 class="card-titulo">Proponer cambio de número telefónico</h3>
          <form @submit.prevent="solicitarCambioTelefono">
            <div class="campo">
              <label for="tel-nuevo">Nuevo celular (8 dígitos)</label>
              <input id="tel-nuevo" v-model="cambioTel.telefonoNuevo" required placeholder="Ej. 71529999" />
            </div>
            <button type="submit" class="btn btn-secundario">Enviar a validación de Secretaría</button>
          </form>
        </div>
      </div>
    </div>

    <!-- TAB 4: Mensajería acotada a horario laboral docente (RF-07) -->
    <div v-if="tab === 'mensajes'" class="grid-2">
      <div class="card">
        <h3 class="card-titulo">Consultar a un docente o pedir cita</h3>
        <form @submit.prevent="enviarMensaje">
          <div class="campo">
            <label for="msg-doc">Docente (horario de atención oficial)</label>
            <select id="msg-doc" v-model.number="nuevoMensaje.docenteId" required>
              <option v-for="d in docentesHorarios" :key="d.docente_id" :value="d.docente_id">
                {{ d.docente_nombre }} — {{ d.descripcion }}
              </option>
            </select>
          </div>
          <div class="campo">
            <label for="msg-asunto">Asunto</label>
            <input id="msg-asunto" v-model="nuevoMensaje.asunto" required placeholder="Ej. Solicitud de cita académica" />
          </div>
          <div class="campo">
            <label for="msg-cont">Mensaje</label>
            <textarea id="msg-cont" v-model="nuevoMensaje.contenido" rows="3" required />
          </div>
          <button type="submit" class="btn btn-primario">Enviar por canal institucional</button>
        </form>
      </div>

      <div class="card">
        <h3 class="card-titulo">Mis consultas enviadas</h3>
        <div v-for="m in mensajes" :key="m.id" class="card" style="padding: 0.9rem">
          <strong>{{ m.asunto }}</strong> — {{ m.docente_nombre }}
          <div>
            <span class="badge" :class="m.estado === 'respondido' ? 'badge-verde' : 'badge-ambar'">
              {{ m.estado === 'encolado_fuera_horario' ? 'Encolado hasta siguiente horario hábil' : m.estado }}
            </span>
          </div>
          <p>{{ m.contenido }}</p>
          <p v-if="m.respuesta" class="alerta alerta-ok">Respuesta docente: {{ m.respuesta }}</p>
        </div>
      </div>
    </div>

    <!-- TAB 5: Calendario -->
    <div v-if="tab === 'calendario'" class="card">
      <h3 class="card-titulo">Calendario académico unificado</h3>
      <div v-for="ev in calendario" :key="ev.id" style="border-bottom: 1px solid var(--ids-borde); padding: 0.6rem 0">
        <strong>{{ ev.fecha }} · {{ ev.titulo }}</strong>
        <span class="badge badge-neutro" style="margin-left: 0.5rem">{{ ev.tipo }}</span>
        <div style="font-size: 0.9rem; color: var(--ids-texto-sec)">
          {{ ev.curso_nombre }} {{ ev.materia_nombre ? `· ${ev.materia_nombre}` : '' }} — {{ ev.descripcion }}
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../services/api';
import { useUiStore } from '../stores/uiStore';

const ui = useUiStore();
const tab = ref('resumen');
const representados = ref([]);
const estudianteSeleccionadoId = ref(null);
const resumen = ref(null);
const comunicados = ref([]);
const comunicadoAbiertoId = ref(null);
const tramites = ref([]);
const docentesHorarios = ref([]);
const mensajes = ref([]);
const calendario = ref([]);

const nuevoTramite = ref({ tipo: 'certificado_estudios', detalle: '' });
const nuevoRetiro = ref({ nombreAutorizado: '', parentesco: '', ciAutorizado: '', motivo: '' });
const cambioTel = ref({ telefonoNuevo: '' });
const nuevoMensaje = ref({ docenteId: null, asunto: '', contenido: '' });

const hijoActivo = computed(() =>
  representados.value.find((r) => r.estudianteId === estudianteSeleccionadoId.value) || null
);

const noLeidosCount = computed(() => comunicados.value.filter((c) => !c.leido).length);

function formatearFecha(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' });
}

async function cargarTodo() {
  const repRes = await api.get('/portal/representados');
  representados.value = repRes.data.representados;
  if (representados.value.length > 0) {
    estudianteSeleccionadoId.value = representados.value[0].estudianteId;
    await cargarResumenHijo();
  }
  const [comRes, trmRes, docRes, msgRes, calRes] = await Promise.all([
    api.get('/comunicados'),
    api.get('/gestion/tramites'),
    api.get('/gestion/docentes-horarios'),
    api.get('/gestion/mensajes'),
    api.get('/gestion/calendario')
  ]);
  comunicados.value = comRes.data.comunicados;
  tramites.value = trmRes.data.tramites;
  docentesHorarios.value = docRes.data.docentes;
  if (docentesHorarios.value.length > 0) {
    nuevoMensaje.value.docenteId = docentesHorarios.value[0].docente_id;
  }
  mensajes.value = msgRes.data.mensajes;
  calendario.value = calRes.data.eventos;
}

async function seleccionarHijo(id) {
  estudianteSeleccionadoId.value = id;
  await cargarResumenHijo();
}

async function cargarResumenHijo() {
  if (!estudianteSeleccionadoId.value) return;
  const { data } = await api.get(`/portal/estudiantes/${estudianteSeleccionadoId.value}/resumen`);
  resumen.value = data;
}

async function abrirYMarcarLeido(com) {
  comunicadoAbiertoId.value = com.id;
  const { data } = await api.post(`/comunicados/${com.id}/leer`);
  com.leido = true;
  com.leidoEn = data.leidoEn;
  ui.mostrarAviso('Constancia de lectura registrada.', 'ok');
}

async function crearTramite() {
  const { data } = await api.post('/gestion/tramites', {
    estudianteId: estudianteSeleccionadoId.value,
    ...nuevoTramite.value
  });
  tramites.value.unshift(data.tramite);
  nuevoTramite.value.detalle = '';
  ui.mostrarAviso(data.mensaje, 'ok');
}

async function solicitarRetiroTemporal() {
  try {
    const { data } = await api.post('/regencia/retiros-temporales', {
      estudianteId: estudianteSeleccionadoId.value,
      ...nuevoRetiro.value
    });
    nuevoRetiro.value = { nombreAutorizado: '', parentesco: '', ciAutorizado: '', motivo: '' };
    ui.mostrarAviso(data.mensaje, 'ok');
  } catch (err) {
    ui.mostrarAviso(err?.response?.data?.error || 'No se pudo registrar la autorización.', 'error');
  }
}

async function solicitarCambioTelefono() {
  try {
    const { data } = await api.post('/regencia/cambios-contacto', {
      estudianteId: estudianteSeleccionadoId.value,
      telefonoNuevo: cambioTel.value.telefonoNuevo
    });
    cambioTel.value.telefonoNuevo = '';
    ui.mostrarAviso(data.mensaje, 'ok');
  } catch (err) {
    ui.mostrarAviso(err?.response?.data?.error || 'Teléfono inválido.', 'error');
  }
}

async function enviarMensaje() {
  const { data } = await api.post('/gestion/mensajes', {
    estudianteId: estudianteSeleccionadoId.value,
    ...nuevoMensaje.value
  });
  nuevoMensaje.value.asunto = '';
  nuevoMensaje.value.contenido = '';
  ui.mostrarAviso(data.mensajeConfirmacion, 'ok');
  const msgRes = await api.get('/gestion/mensajes');
  mensajes.value = msgRes.data.mensajes;
}

onMounted(cargarTodo);
</script>
