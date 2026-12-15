<template>
  <section>
    <div class="etiqueta-rol">Docente de Secundaria</div>
    <h2 class="card-titulo" style="font-size: 1.4rem">Gestión Pedagógica y Seguimiento</h2>

    <!-- IT-02: Barra fija de alto contraste para autoguardado local ante microcortes de Wi-Fi -->
    <div v-if="sinConexion || hayBorradorPendiente" class="barra-fija-offline" role="status" aria-live="assertive">
      <div>
        <strong>
          {{
            sinConexion
              ? 'Sin internet: tus notas están seguras en esta computadora. Se enviarán al volver la señal.'
              : 'Tienes cambios resguardados localmente pendientes de sincronizar en la nube.'
          }}
        </strong>
      </div>
      <div class="fila-acciones">
        <button
          v-if="!sinConexion && hayBorradorPendiente"
          type="button"
          class="btn btn-primario"
          @click="guardarPlanilla"
        >
          Sincronizar ahora
        </button>
        <button type="button" class="btn btn-ambar" @click="sinConexion = !sinConexion">
          {{ sinConexion ? 'Restablecer conexión (demo)' : 'Simular corte Wi-Fi' }}
        </button>
      </div>
    </div>

    <div class="tabs">
      <button type="button" class="tab-btn" :class="{ activo: tab === 'notas' }" @click="tab = 'notas'">
        Registro de calificaciones
      </button>
      <button type="button" class="tab-btn" :class="{ activo: tab === 'csv' }" @click="tab = 'csv'">
        Importar CSV (RUDE)
      </button>
      <button type="button" class="tab-btn" :class="{ activo: tab === 'calendario' }" @click="tab = 'calendario'">
        Calendario y guías
      </button>
      <button type="button" class="tab-btn" :class="{ activo: tab === 'mensajes' }" @click="tab = 'mensajes'">
        Mensajería y horario protegido
      </button>
    </div>

    <!-- TAB 1: Planilla por dimensiones bolivianas -->
    <div v-if="tab === 'notas'" class="card">
      <div class="grid-2">
        <div class="campo">
          <label for="sel-asig">Curso y materia asignada</label>
          <select id="sel-asig" v-model="asignacionSeleccionada" @change="cargarPlanilla">
            <option v-for="a in asignaciones" :key="a.id" :value="`${a.curso_id}:${a.materia_id}`">
              {{ a.curso_nombre }} — {{ a.materia_nombre }}
            </option>
          </select>
        </div>
        <div class="campo">
          <label for="sel-trim">Trimestre</label>
          <select id="sel-trim" v-model.number="trimestre" @change="cargarPlanilla">
            <option :value="1">1.° Trimestre</option>
            <option :value="2">2.° Trimestre</option>
            <option :value="3">3.° Trimestre</option>
          </select>
        </div>
      </div>

      <div class="fila-acciones" style="margin-bottom: 1rem">
        <span class="badge badge-neutro">{{ filas.length }} estudiantes activos (sin retirados)</span>
        <span v-if="estadoGuardado === 'nube'" class="badge badge-verde">Guardado en la nube</span>
        <span v-else-if="estadoGuardado === 'local'" class="badge badge-ambar">Guardado localmente en este dispositivo</span>
        <button type="button" class="btn btn-secundario" @click="sinConexion = !sinConexion">
          {{ sinConexion ? 'Volver en línea' : 'Simular corte Wi-Fi (Bloque B)' }}
        </button>
      </div>

      <div v-if="erroresPlanilla.length" class="alerta alerta-error">
        <strong>Revisa los puntajes antes de guardar:</strong>
        <ul>
          <li v-for="(err, idx) in erroresPlanilla" :key="idx">{{ err }}</li>
        </ul>
      </div>

      <div class="tabla-wrapper">
        <table>
          <thead>
            <tr>
              <th>Estudiante / RUDE</th>
              <th>Ser (5)</th>
              <th>Saber (45)</th>
              <th>Hacer (40)</th>
              <th>Decidir (5)</th>
              <th>Auto (5)</th>
              <th>Total (100)</th>
              <th>Recuperación</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="fila in filas" :key="fila.estudianteId">
              <td>
                <strong>{{ fila.apellidos }}, {{ fila.nombres }}</strong>
                <div style="font-size: 0.82rem; color: var(--ids-texto-sec)">RUDE: {{ fila.rude }}</div>
                <span v-if="fila.licenciaMedicaVigente" class="badge badge-verde" style="margin-top: 4px">
                  Licencia médica justificada hoy ({{ fila.licenciaMedicaVigente.observacion }})
                </span>
              </td>
              <td><input v-model.number="fila.ser" class="input-nota" type="number" min="0" max="5" @input="alEditarNota" /></td>
              <td><input v-model.number="fila.saber" class="input-nota" type="number" min="0" max="45" @input="alEditarNota" /></td>
              <td><input v-model.number="fila.hacer" class="input-nota" type="number" min="0" max="40" @input="alEditarNota" /></td>
              <td><input v-model.number="fila.decidir" class="input-nota" type="number" min="0" max="5" @input="alEditarNota" /></td>
              <td><input v-model.number="fila.autoevaluacion" class="input-nota" type="number" min="0" max="5" @input="alEditarNota" /></td>
              <td>
                <strong>{{ calcularTotalFila(fila) }} / 100</strong>
                <div>
                  <span class="badge" :class="calcularTotalFila(fila) < 51 ? 'badge-ambar' : 'badge-verde'">
                    {{ calcularTotalFila(fila) < 51 ? 'En proceso / recuperable (< 51)' : 'En proceso / buen avance' }}
                  </span>
                </div>
              </td>
              <td>
                <input
                  v-model="fila.recuperacionPedagogica"
                  type="checkbox"
                  style="width: 24px; height: 24px"
                  aria-label="Marcar recuperación pedagógica"
                  @change="alEditarNota"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="fila-acciones" style="margin-top: 1rem">
        <button type="button" class="btn btn-primario" :disabled="guardando" @click="guardarPlanilla">
          {{ guardando ? 'Guardando...' : 'Guardar cambios' }}
        </button>
      </div>
    </div>

    <!-- TAB 2: Importación CSV validada por RUDE (RF-09) -->
    <div v-if="tab === 'csv'" class="card">
      <h3 class="card-titulo">Importar plantilla CSV validada por RUDE</h3>
      <p class="subtitulo">
        Formato esperado: <code>rude,ser,saber,hacer,decidir,autoevaluacion</code>. Si una fila tiene un RUDE inválido o nota fuera de tope, se informará sin sobrescribir la planilla.
      </p>
      <div class="campo">
        <label for="csv-texto">Contenido CSV</label>
        <textarea id="csv-texto" v-model="csvContenido" rows="6" />
      </div>
      <button type="button" class="btn btn-primario" @click="importarCsv">Validar e importar CSV</button>
      <div v-if="erroresCsv.length" class="alerta alerta-error" style="margin-top: 1rem">
        <strong>Filas rechazadas:</strong>
        <ul>
          <li v-for="(e, idx) in erroresCsv" :key="idx">Fila {{ e.fila }} ({{ e.rude }}): {{ e.motivo }}</li>
        </ul>
      </div>
    </div>

    <!-- TAB 3: Calendario y Guías -->
    <div v-if="tab === 'calendario'" class="grid-2">
      <div class="card">
        <h3 class="card-titulo">Agendar examen o entrega</h3>
        <form @submit.prevent="crearEvento">
          <div class="campo">
            <label for="ev-titulo">Título</label>
            <input id="ev-titulo" v-model="nuevoEvento.titulo" required placeholder="Ej. Examen parcial de álgebra" />
          </div>
          <div class="campo">
            <label for="ev-tipo">Tipo</label>
            <select id="ev-tipo" v-model="nuevoEvento.tipo">
              <option value="examen">Examen</option>
              <option value="entrega">Entrega evaluativa</option>
              <option value="cierre_trimestral">Cierre trimestral</option>
            </select>
          </div>
          <div class="campo">
            <label for="ev-fecha">Fecha</label>
            <input id="ev-fecha" v-model="nuevoEvento.fecha" type="date" required />
          </div>
          <div class="campo">
            <label for="ev-desc">Descripción</label>
            <textarea id="ev-desc" v-model="nuevoEvento.descripcion" rows="2" />
          </div>
          <button type="submit" class="btn btn-primario">Publicar en calendario</button>
        </form>
      </div>

      <div class="card">
        <h3 class="card-titulo">Publicar guía liviana</h3>
        <form @submit.prevent="crearGuia">
          <div class="campo">
            <label for="g-titulo">Título de la guía</label>
            <input id="g-titulo" v-model="nuevaGuia.titulo" required placeholder="Ej. Práctica de ecuaciones" />
          </div>
          <div class="campo">
            <label for="g-desc">Descripción breve</label>
            <input id="g-desc" v-model="nuevaGuia.descripcion" required />
          </div>
          <div class="campo">
            <label for="g-cont">Contenido descargable liviano</label>
            <textarea id="g-cont" v-model="nuevaGuia.contenidoTexto" rows="3" required />
          </div>
          <button type="submit" class="btn btn-primario">Publicar guía</button>
        </form>
      </div>
    </div>

    <!-- TAB 4: Mensajería y horario protegido (RF-07) -->
    <div v-if="tab === 'mensajes'" class="grid-2">
      <div class="card">
        <h3 class="card-titulo">Mi franja laboral protegida</h3>
        <p class="subtitulo">
          Las familias nunca ven tu número de teléfono personal. Mensajes fuera de esta franja se encolan silenciosamente hasta tu siguiente turno.
        </p>
        <form @submit.prevent="guardarHorario">
          <div class="grid-2">
            <div class="campo">
              <label for="h-ini">Hora inicio</label>
              <input id="h-ini" v-model="miHorario.horaInicio" type="time" required />
            </div>
            <div class="campo">
              <label for="h-fin">Hora fin</label>
              <input id="h-fin" v-model="miHorario.horaFin" type="time" required />
            </div>
          </div>
          <div class="campo">
            <label for="h-desc">Descripción visible a familias</label>
            <input id="h-desc" v-model="miHorario.descripcion" required />
          </div>
          <button type="submit" class="btn btn-primario">Guardar franja laboral</button>
        </form>
      </div>

      <div class="card">
        <h3 class="card-titulo">Bandeja de consultas y citas</h3>
        <p v-if="mensajes.length === 0" class="subtitulo">Sin consultas pendientes por el momento.</p>
        <div v-for="m in mensajes" :key="m.id" class="card" style="padding: 0.9rem">
          <div class="fila-acciones" style="justify-content: space-between">
            <strong>{{ m.asunto }}</strong>
            <span class="badge" :class="m.estado === 'respondido' ? 'badge-verde' : 'badge-ambar'">
              {{ m.estado === 'encolado_fuera_horario' ? 'Encolado fuera de horario' : m.estado }}
            </span>
          </div>
          <p style="margin: 0.35rem 0; font-size: 0.9rem">
            Familia: {{ m.apoderado_nombre }} · Estudiante: {{ m.estudiante_nombre }}
          </p>
          <p style="margin: 0.4rem 0">{{ m.contenido }}</p>
          <p v-if="m.respuesta" class="alerta alerta-ok">Tu respuesta: {{ m.respuesta }}</p>
          <div v-else class="fila-acciones">
            <input v-model="respuestasDraft[m.id]" placeholder="Escribe tu respuesta..." />
            <button type="button" class="btn btn-primario" @click="responderMensaje(m.id)">Responder</button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import api from '../services/api';
