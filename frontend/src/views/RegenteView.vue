<template>
  <section>
    <div class="etiqueta-rol">Regencia de Secundaria · Portería y Convivencia</div>
    <h2 class="card-titulo" style="font-size: 1.4rem">Seguimiento del día</h2>

    <div v-if="resumenDia" class="grid-4" style="margin-bottom: 1rem">
      <div class="stat-card">
        <div class="stat-valor">{{ resumenDia.presentes }}</div>
        <div class="stat-label">Presentes</div>
      </div>
      <div class="stat-card">
        <div class="stat-valor">{{ resumenDia.faltas }}</div>
        <div class="stat-label">Faltas</div>
      </div>
      <div class="stat-card">
        <div class="stat-valor">{{ resumenDia.atrasos }}</div>
        <div class="stat-label">Atrasos</div>
      </div>
      <div class="stat-card">
        <div class="stat-valor">{{ resumenDia.licencias }}</div>
        <div class="stat-label">Licencias hoy</div>
      </div>
    </div>

    <!-- IT-03: Barra deshacer durante 5 segundos ante toque accidental -->
    <div v-if="ultimoRegistroId" class="alerta alerta-ambar fila-acciones" style="justify-content: space-between" role="alert">
      <span>{{ ultimoMensaje }}</span>
      <button type="button" class="btn btn-primario" @click="deshacerUltimo">Deshacer ({{ segundosRestantes }}s)</button>
    </div>

    <div class="tabs">
      <button type="button" class="tab-btn" :class="{ activo: tab === 'porteria' }" @click="tab = 'porteria'">
        Registro rápido portería
      </button>
      <button type="button" class="tab-btn" :class="{ activo: tab === 'retiros' }" @click="tab = 'retiros'">
        Directorio y retiros (&lt; 5s)
      </button>
      <button type="button" class="tab-btn" :class="{ activo: tab === 'licencias' }" @click="tab = 'licencias'">
        Licencias médicas
      </button>
      <button type="button" class="tab-btn" :class="{ activo: tab === 'disciplina' }" @click="tab = 'disciplina'">
        Historial disciplinario
      </button>
    </div>

    <!-- TAB 1: Registro rápido con botones >= 48x48px y separación >= 12px (IT-03) -->
    <div v-if="tab === 'porteria'" class="card">
      <h3 class="card-titulo">Buscar estudiante y marcar asistencia</h3>
      <div class="grid-2">
        <div class="campo">
          <label for="busq-est">Nombre, RUDE o curso</label>
          <input id="busq-est" v-model="termino" placeholder="Ej. Ana, Diego, 3.°..." @input="buscarDirectorio" />
        </div>
        <div class="campo">
          <label for="hora-reg">Hora de ingreso (tolerancia 07:40 · &gt; 08:00 falta 2 períodos)</label>
          <input id="hora-reg" v-model="horaRegistro" type="time" />
        </div>
      </div>

      <div v-for="est in directorio" :key="est.estudianteId" class="card" style="padding: 1rem">
        <strong>{{ est.nombreCompleto }}</strong> — {{ est.cursoNombre }} (RUDE: {{ est.rude }})
        <div class="regencia-acciones">
          <button type="button" class="btn btn-suave btn-tactil" @click="marcar(est.estudianteId, 'presente')">
            Presente
          </button>
          <button type="button" class="btn btn-ambar btn-tactil" @click="marcar(est.estudianteId, 'atraso')">
            Atraso ({{ horaRegistro }})
          </button>
          <button type="button" class="btn btn-secundario btn-tactil" @click="marcar(est.estudianteId, 'falta')">
            Falta
          </button>
        </div>
      </div>
    </div>

    <!-- TAB 2: Directorio de emergencia y autorizados de retiro (< 5s, RF-08, IT-04) -->
    <div v-if="tab === 'retiros'" class="card">
      <h3 class="card-titulo">Consulta rápida de contactos y autorizados de retiro</h3>
      <div class="campo">
        <label for="busq-ret">Buscar por nombre, apellido, RUDE o curso</label>
        <input id="busq-ret" v-model="termino" placeholder="Escribe para filtrar al instante..." @input="buscarDirectorio" />
      </div>

      <div v-for="est in directorio" :key="est.estudianteId" class="card" style="padding: 1rem">
        <strong>{{ est.nombreCompleto }}</strong> · {{ est.cursoNombre }}
        <div style="margin-top: 0.5rem">
          <strong>Contactos de emergencia:</strong>
          <ul>
            <li v-for="(c, idx) in est.contactosEmergencia" :key="idx">
              {{ c.nombreCompleto }} ({{ c.parentesco }}) — Tel: <strong>{{ c.telefono }}</strong> ·
              <span class="badge" :class="c.puedeRetirar ? 'badge-verde' : 'badge-ambar'">
                {{ c.puedeRetirar ? 'Puede retirar' : 'Solo consulta' }}
              </span>
            </li>
          </ul>
        </div>
        <div>
          <strong>Personas autorizadas para retiro anticipado:</strong>
          <ul>
            <li v-for="a in est.autorizadosPermanentes" :key="a.id">
              {{ a.nombre_completo }} ({{ a.parentesco }}) — CI: <strong>{{ a.ci }}</strong> · Tel: {{ a.telefono }}
            </li>
          </ul>
        </div>
        <div v-if="est.autorizadosTemporalesHoy.length" class="alerta alerta-ok">
          <strong>Autorización temporal aprobada HOY:</strong>
          <div v-for="t in est.autorizadosTemporalesHoy" :key="t.id">
            {{ t.nombre_autorizado }} ({{ t.parentesco }}) — CI: <strong>{{ t.ci_autorizado }}</strong> · Motivo: {{ t.motivo }}
          </div>
        </div>
      </div>
    </div>

    <!-- TAB 3: Licencias médicas (visible mismo día para docentes) -->
    <div v-if="tab === 'licencias'" class="card">
      <h3 class="card-titulo">Registrar licencia médica justificada</h3>
      <form @submit.prevent="crearLicencia">
        <div class="campo">
          <label for="lic-est">Estudiante</label>
          <select id="lic-est" v-model.number="nuevaLicencia.estudianteId" required>
            <option v-for="est in directorio" :key="est.estudianteId" :value="est.estudianteId">
              {{ est.nombreCompleto }} ({{ est.cursoNombre }})
            </option>
          </select>
        </div>
        <div class="grid-2">
          <div class="campo">
            <label for="lic-ini">Fecha inicio</label>
            <input id="lic-ini" v-model="nuevaLicencia.fechaInicio" type="date" required />
          </div>
          <div class="campo">
            <label for="lic-fin">Fecha fin</label>
            <input id="lic-fin" v-model="nuevaLicencia.fechaFin" type="date" required />
          </div>
        </div>
        <div class="campo">
          <label for="lic-obs">Observación / respaldo médico</label>
          <input id="lic-obs" v-model="nuevaLicencia.observacion" required placeholder="Ej. Reposo médico 48h con certificado" />
        </div>
        <button type="submit" class="btn btn-primario">Guardar y notificar a docentes</button>
      </form>
    </div>

    <!-- TAB 4: Historial disciplinario confidencial -->
    <div v-if="tab === 'disciplina'" class="grid-2">
      <div class="card">
        <h3 class="card-titulo">Consultar historial confidencial</h3>
        <div class="campo">
          <label for="disc-est">Estudiante</label>
          <select id="disc-est" v-model.number="disciplinaEstId" @change="cargarDisciplina">
            <option v-for="est in directorio" :key="est.estudianteId" :value="est.estudianteId">
              {{ est.nombreCompleto }} ({{ est.cursoNombre }})
            </option>
          </select>
        </div>
        <div v-for="r in registrosDisciplina" :key="r.id" class="card" style="padding: 0.8rem">
          <strong>{{ r.fecha }} · {{ r.categoria }}</strong>
          <p style="margin: 0.25rem 0">{{ r.descripcion }}</p>
          <div style="font-size: 0.85rem; color: var(--ids-texto-sec)">Medida: {{ r.medida_pedagogica || 'Seguimiento' }}</div>
        </div>
      </div>

      <div class="card">
        <h3 class="card-titulo">Registrar seguimiento disciplinario</h3>
        <form @submit.prevent="guardarDisciplina">
          <div class="campo">
            <label for="d-cat">Categoría</label>
            <input id="d-cat" v-model="nuevaDisciplina.categoria" required placeholder="Ej. Orientación preventiva" />
          </div>
          <div class="campo">
            <label for="d-desc">Descripción</label>
            <textarea id="d-desc" v-model="nuevaDisciplina.descripcion" rows="3" required />
          </div>
          <div class="campo">
            <label for="d-med">Medida pedagógica</label>
            <input id="d-med" v-model="nuevaDisciplina.medidaPedagogica" placeholder="Ej. Conversación con tutor" />
          </div>
          <button type="submit" class="btn btn-primario">Registrar en historial confidencial</button>
        </form>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import api from '../services/api';
