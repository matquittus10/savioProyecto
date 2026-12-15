<template>
  <section>
    <div class="etiqueta-rol">Secretaría Académica · Padrón RUDE, SIE y Ventanilla Digital</div>
    <h2 class="card-titulo" style="font-size: 1.4rem">Gestión Administrativa y Cierre SIE</h2>

    <div class="tabs">
      <button type="button" class="tab-btn" :class="{ activo: tab === 'sie' }" @click="tab = 'sie'">
        Exportación SIE y Riesgo &lt; 51
      </button>
      <button type="button" class="tab-btn" :class="{ activo: tab === 'tramites' }" @click="tab = 'tramites'">
        Bandeja de trámites ({{ tramites.length }})
      </button>
      <button type="button" class="tab-btn" :class="{ activo: tab === 'comunicados' }" @click="tab = 'comunicados'">
        Redactar comunicados
      </button>
      <button type="button" class="tab-btn" :class="{ activo: tab === 'validaciones' }" @click="tab = 'validaciones'">
        Validar contactos y retiros
      </button>
    </div>

    <!-- TAB 1: Exportación SIE sin retirados + Filtro < 51 (IT-05) -->
    <div v-if="tab === 'sie'">
      <div class="card">
        <h3 class="card-titulo">Exportación consolidada compatible con el SIE</h3>
        <p class="subtitulo">
          Genera el centralizador limpio sobre el padrón RUDE único excluyendo automáticamente estudiantes retirados (0 desfases de filas).
        </p>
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
        <button type="button" class="btn btn-primario" @click="descargarSie">
          Descargar centralizador CSV para SIE (sin retirados)
        </button>
      </div>

      <div class="card">
        <h3 class="card-titulo">Filtro rápido: Estudiantes con nota menor a 51 (previo al cierre)</h3>
        <p class="subtitulo">Total detectados: <strong>{{ estudiantesRiesgo.length }}</strong> registros en seguimiento preventivo.</p>
        <div class="tabla-wrapper">
          <table>
            <thead>
              <tr>
                <th>RUDE</th>
                <th>Estudiante</th>
                <th>Curso</th>
                <th>Materia</th>
                <th>Total</th>
                <th>Recuperación</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(e, idx) in estudiantesRiesgo" :key="idx">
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
      </div>
    </div>

    <!-- TAB 2: Bandeja de trámites (RF-05) -->
    <div v-if="tab === 'tramites'" class="card">
      <h3 class="card-titulo">Bandeja digital de trámites escolares</h3>
      <div v-for="t in tramites" :key="t.id" class="card" style="padding: 1rem">
        <div class="fila-acciones" style="justify-content: space-between">
          <strong>{{ t.tipo }} — {{ t.estudiante_nombre }} ({{ t.curso_nombre }})</strong>
          <span class="badge badge-neutro">{{ t.estado }}</span>
        </div>
        <p style="margin: 0.35rem 0">Solicitante: {{ t.apoderado_nombre }} · Código: {{ t.comprobante_codigo }}</p>
        <p style="margin: 0.25rem 0; color: var(--ids-texto-sec)">{{ t.detalle }}</p>
        <div class="fila-acciones" style="margin-top: 0.6rem">
          <button type="button" class="btn btn-suave" @click="cambiarEstadoTramite(t.id, 'en_proceso')">En proceso</button>
          <button type="button" class="btn btn-primario" @click="cambiarEstadoTramite(t.id, 'listo_retiro')">Listo para retiro</button>
          <button type="button" class="btn btn-secundario" @click="cambiarEstadoTramite(t.id, 'entregado_pdf')">Entregado en PDF</button>
        </div>
      </div>
    </div>

    <!-- TAB 3: Redacción de comunicados y plantillas urgentes preaprobadas (RF-03) -->
    <div v-if="tab === 'comunicados'" class="card">
      <h3 class="card-titulo">Redactar comunicado oficial</h3>
      <form @submit.prevent="publicarComunicado">
        <div class="campo">
          <label for="c-tit">Título</label>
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
          <textarea id="c-cont" v-model="nuevoCom.contenido" rows="4" required />
        </div>
        <div class="fila-acciones">
          <button type="submit" class="btn btn-primario" @click="nuevoCom.esUrgentePreaprobado = false">
            Enviar a aprobación de Dirección
          </button>
          <button type="submit" class="btn btn-ambar" @click="nuevoCom.esUrgentePreaprobado = true">
            Publicar plantilla urgente preaprobada (copia a Dirección)
          </button>
        </div>
      </form>
    </div>

    <!-- TAB 4: Validación de cambios telefónicos y retiros temporales (RF-08, IT-04) -->
    <div v-if="tab === 'validaciones'" class="grid-2">
      <div class="card">
        <h3 class="card-titulo">Solicitudes de cambio de teléfono</h3>
        <p v-if="cambiosContacto.length === 0" class="subtitulo">No hay solicitudes registradas.</p>
        <div v-for="c in cambiosContacto" :key="c.id" class="card" style="padding: 0.9rem">
          <strong>{{ c.apoderado_nombre }}</strong> ({{ c.estudiante_nombre }})
          <div>De <code>{{ c.telefono_anterior }}</code> a <strong>{{ c.telefono_nuevo }}</strong></div>
          <span class="badge badge-ambar">{{ c.estado }}</span>
          <div v-if="c.estado === 'pendiente_validacion'" class="fila-acciones" style="margin-top: 0.5rem">
            <button type="button" class="btn btn-primario" @click="validarContacto(c.id, 'aprobado')">Aprobar</button>
            <button type="button" class="btn btn-secundario" @click="validarContacto(c.id, 'rechazado')">Rechazar</button>
          </div>
        </div>
      </div>

      <div class="card">
        <h3 class="card-titulo">Autorizaciones temporales de retiro (hoy)</h3>
        <p v-if="retirosTemp.length === 0" class="subtitulo">No hay autorizaciones temporales registradas.</p>
        <div v-for="r in retirosTemp" :key="r.id" class="card" style="padding: 0.9rem">
          <strong>{{ r.estudiante_nombre }}</strong> — Retira: {{ r.nombre_autorizado }} (CI {{ r.ci_autorizado }})
          <div>Solicitado por: {{ r.solicitante_nombre }} · Motivo: {{ r.motivo }}</div>
          <span class="badge badge-ambar">{{ r.estado }}</span>
          <div v-if="r.estado === 'pendiente_validacion'" class="fila-acciones" style="margin-top: 0.5rem">
            <button type="button" class="btn btn-primario" @click="validarRetiro(r.id, 'aprobado')">
              Aprobar y avisar a Regencia
            </button>
            <button type="button" class="btn btn-secundario" @click="validarRetiro(r.id, 'rechazado')">Rechazar</button>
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