import { useUiStore } from '../stores/uiStore';
import {
  calcularTotalFila,
  validarFilaDimensiones,
  guardarBorradorLocal,
  cargarBorradorLocal,
  limpiarBorradorLocal
} from '../utils/borradorLocal';

const ui = useUiStore();
const tab = ref('notas');
const asignaciones = ref([]);
const asignacionSeleccionada = ref('');
const trimestre = ref(1);
const filas = ref([]);
const erroresPlanilla = ref([]);
const guardando = ref(false);
const sinConexion = ref(false);
const hayBorradorPendiente = ref(false);
const estadoGuardado = ref('nube');

const csvContenido = ref('rude,ser,saber,hacer,decidir,autoevaluacion\n807300012026001,4,25,22,4,4');
const erroresCsv = ref([]);

const nuevoEvento = ref({ titulo: '', tipo: 'examen', fecha: '', descripcion: '' });
const nuevaGuia = ref({ titulo: '', descripcion: '', contenidoTexto: '' });
const miHorario = ref({ horaInicio: '08:00', horaFin: '13:00', descripcion: 'Lunes a viernes de 08:00 a 13:00' });
const mensajes = ref([]);
const respuestasDraft = ref({});

function idsActuales() {
  const [cursoId, materiaId] = asignacionSeleccionada.value.split(':').map(Number);
  return { cursoId, materiaId };
}

