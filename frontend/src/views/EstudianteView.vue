<template>
  <section v-if="resumen">
    <div class="etiqueta-rol">Estudiante de Secundaria</div>
    <h2 class="card-titulo" style="font-size: 1.4rem">
      {{ resumen.estudiante.nombreCompleto }} — {{ resumen.estudiante.cursoNombre }}
    </h2>
    <p class="subtitulo">RUDE: {{ resumen.estudiante.rude }} · Seguimiento personal privado (sin rankings).</p>

    <div class="tabs">
      <button type="button" class="tab-btn" :class="{ activo: tab === 'notas' }" @click="tab = 'notas'">Mis notas</button>
      <button type="button" class="tab-btn" :class="{ activo: tab === 'agenda' }" @click="tab = 'agenda'">
        Calendario y guías
      </button>
      <button type="button" class="tab-btn" :class="{ activo: tab === 'licencias' }" @click="tab = 'licencias'">
        Asistencia y licencias
      </button>
    </div>

    <div v-if="tab === 'notas'" class="card">
      <h3 class="card-titulo">Mi avance por dimensiones</h3>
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
              <th>Estado</th>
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
    </div>

    <div v-if="tab === 'agenda'" class="grid-2">
      <div class="card">
        <h3 class="card-titulo">Próximos exámenes y entregas</h3>
        <div v-for="ev in calendario" :key="ev.id" style="border-bottom: 1px solid var(--ids-borde); padding: 0.6rem 0">
          <strong>{{ ev.fecha }} · {{ ev.titulo }}</strong>
          <div style="font-size: 0.9rem; color: var(--ids-texto-sec)">
            {{ ev.materia_nombre || 'General' }} — {{ ev.descripcion }}
          </div>
        </div>
      </div>

      <div class="card">
        <h3 class="card-titulo">Guías livianas descargables</h3>
        <div v-for="g in guias" :key="g.id" class="card" style="padding: 0.9rem">
          <strong>{{ g.titulo }}</strong>
          <div style="font-size: 0.88rem; color: var(--ids-texto-sec)">
            {{ g.materia_nombre }} · {{ g.tamano_kb }} KB
          </div>
          <p style="margin: 0.4rem 0">{{ g.descripcion }}</p>
          <button type="button" class="btn btn-secundario" @click="descargarGuia(g)">
            Descargar guía liviana ({{ g.tamano_kb }} KB)
          </button>
        </div>
      </div>
    </div>

    <div v-if="tab === 'licencias'" class="card">
      <h3 class="card-titulo">Mis licencias médicas justificadas</h3>
      <p v-if="resumen.asistencia.licenciasMedicas.length === 0" class="subtitulo">No registras licencias recientes.</p>
      <div v-for="l in resumen.asistencia.licenciasMedicas" :key="l.id" class="alerta alerta-ok">
        Justificada del {{ l.fechaInicio }} al {{ l.fechaFin }}: {{ l.observacion }}
      </div>
      <h4>Asistencia reciente</h4>
      <ul>
        <li v-for="a in resumen.asistencia.registrosRecientes" :key="a.id">
          {{ a.fecha }} ({{ a.hora }}): {{ a.tipo }}
        </li>
      </ul>
    </div>
  </section>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import api from '../services/api';

const tab = ref('notas');
const resumen = ref(null);
const calendario = ref([]);
const guias = ref([]);

function descargarGuia(guia) {
  const blob = new Blob([guia.contenido_texto], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = guia.archivo_nombre;
  enlace.click();
  URL.revokeObjectURL(url);
}

onMounted(async () => {
  const [resData, calData, guiData] = await Promise.all([
    api.get('/portal/mi-resumen'),
    api.get('/gestion/calendario'),
    api.get('/gestion/guias')
  ]);
  resumen.value = resData.data;
  calendario.value = calData.data.eventos;
  guias.value = guiData.data.guias;
});
</script>