const ui = useUiStore();
const tab = ref('sie');
const cursos = ref([]);
const cursoSie = ref('');
const trimestreSie = ref(1);
const estudiantesRiesgo = ref([]);
const tramites = ref([]);
const cambiosContacto = ref([]);
const retirosTemp = ref([]);
const nuevoCom = ref({ titulo: '', contenido: '', cursoId: '', esUrgentePreaprobado: false });

async function cargarTodo() {
  const [curRes, trmRes, telRes, retRes] = await Promise.all([
    api.get('/academico/cursos'),
    api.get('/gestion/tramites'),
    api.get('/regencia/cambios-contacto'),
    api.get('/regencia/retiros-temporales')
  ]);
  cursos.value = curRes.data.cursos;
  tramites.value = trmRes.data.tramites;
  cambiosContacto.value = telRes.data.solicitudes;
  retirosTemp.value = retRes.data.solicitudes;
  await cargarRiesgo();
}

async function cargarRiesgo() {
  const { data } = await api.get('/academico/riesgo', {
    params: { cursoId: cursoSie.value || undefined, trimestre: trimestreSie.value }
  });
  estudiantesRiesgo.value = data.estudiantes;
}

async function descargarSie() {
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
}

async function cambiarEstadoTramite(id, estado) {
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
  const { data } = await api.get('/gestion/tramites');
  tramites.value = data.tramites;
}

async function publicarComunicado() {
  const { data } = await api.post('/comunicados', {
    titulo: nuevoCom.value.titulo,
    contenido: nuevoCom.value.contenido,
    cursoId: nuevoCom.value.cursoId || null,
    esUrgentePreaprobado: nuevoCom.value.esUrgentePreaprobado,
    enviarAAprobacion: true
  });
  nuevoCom.value = { titulo: '', contenido: '', cursoId: '', esUrgentePreaprobado: false };
  ui.mostrarAviso(data.mensaje, 'ok');
}

async function validarContacto(id, estado) {
  const { data } = await api.patch(`/regencia/cambios-contacto/${id}`, { estado });
  ui.mostrarAviso(data.mensaje, 'ok');
  const telRes = await api.get('/regencia/cambios-contacto');
  cambiosContacto.value = telRes.data.solicitudes;
}

async function validarRetiro(id, estado) {
  const { data } = await api.patch(`/regencia/retiros-temporales/${id}`, { estado });
  ui.mostrarAviso(data.mensaje, 'ok');
  const retRes = await api.get('/regencia/retiros-temporales');
  retirosTemp.value = retRes.data.solicitudes;
}

onMounted(cargarTodo);
</script>