async function cargarInicial() {
  const { data } = await api.get('/academico/cursos');
  asignaciones.value = data.asignaciones;
  if (asignaciones.value.length > 0) {
    asignacionSeleccionada.value = `${asignaciones.value[0].curso_id}:${asignaciones.value[0].materia_id}`;
    await cargarPlanilla();
  }
  await cargarMensajes();
}

async function cargarPlanilla() {
  if (!asignacionSeleccionada.value) return;
  const { cursoId, materiaId } = idsActuales();
  const { data } = await api.get(`/academico/cursos/${cursoId}/planilla`, {
    params: { materiaId, trimestre: trimestre.value }
  });
  const borrador = cargarBorradorLocal(cursoId, materiaId, trimestre.value);
  if (borrador && Array.isArray(borrador.filas) && borrador.filas.length === data.filas.length) {
    filas.value = borrador.filas;
    hayBorradorPendiente.value = true;
    estadoGuardado.value = 'local';
  } else {
    filas.value = data.filas;
    hayBorradorPendiente.value = false;
    estadoGuardado.value = 'nube';
  }
}

function alEditarNota() {
  if (!asignacionSeleccionada.value) return;
  const { cursoId, materiaId } = idsActuales();
  guardarBorradorLocal(cursoId, materiaId, trimestre.value, filas.value);
  hayBorradorPendiente.value = true;
  estadoGuardado.value = 'local';
}