import { useUiStore } from '../stores/uiStore';

const ui = useUiStore();
const tab = ref('porteria');
const resumenDia = ref(null);
const termino = ref('');
const directorio = ref([]);
const horaRegistro = ref('07:47');

const ultimoRegistroId = ref(null);
const ultimoMensaje = ref('');
const segundosRestantes = ref(0);
let temporizadorUndo = null;

const hoyIso = new Date().toISOString().slice(0, 10);
const nuevaLicencia = ref({ estudianteId: null, fechaInicio: hoyIso, fechaFin: hoyIso, observacion: '' });
const disciplinaEstId = ref(null);
const registrosDisciplina = ref([]);
const nuevaDisciplina = ref({ categoria: '', descripcion: '', medidaPedagogica: '' });

async function cargarResumen() {
  const { data } = await api.get('/regencia/resumen-dia');
  resumenDia.value = data;
}

async function buscarDirectorio() {
  const { data } = await api.get('/regencia/directorio', { params: { q: termino.value } });
  directorio.value = data.resultados;
  if (!nuevaLicencia.value.estudianteId && directorio.value.length > 0) {
    nuevaLicencia.value.estudianteId = directorio.value[0].estudianteId;
    disciplinaEstId.value = directorio.value[0].estudianteId;
    await cargarDisciplina();
  }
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
      ultimoRegistroId.value = null;
    }
  }, 1000);
}

