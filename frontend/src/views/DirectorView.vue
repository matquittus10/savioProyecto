<template>
  <section>
    <div class="etiqueta-rol">Dirección General · Aprobaciones y Reportes Ejecutivos</div>
    <h2 class="card-titulo" style="font-size: 1.4rem">Panel de Dirección Institucional</h2>

    <div class="tabs">
      <button type="button" class="tab-btn" :class="{ activo: tab === 'comunicados' }" @click="tab = 'comunicados'">
        Revisar comunicados ({{ pendientes.length }} pendientes)
      </button>
      <button type="button" class="tab-btn" :class="{ activo: tab === 'reportes' }" @click="tab = 'reportes'">
        Reportes de constancia de lectura
      </button>
      <button type="button" class="tab-btn" :class="{ activo: tab === 'riesgo' }" @click="tab = 'riesgo'">
        Seguimiento de riesgo (&lt; 51)
      </button>
    </div>

    <!-- TAB 1: Aprobar o devolver comunicados (RF-03, Figura P-05) -->
    <div v-if="tab === 'comunicados'" class="card">
      <h3 class="card-titulo">Bandeja de aprobación de Dirección</h3>
      <p v-if="pendientes.length === 0" class="subtitulo">No hay comunicados pendientes de aprobación.</p>
      <div v-for="c in pendientes" :key="c.id" class="card" style="padding: 1rem">
        <span class="badge badge-ambar">Pendiente de aprobación</span>
        <h4 style="margin: 0.5rem 0 0.25rem">{{ c.titulo }}</h4>
        <div style="font-size: 0.9rem; color: var(--ids-texto-sec)">
          Para: {{ c.cursoNombre }} · Redactado por {{ c.creadorNombre }}
        </div>
        <p>{{ c.contenido }}</p>
        <div class="campo">
          <label :for="`com-${c.id}`">Comentario (obligatorio solo si se devuelve)</label>
          <input :id="`com-${c.id}`" v-model="comentarios[c.id]" placeholder="Observación para Secretaría..." />
        </div>
        <div class="fila-acciones">
          <button type="button" class="btn btn-primario" @click="revisar(c.id, 'aprobar')">Aprobar y publicar</button>
          <button type="button" class="btn btn-secundario" @click="revisar(c.id, 'devolver')">Devolver con comentario</button>
        </div>
      </div>
    </div>

    <!-- TAB 2: Reportes de constancia de lectura (RF-03) -->
    <div v-if="tab === 'reportes'" class="grid-2">
      <div class="card">
        <h3 class="card-titulo">Comunicados publicados</h3>
        <div v-for="c in publicados" :key="c.id" class="card" style="padding: 0.9rem">
          <strong>{{ c.titulo }}</strong>
          <div style="font-size: 0.88rem; color: var(--ids-texto-sec)">
            {{ c.cursoNombre }}
            <span v-if="c.esUrgentePreaprobado" class="badge badge-ambar">Urgente preaprobado</span>
          </div>
          <button type="button" class="btn btn-suave" style="margin-top: 0.5rem" @click="verReporte(c.id)">
            Ver constancia de lectura
          </button>
        </div>
      </div>

      <div class="card">
        <h3 class="card-titulo">Detalle de constancia de lectura</h3>
        <p v-if="!reporteActivo" class="subtitulo">Selecciona un comunicado publicado para ver el alcance exacto.</p>
        <div v-else>
          <div class="stat-card" style="margin-bottom: 1rem">
            <div class="stat-valor">{{ reporteActivo.porcentajeLectura }} %</div>
            <div class="stat-label">
              {{ reporteActivo.totalLeidos }} de {{ reporteActivo.totalObjetivo }} familias confirmaron lectura
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Familia / Apoderado</th>
                <th>Estado</th>
                <th>Fecha y hora exacta</th>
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
    </div>

    <!-- TAB 3: Alerta temprana < 51 -->
    <div v-if="tab === 'riesgo'" class="card">
      <h3 class="card-titulo">Alerta temprana de rezago escolar (&lt; 51 puntos)</h3>
      <p class="subtitulo">Vista interna para coordinación preventiva con asesores y familias (nunca pública).</p>
      <table>
        <thead>
          <tr>
            <th>Estudiante</th>
            <th>Curso</th>
            <th>Materia</th>
            <th>Total acumulado</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(e, idx) in riesgo" :key="idx">
            <td><strong>{{ e.nombreCompleto }}</strong></td>
            <td>{{ e.cursoNombre }}</td>
            <td>{{ e.materiaNombre }}</td>
            <td><span class="badge badge-ambar">{{ e.total }} / 100</span></td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../services/api';
import { useUiStore } from '../stores/uiStore';

const ui = useUiStore();
const tab = ref('comunicados');
const comunicados = ref([]);
const comentarios = ref({});
const reporteActivo = ref(null);
const riesgo = ref([]);

const pendientes = computed(() => comunicados.value.filter((c) => c.estado === 'pendiente_aprobacion'));
const publicados = computed(() => comunicados.value.filter((c) => c.estado === 'publicado'));

async function cargarDatos() {
  const [comRes, riesRes] = await Promise.all([
    api.get('/comunicados'),
    api.get('/academico/riesgo', { params: { trimestre: 1 } })
  ]);
  comunicados.value = comRes.data.comunicados;
  riesgo.value = riesRes.data.estudiantes;
}

async function revisar(id, accion) {
  try {
    const { data } = await api.patch(`/comunicados/${id}/revision`, {
      accion,
      comentario: comentarios.value[id] || ''
    });
    ui.mostrarAviso(data.mensaje, 'ok');
    await cargarDatos();
  } catch (err) {
    ui.mostrarAviso(err?.response?.data?.error || 'No se pudo procesar la revisión.', 'error');
  }
}

async function verReporte(id) {
  const { data } = await api.get(`/comunicados/${id}/reporte-lectura`);
  reporteActivo.value = data;
}

onMounted(cargarDatos);
</script>