async function guardarPlanilla() {
  erroresPlanilla.value = [];
  for (const f of filas.value) {
    const errs = validarFilaDimensiones(f);
    if (errs.length > 0) {
      erroresPlanilla.value.push(`${f.apellidos}, ${f.nombres}: ${errs.join('; ')}`);
    }
  }
  if (erroresPlanilla.value.length > 0) {
    return;
  }

  const { cursoId, materiaId } = idsActuales();
  if (sinConexion.value || !navigator.onLine) {
    guardarBorradorLocal(cursoId, materiaId, trimestre.value, filas.value);
    hayBorradorPendiente.value = true;
    estadoGuardado.value = 'local';
    ui.mostrarAviso('Sin conexión: cambios resguardados localmente en este dispositivo.', 'ambar');
    return;
  }

  guardando.value = true;
  try {
    await api.put('/academico/calificaciones', {
      cursoId,
      materiaId,
      trimestre: trimestre.value,
      registros: filas.value.map((f) => ({
        estudianteId: f.estudianteId,
        ser: f.ser,
        saber: f.saber,
        hacer: f.hacer,
        decidir: f.decidir,
        autoevaluacion: f.autoevaluacion,
        recuperacionPedagogica: f.recuperacionPedagogica,
        esCierreTrimestral: false
      }))
    });
    limpiarBorradorLocal(cursoId, materiaId, trimestre.value);
    hayBorradorPendiente.value = false;
    estadoGuardado.value = 'nube';
    ui.mostrarAviso('Calificaciones sincronizadas correctamente en la nube.', 'ok');
  } catch (err) {
    guardarBorradorLocal(cursoId, materiaId, trimestre.value, filas.value);
    hayBorradorPendiente.value = true;
    estadoGuardado.value = 'local';
    ui.mostrarAviso(err?.response?.data?.error || 'Error de red: borrador resguardado localmente.', 'error');
  } finally {
    guardando.value = false;
  }
}

async function importarCsv() {
  erroresCsv.value = [];
  const { cursoId, materiaId } = idsActuales();
  try {
    const { data } = await api.post('/academico/calificaciones/importar-csv', {
      cursoId,
      materiaId,
      trimestre: trimestre.value,
      csvContenido: csvContenido.value
    });
    ui.mostrarAviso(`Importación exitosa (${data.guardados} estudiantes actualizados).`, 'ok');
    await cargarPlanilla();
  } catch (err) {
    erroresCsv.value = err?.response?.data?.detalles || [];
    ui.mostrarAviso(err?.response?.data?.error || 'Error al importar CSV.', 'error');
  }
}

async function crearEvento() {
  const { cursoId, materiaId } = idsActuales();
  await api.post('/gestion/calendario', { cursoId, materiaId, ...nuevoEvento.value });
  nuevoEvento.value = { titulo: '', tipo: 'examen', fecha: '', descripcion: '' };
  ui.mostrarAviso('Evento publicado en el calendario del curso.', 'ok');
}

async function crearGuia() {
  const { cursoId, materiaId } = idsActuales();
  await api.post('/gestion/guias', { cursoId, materiaId, ...nuevaGuia.value });
  nuevaGuia.value = { titulo: '', descripcion: '', contenidoTexto: '' };
  ui.mostrarAviso('Guía liviana publicada para estudiantes y familias.', 'ok');
}

async function guardarHorario() {
  await api.put('/gestion/mi-horario', {
    diasHabiles: '1,2,3,4,5',
    ...miHorario.value
  });
  ui.mostrarAviso('Franja horaria laboral actualizada.', 'ok');
}

async function cargarMensajes() {
  const { data } = await api.get('/gestion/mensajes');
  mensajes.value = data.mensajes;
}

async function responderMensaje(id) {
  const texto = respuestasDraft.value[id];
  if (!texto) return;
  await api.patch(`/gestion/mensajes/${id}/responder`, { respuesta: texto });
  respuestasDraft.value[id] = '';
  ui.mostrarAviso('Respuesta enviada a la familia.', 'ok');
  await cargarMensajes();
}

onMounted(cargarInicial);
</script>