async function marcar(estudianteId, tipo) {
  const { data } = await api.post('/regencia/asistencia', {
    estudianteId,
    tipo,
    hora: horaRegistro.value
  });
  iniciarVentanaDeshacer(data.registro.id, data.mensaje);
  await cargarResumen();
}

async function deshacerUltimo() {
  if (!ultimoRegistroId.value) return;
  await api.delete(`/regencia/asistencia/${ultimoRegistroId.value}`);
  if (temporizadorUndo) clearInterval(temporizadorUndo);
  ultimoRegistroId.value = null;
  ui.mostrarAviso('Registro deshecho correctamente.', 'ok');
  await cargarResumen();
}

async function crearLicencia() {
  const { data } = await api.post('/regencia/licencias', nuevaLicencia.value);
  nuevaLicencia.value.observacion = '';
  ui.mostrarAviso(data.mensaje, 'ok');
  await cargarResumen();
}

async function cargarDisciplina() {
  if (!disciplinaEstId.value) return;
  const { data } = await api.get(`/regencia/disciplina/${disciplinaEstId.value}`);
  registrosDisciplina.value = data.registros;
}

async function guardarDisciplina() {
  await api.post('/regencia/disciplina', {
    estudianteId: disciplinaEstId.value,
    ...nuevaDisciplina.value
  });
  nuevaDisciplina.value = { categoria: '', descripcion: '', medidaPedagogica: '' };
  ui.mostrarAviso('Registro disciplinario guardado.', 'ok');
  await cargarDisciplina();
}

onMounted(async () => {
  await Promise.all([cargarResumen(), buscarDirectorio()]);
});
</script>
