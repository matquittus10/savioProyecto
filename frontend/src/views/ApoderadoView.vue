<template>
  <div class="familia-dashboard">
    <DashboardPageHeader
      eyebrow="Portal Familiar · Instituto Domingo Savio"
      title="Seguimiento escolar familiar"
      :user-name="auth.usuario?.nombreCompleto || ''"
      description="Acompaña el avance académico, los avisos oficiales, la asistencia y los trámites de cada estudiante vinculado a tu cuenta."
      :date-label="fechaHoyLabel"
    />

    <!-- Selector multihijo persistente (RF-02) -->
    <DashboardAsyncState
      v-if="estadoRepresentados !== 'ready'"
      :state="estadoRepresentados"
      loading-message="Cargando los estudiantes vinculados a tu cuenta…"
      error-title="No pudimos cargar tus estudiantes vinculados"
      error-message="Revisa tu conexión e inténtalo nuevamente para ver el portal familiar."
      empty-title="Sin estudiantes vinculados"
      empty-message="No encontramos estudiantes asociados a tu cuenta familiar. Comunícate con Secretaría Académica."
      @retry="cargarTodo"
    />

    <template v-else>
      <section class="familia-selector-card" aria-label="Estudiante seleccionado">
        <div class="familia-selector-principal">
          <div>
            <span class="dashboard-kicker">Estudiante activo</span>
            <h2 class="familia-hijo-nombre">{{ hijoActivo?.nombreCompleto }}</h2>
            <p class="familia-hijo-meta">
              {{ hijoActivo?.cursoNombre }} · Vínculo: {{ hijoActivo?.parentesco }}
              <span v-if="hijoActivo?.esApoderadoNoParental"> (Apoderado no parental)</span>
            </p>
          </div>
          <span class="badge" :class="hijoActivo?.puedeRetirar ? 'badge-verde' : 'badge-ambar'">
            {{ hijoActivo?.etiquetaPermiso }}
          </span>
        </div>

        <div v-if="representados.length > 1" class="familia-selector-lista" role="group" aria-label="Cambiar de estudiante">
          <button
            v-for="h in representados"
            :key="h.estudianteId"
            type="button"
            class="btn"
            :class="h.estudianteId === estudianteSeleccionadoId ? 'btn-primario' : 'btn-suave'"
            :aria-pressed="h.estudianteId === estudianteSeleccionadoId"
            @click="seleccionarHijo(h.estudianteId)"
          >
            {{ h.nombres }} ({{ h.cursoNombre }})
          </button>
        </div>
      </section>

      <DashboardModuleNav label="Módulos del portal familiar" :items="modulos" />

      <!-- SECCIÓN 1: INICIO / RESUMEN ESCOLAR -->
      <section v-if="seccionActual === 'inicio'" class="dashboard-panel" aria-labelledby="fam-inicio-titulo">
        <div class="dashboard-panel-header">
          <div>
            <p class="dashboard-kicker">Resumen de {{ hijoActivo?.nombres }}</p>
            <h2 id="fam-inicio-titulo">Resumen escolar semanal</h2>
            <p>Vista general del seguimiento individual de {{ hijoActivo?.nombreCompleto }} sin comparativas ni rankings.</p>
          </div>
          <button type="button" class="btn btn-primario" @click="irASeccion('seguimiento')">
            Ver detalle de notas y asistencia
          </button>
        </div>

        <DashboardAsyncState
          v-if="estadoResumen !== 'ready'"
          :state="estadoResumen"
          loading-message="Cargando el resumen escolar del estudiante seleccionado…"
          error-message="No se pudo cargar el resumen de este estudiante."
          empty-title="Sin resumen disponible"
          empty-message="Todavía no hay datos académicos cargados para este estudiante."
          @retry="cargarResumenHijo"
        />

        <template v-else>
          <div v-if="resumen.asistencia.citaciones.length" class="alerta alerta-ambar" role="status">
            <strong>Citación de Regencia para {{ hijoActivo?.nombres }}:</strong>
            <div v-for="c in resumen.asistencia.citaciones" :key="c.id">{{ c.motivo }}</div>
          </div>

          <div class="dashboard-metrics-grid" aria-label="Indicadores semanales del estudiante activo">
            <DashboardMetric
              label="Materias con avance"
              :value="resumen.resumenSemanal.materiasConSeguimiento"
              context="Registradas para este estudiante"
            />
            <DashboardMetric
              label="En seguimiento (< 51)"
              :value="resumen.resumenSemanal.materiasEnProcesoRecuperable"
              context="En proceso / recuperable"
            />
            <DashboardMetric
              label="Atrasos este mes"
              :value="resumen.resumenSemanal.atrasosMesActual"
              context="Citación automática al 3.° atraso"
            />
            <DashboardMetric
              label="Licencias registradas"
              :value="resumen.asistencia.licenciasMedicas.length"
              context="Justificadas ante la institución"
            />
          </div>

          <div class="familia-inicio-grid">
            <article class="dashboard-subcard" aria-labelledby="fam-avisos-resumen-titulo">
              <p class="dashboard-kicker">Comunicación oficial</p>
              <h3 id="fam-avisos-resumen-titulo">Avisos recientes</h3>
              <DashboardAsyncState
                v-if="estadoComunicados !== 'ready'"
                :state="estadoComunicados"
                loading-message="Consultando avisos oficiales…"
                error-message="No se pudieron cargar los avisos oficiales."
                empty-title="Sin avisos publicados"
                empty-message="No hay comunicados oficiales disponibles en este momento."
                @retry="cargarComunicados"
              />
              <template v-else>
                <p class="subtitulo">
                  Tienes <strong>{{ noLeidosCount }}</strong>
                  {{ noLeidosCount === 1 ? 'aviso pendiente de lectura' : 'avisos pendientes de lectura' }}.
                </p>
                <ul class="dashboard-list">
                  <li v-for="c in comunicados.slice(0, 3)" :key="c.id" class="dashboard-list-item">
                    <div class="dashboard-list-row">
                      <strong>{{ c.titulo }}</strong>
                      <span class="badge" :class="c.leido ? 'badge-verde' : 'badge-ambar'">
                        {{ c.leido ? 'Leído' : 'No leído' }}
                      </span>
                    </div>
                    <p class="dashboard-meta">{{ c.cursoNombre }}</p>
                  </li>
                </ul>
              </template>
              <div class="dashboard-card-footer">
                <button type="button" class="btn btn-secundario" @click="irASeccion('avisos')">
                  Ir a avisos oficiales
                </button>
              </div>
            </article>

            <article class="dashboard-subcard" aria-labelledby="fam-accesos-titulo">
              <p class="dashboard-kicker">Acciones frecuentes</p>
              <h3 id="fam-accesos-titulo">Gestiones para {{ hijoActivo?.nombres }}</h3>
              <div class="dashboard-quick-actions">
                <button type="button" class="dashboard-quick-btn" @click="irASeccion('seguimiento')">
                  <strong>Notas parciales y asistencia</strong>
                  <span>Consulta dimensiones bolivianas, licencias y registros de ingreso.</span>
                </button>
                <button type="button" class="dashboard-quick-btn" @click="irASeccion('tramites')">
                  <strong>Trámites, retiro y teléfono</strong>
                  <span>Solicita documentos escolares, cambio de celular o retiro temporal.</span>
                </button>
                <button type="button" class="dashboard-quick-btn" @click="irASeccion('mensajes')">
                  <strong>Consultar a docentes</strong>
                  <span>Escribe dentro del canal oficial respetando la franja horaria docente.</span>
                </button>
              </div>
            </article>
          </div>
        </template>
      </section>

      <!-- SECCIÓN 2: NOTAS Y ASISTENCIA -->
      <section v-else-if="seccionActual === 'seguimiento'" class="dashboard-panel" aria-labelledby="fam-seg-titulo">
        <div class="dashboard-panel-header">
          <div>
            <p class="dashboard-kicker">Seguimiento de {{ hijoActivo?.nombreCompleto }}</p>
            <h2 id="fam-seg-titulo">Notas parciales y asistencia</h2>
            <p>Resultados individuales por dimensiones (Ser, Saber, Hacer, Decidir y Autoevaluación), sin rankings comparativos.</p>
          </div>
        </div>

        <DashboardAsyncState
          v-if="estadoResumen !== 'ready'"
          :state="estadoResumen"
          loading-message="Cargando notas y asistencia…"
          error-message="No se pudo cargar el seguimiento académico."
          empty-title="Sin datos registrados"
          empty-message="Aún no hay calificaciones ni registros de asistencia para este estudiante."
          @retry="cargarResumenHijo"
        />

        <template v-else>
          <article class="dashboard-subcard" aria-labelledby="fam-notas-titulo">
            <h3 id="fam-notas-titulo">Calificaciones por dimensiones</h3>
            <p v-if="resumen.calificaciones.length === 0" class="subtitulo">
              Todavía no hay calificaciones registradas para {{ hijoActivo?.nombres }}.
            </p>
            <div v-else class="tabla-wrapper">
              <table>
                <caption class="visually-hidden">
                  Calificaciones parciales de {{ hijoActivo?.nombreCompleto }}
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
                    <th scope="col">Estado pedagógico</th>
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
          </article>

          <div class="grid-2" style="margin-top: 1rem">
            <article class="dashboard-subcard" aria-labelledby="fam-lic-titulo">
              <h3 id="fam-lic-titulo">Licencias médicas justificadas</h3>
              <p v-if="resumen.asistencia.licenciasMedicas.length === 0" class="subtitulo">
                No hay licencias médicas registradas para {{ hijoActivo?.nombres }}.
              </p>
              <div v-else class="dashboard-stack">
                <div v-for="l in resumen.asistencia.licenciasMedicas" :key="l.id" class="alerta alerta-ok">
                  <strong>{{ l.fechaInicio }} al {{ l.fechaFin }}</strong>
                  <div>{{ l.observacion }}</div>
                </div>
              </div>
            </article>

            <article class="dashboard-subcard" aria-labelledby="fam-asist-titulo">
              <h3 id="fam-asist-titulo">Asistencia reciente</h3>
              <p v-if="resumen.asistencia.registrosRecientes.length === 0" class="subtitulo">
                Aún no se registran ingresos recientes.
              </p>
              <ul v-else class="dashboard-list">
                <li v-for="a in resumen.asistencia.registrosRecientes" :key="a.id" class="dashboard-list-item">
                  <div class="dashboard-list-row">
                    <strong>{{ a.fecha }} ({{ a.hora }})</strong>
                    <span class="badge" :class="a.tipo === 'presente' ? 'badge-verde' : 'badge-ambar'">
                      {{ etiquetaAsistencia(a.tipo) }}
                    </span>
                  </div>
                  <p v-if="a.faltaDosPrimerosPeriodos" class="dashboard-meta">
                    Falta a los 2 primeros períodos (ingreso posterior a 08:00).
                  </p>
                </li>
              </ul>
            </article>
          </div>
        </template>
      </section>

      <!-- SECCIÓN 3: AVISOS / COMUNICADOS -->
      <section v-else-if="seccionActual === 'avisos'" class="dashboard-panel" aria-labelledby="fam-avisos-titulo">
        <div class="dashboard-panel-header">
          <div>
            <p class="dashboard-kicker">Tablero oficial</p>
            <h2 id="fam-avisos-titulo">Comunicados institucionales</h2>
            <p>Al abrir un aviso nuevo, se registra la constancia de lectura con fecha y hora.</p>
          </div>
        </div>

        <DashboardAsyncState
          v-if="estadoComunicados !== 'ready'"
          :state="estadoComunicados"
          loading-message="Cargando comunicados oficiales…"
          error-message="No se pudieron cargar los comunicados."
          empty-title="Sin comunicados publicados"
          empty-message="Todavía no hay comunicados oficiales para tus cursos vinculados."
          @retry="cargarComunicados"
        />

        <div v-else class="dashboard-stack">
          <article v-for="c in comunicados" :key="c.id" class="dashboard-item-card">
            <div class="dashboard-list-row">
              <strong>{{ c.titulo }}</strong>
              <span class="badge" :class="c.leido ? 'badge-verde' : 'badge-ambar'">
                {{ c.leido ? `Leído (${formatearFecha(c.leidoEn)})` : 'No leído' }}
              </span>
            </div>
            <p class="dashboard-meta">{{ c.cursoNombre }}</p>
            <p v-if="comunicadoAbiertoId === c.id || c.leido" class="dashboard-desc">{{ c.contenido }}</p>
            <button
              v-if="!c.leido"
              type="button"
              class="btn btn-primario"
              :disabled="marcandoLeidoId === c.id"
              @click="abrirYMarcarLeido(c)"
            >
              {{ marcandoLeidoId === c.id ? 'Registrando lectura…' : 'Abrir aviso y confirmar lectura' }}
            </button>
          </article>
        </div>
      </section>

      <!-- SECCIÓN 4: TRÁMITES, RETIROS Y CONTACTO -->
      <section v-else-if="seccionActual === 'tramites'" class="dashboard-panel" aria-labelledby="fam-tramites-titulo">
        <div class="dashboard-panel-header">
          <div>
            <p class="dashboard-kicker">Gestiones para {{ hijoActivo?.nombreCompleto }}</p>
            <h2 id="fam-tramites-titulo">Trámites escolares, retiros y teléfono</h2>
            <p>Toda solicitud de esta sección se registra para el estudiante seleccionado actualmente.</p>
          </div>
        </div>

        <div class="grid-2">
          <article class="dashboard-subcard" aria-labelledby="fam-nuevo-tramite-titulo">
            <h3 id="fam-nuevo-tramite-titulo">Solicitar trámite escolar</h3>
            <p class="dashboard-meta">Estudiante: <strong>{{ hijoActivo?.nombreCompleto }}</strong></p>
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
              <button type="submit" class="btn btn-primario" :disabled="enviandoTramite">
                {{ enviandoTramite ? 'Enviando solicitud…' : 'Enviar solicitud' }}
              </button>
            </form>

            <h4 class="familia-subtitulo-lista">Mis trámites registrados</h4>
            <DashboardAsyncState
              v-if="estadoTramites !== 'ready'"
              :state="estadoTramites"
              loading-message="Cargando tus trámites…"
              error-message="No se pudo consultar el listado de trámites."
              empty-title="Sin trámites solicitados"
              empty-message="Cuando solicites un documento escolar, verás su estado aquí."
              @retry="cargarTramites"
            />
            <ul v-else class="dashboard-list">
              <li v-for="t in tramites" :key="t.id" class="dashboard-list-item">
                <div class="dashboard-list-row">
                  <strong>{{ etiquetaTipoTramite(t.tipo) }}</strong>
                  <span class="badge badge-neutro">{{ etiquetaEstadoTramite(t.estado) }}</span>
                </div>
                <p class="dashboard-meta">Código: {{ t.comprobante_codigo }}</p>
                <p v-if="t.observacion_secretaria" class="dashboard-desc">
                  Secretaría: {{ t.observacion_secretaria }}
                </p>
              </li>
            </ul>
          </article>

          <div class="dashboard-stack">
            <article class="dashboard-subcard" aria-labelledby="fam-retiro-titulo">
              <h3 id="fam-retiro-titulo">Autorización temporal de retiro (solo hoy)</h3>
              <p class="dashboard-meta">Estudiante: <strong>{{ hijoActivo?.nombreCompleto }}</strong></p>

              <p v-if="!hijoActivo?.puedeRetirar" class="alerta alerta-ambar" role="status">
                Tu vínculo con {{ hijoActivo?.nombres }} está configurado como
                <strong>Solo consulta académica</strong>. Solo el tutor autorizado para retiro puede emitir permisos temporales.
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
                <button type="submit" class="btn btn-primario" :disabled="enviandoRetiro">
                  {{ enviandoRetiro ? 'Enviando autorización…' : 'Solicitar autorización por hoy' }}
                </button>
              </form>
            </article>

            <article class="dashboard-subcard" aria-labelledby="fam-tel-titulo">
              <h3 id="fam-tel-titulo">Proponer cambio de número telefónico</h3>
              <p class="dashboard-meta">
                La actualización para {{ hijoActivo?.nombres }} queda pendiente hasta ser validada por Secretaría.
              </p>
              <form @submit.prevent="solicitarCambioTelefono">
                <div class="campo">
                  <label for="tel-nuevo">Nuevo celular (8 dígitos)</label>
                  <input
                    id="tel-nuevo"
                    v-model="cambioTel.telefonoNuevo"
                    inputmode="numeric"
                    required
                    placeholder="Ej. 71529999"
                  />
                </div>
                <button type="submit" class="btn btn-secundario" :disabled="enviandoTelefono">
                  {{ enviandoTelefono ? 'Enviando solicitud…' : 'Enviar a validación de Secretaría' }}
                </button>
              </form>
            </article>
          </div>
        </div>
      </section>

      <!-- SECCIÓN 5: DOCENTES Y CITAS -->
      <section v-else-if="seccionActual === 'mensajes'" class="dashboard-panel" aria-labelledby="fam-mensajes-titulo">
        <div class="dashboard-panel-header">
          <div>
            <p class="dashboard-kicker">Canal institucional</p>
            <h2 id="fam-mensajes-titulo">Docentes y solicitudes de cita</h2>
            <p>
              Las consultas sobre {{ hijoActivo?.nombreCompleto }} se entregan dentro del horario laboral del docente. Si escribes fuera de horario, tu mensaje queda encolado hasta el siguiente horario hábil.
            </p>
          </div>
        </div>

        <div class="grid-2">
          <article class="dashboard-subcard" aria-labelledby="fam-form-msg-titulo">
            <h3 id="fam-form-msg-titulo">Consultar a un docente o pedir cita</h3>
            <DashboardAsyncState
              v-if="estadoDocentes !== 'ready'"
              :state="estadoDocentes"
              loading-message="Cargando docentes y horarios de atención…"
              error-message="No se pudo cargar la lista de docentes."
              empty-title="Sin docentes disponibles"
              empty-message="Todavía no hay horarios de atención publicados."
              @retry="cargarDocentesHorarios"
            />
            <form v-else @submit.prevent="enviarMensaje">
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
              <button type="submit" class="btn btn-primario" :disabled="enviandoMensaje">
                {{ enviandoMensaje ? 'Enviando consulta…' : 'Enviar por canal institucional' }}
              </button>
            </form>
          </article>

          <article class="dashboard-subcard" aria-labelledby="fam-lista-msg-titulo">
            <h3 id="fam-lista-msg-titulo">Mis consultas enviadas</h3>
            <DashboardAsyncState
              v-if="estadoMensajes !== 'ready'"
              :state="estadoMensajes"
              loading-message="Cargando tus consultas…"
              error-message="No se pudieron cargar tus mensajes."
              empty-title="Sin consultas enviadas"
              empty-message="Aquí verás las consultas que envíes y las respuestas de cada docente."
              @retry="cargarMensajes"
            />
            <div v-else class="dashboard-stack">
              <article v-for="m in mensajes" :key="m.id" class="dashboard-item-card">
                <div class="dashboard-list-row">
                  <strong>{{ m.asunto }}</strong>
                  <span class="badge" :class="m.estado === 'respondido' ? 'badge-verde' : 'badge-ambar'">
                    {{ etiquetaEstadoMensaje(m.estado) }}
                  </span>
                </div>
                <p class="dashboard-meta">Docente: {{ m.docente_nombre }}</p>
                <p class="dashboard-desc">{{ m.contenido }}</p>
                <p v-if="m.respuesta" class="alerta alerta-ok">Respuesta docente: {{ m.respuesta }}</p>
              </article>
            </div>
          </article>
        </div>
      </section>

      <!-- SECCIÓN 6: CALENDARIO -->
      <section v-else-if="seccionActual === 'calendario'" class="dashboard-panel" aria-labelledby="fam-cal-titulo">
        <div class="dashboard-panel-header">
          <div>
            <p class="dashboard-kicker">Agenda institucional</p>
            <h2 id="fam-cal-titulo">Calendario académico unificado</h2>
            <p>Fechas importantes de exámenes, entregas, actos cívicos y cierres trimestrales.</p>
          </div>
        </div>

        <DashboardAsyncState
          v-if="estadoCalendario !== 'ready'"
          :state="estadoCalendario"
          loading-message="Cargando calendario académico…"
          error-message="No se pudo cargar el calendario."
          empty-title="Sin actividades programadas"
          empty-message="Aún no hay eventos cargados en el calendario académico."
          @retry="cargarCalendario"
        />

        <ul v-else class="dashboard-list">
          <li v-for="ev in eventosOrdenados" :key="ev.id" class="dashboard-list-item">
            <div class="dashboard-list-row">
              <strong>{{ ev.fecha }} · {{ ev.titulo }}</strong>
              <span class="badge badge-neutro">{{ etiquetaTipoEvento(ev.tipo) }}</span>
            </div>
            <p class="dashboard-meta">
              {{ ev.curso_nombre }}<span v-if="ev.materia_nombre"> · {{ ev.materia_nombre }}</span>
            </p>
            <p v-if="ev.descripcion" class="dashboard-desc">{{ ev.descripcion }}</p>
          </li>
        </ul>
      </section>
    </template>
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

const representados = ref([]);
const estudianteSeleccionadoId = ref(null);
const resumen = ref(null);
const comunicados = ref([]);
const comunicadoAbiertoId = ref(null);
const tramites = ref([]);
const docentesHorarios = ref([]);
const mensajes = ref([]);
const calendario = ref([]);

const estadoRepresentados = ref('loading');
const estadoResumen = ref('loading');
const estadoComunicados = ref('loading');
const estadoTramites = ref('loading');
const estadoDocentes = ref('loading');
const estadoMensajes = ref('loading');
const estadoCalendario = ref('loading');

const secuenciaResumen = ref(0);
const marcandoLeidoId = ref(null);
const enviandoTramite = ref(false);
const enviandoRetiro = ref(false);
const enviandoTelefono = ref(false);
const enviandoMensaje = ref(false);

const nuevoTramite = ref({ tipo: 'certificado_estudios', detalle: '' });
const nuevoRetiro = ref({ nombreAutorizado: '', parentesco: '', ciAutorizado: '', motivo: '' });
const cambioTel = ref({ telefonoNuevo: '' });
const nuevoMensaje = ref({ docenteId: null, asunto: '', contenido: '' });

const hijoActivo = computed(() =>
  representados.value.find((r) => r.estudianteId === estudianteSeleccionadoId.value) || null
);

const noLeidosCount = computed(() => comunicados.value.filter((c) => !c.leido).length);

const modulos = computed(() => [
  { value: 'inicio', label: 'Inicio' },
  { value: 'seguimiento', label: 'Notas y asistencia' },
  {
    value: 'avisos',
    label: noLeidosCount.value > 0 ? `Avisos (${noLeidosCount.value})` : 'Avisos',
    ariaLabel: noLeidosCount.value > 0 ? `Avisos, ${noLeidosCount.value} sin leer` : 'Avisos'
  },
  { value: 'tramites', label: 'Trámites y retiros' },
  { value: 'mensajes', label: 'Docentes y citas' },
  { value: 'calendario', label: 'Calendario' }
]);

const seccionActual = computed(() => {
  const valor = route.query.seccion;
  return modulos.value.some((m) => m.value === valor) ? valor : 'inicio';
});

const eventosOrdenados = computed(() =>
  [...calendario.value].sort((a, b) => String(a.fecha || '').localeCompare(String(b.fecha || '')))
);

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
  entregado_pdf: 'Entregado en digital'
};

const ETIQUETAS_EVENTO = {
  examen: 'Examen',
  entrega: 'Entrega',
  acto_civico: 'Acto cívico',
  cierre_trimestral: 'Cierre trimestral'
};

function etiquetaTipoTramite(tipo) {
  return ETIQUETAS_TRAMITE[tipo] || tipo;
}

function etiquetaEstadoTramite(estado) {
  return ETIQUETAS_ESTADO_TRAMITE[estado] || estado;
}

function etiquetaTipoEvento(tipo) {
  return ETIQUETAS_EVENTO[tipo] || tipo || 'Actividad';
}

function etiquetaAsistencia(tipo) {
  if (tipo === 'presente') return 'Presente';
  if (tipo === 'atraso') return 'Atraso';
  if (tipo === 'falta') return 'Falta';
  return tipo;
}

function etiquetaEstadoMensaje(estado) {
  if (estado === 'encolado_fuera_horario') return 'Encolado hasta siguiente horario hábil';
  if (estado === 'respondido') return 'Respondido';
  if (estado === 'entregado') return 'Entregado';
  return estado;
}

function formatearFecha(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' });
}

function irASeccion(seccion) {
  router.push({ path: route.path, query: { ...route.query, seccion } });
}

function limpiarFormulariosPorCambioHijo() {
  nuevoTramite.value.detalle = '';
  nuevoRetiro.value = { nombreAutorizado: '', parentesco: '', ciAutorizado: '', motivo: '' };
  cambioTel.value.telefonoNuevo = '';
}

async function cargarResumenHijo() {
  if (!estudianteSeleccionadoId.value) {
    resumen.value = null;
    estadoResumen.value = 'empty';
    return;
  }
  const secuencia = ++secuenciaResumen.value;
  resumen.value = null;
  estadoResumen.value = 'loading';
  try {
    const { data } = await api.get(`/portal/estudiantes/${estudianteSeleccionadoId.value}/resumen`);
    if (secuencia !== secuenciaResumen.value) return;
    resumen.value = data;
    estadoResumen.value = data ? 'ready' : 'empty';
  } catch (err) {
    if (secuencia !== secuenciaResumen.value) return;
    resumen.value = null;
    estadoResumen.value = 'error';
    ui.mostrarAviso(err?.response?.data?.error || 'No se pudo cargar el resumen del estudiante.', 'error');
  }
}

async function cargarComunicados() {
  estadoComunicados.value = 'loading';
  try {
    const { data } = await api.get('/comunicados');
    comunicados.value = data.comunicados || [];
    estadoComunicados.value = comunicados.value.length ? 'ready' : 'empty';
  } catch (_err) {
    comunicados.value = [];
    estadoComunicados.value = 'error';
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

async function cargarDocentesHorarios() {
  estadoDocentes.value = 'loading';
  try {
    const { data } = await api.get('/gestion/docentes-horarios');
    docentesHorarios.value = data.docentes || [];
    if (docentesHorarios.value.length > 0 && !nuevoMensaje.value.docenteId) {
      nuevoMensaje.value.docenteId = docentesHorarios.value[0].docente_id;
    }
    estadoDocentes.value = docentesHorarios.value.length ? 'ready' : 'empty';
  } catch (_err) {
    docentesHorarios.value = [];
    estadoDocentes.value = 'error';
  }
}

async function cargarMensajes() {
  estadoMensajes.value = 'loading';
  try {
    const { data } = await api.get('/gestion/mensajes');
    mensajes.value = data.mensajes || [];
    estadoMensajes.value = mensajes.value.length ? 'ready' : 'empty';
  } catch (_err) {
    mensajes.value = [];
    estadoMensajes.value = 'error';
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

async function cargarTodo() {
  estadoRepresentados.value = 'loading';
  try {
    const repRes = await api.get('/portal/representados');
    representados.value = repRes.data.representados || [];
    if (!representados.value.length) {
      estadoRepresentados.value = 'empty';
      return;
    }
    estadoRepresentados.value = 'ready';
    if (!representados.value.some((r) => r.estudianteId === estudianteSeleccionadoId.value)) {
      estudianteSeleccionadoId.value = representados.value[0].estudianteId;
    }
    await Promise.allSettled([
      cargarResumenHijo(),
      cargarComunicados(),
      cargarTramites(),
      cargarDocentesHorarios(),
      cargarMensajes(),
      cargarCalendario()
    ]);
  } catch (err) {
    representados.value = [];
    estadoRepresentados.value = 'error';
    ui.mostrarAviso(err?.response?.data?.error || 'No se pudo cargar el portal familiar.', 'error');
  }
}

async function seleccionarHijo(id) {
  if (id === estudianteSeleccionadoId.value && estadoResumen.value === 'ready') return;
  estudianteSeleccionadoId.value = id;
  limpiarFormulariosPorCambioHijo();
  await cargarResumenHijo();
}

async function abrirYMarcarLeido(com) {
  marcandoLeidoId.value = com.id;
  comunicadoAbiertoId.value = com.id;
  try {
    const { data } = await api.post(`/comunicados/${com.id}/leer`);
    com.leido = true;
    com.leidoEn = data.leidoEn;
    ui.mostrarAviso('Constancia de lectura registrada.', 'ok');
  } catch (err) {
    ui.mostrarAviso(err?.response?.data?.error || 'No se pudo registrar la lectura del aviso.', 'error');
  } finally {
    marcandoLeidoId.value = null;
  }
}

async function crearTramite() {
  if (!estudianteSeleccionadoId.value || enviandoTramite.value) return;
  enviandoTramite.value = true;
  try {
    const { data } = await api.post('/gestion/tramites', {
      estudianteId: estudianteSeleccionadoId.value,
      ...nuevoTramite.value
    });
    tramites.value.unshift(data.tramite);
    estadoTramites.value = 'ready';
    nuevoTramite.value.detalle = '';
    ui.mostrarAviso(data.mensaje || 'Trámite registrado correctamente.', 'ok');
  } catch (err) {
    ui.mostrarAviso(err?.response?.data?.error || 'No se pudo registrar el trámite.', 'error');
  } finally {
    enviandoTramite.value = false;
  }
}

async function solicitarRetiroTemporal() {
  if (!estudianteSeleccionadoId.value || !hijoActivo.value?.puedeRetirar || enviandoRetiro.value) return;
  enviandoRetiro.value = true;
  try {
    const { data } = await api.post('/regencia/retiros-temporales', {
      estudianteId: estudianteSeleccionadoId.value,
      ...nuevoRetiro.value
    });
    nuevoRetiro.value = { nombreAutorizado: '', parentesco: '', ciAutorizado: '', motivo: '' };
    ui.mostrarAviso(data.mensaje || 'Autorización temporal enviada a Secretaría.', 'ok');
  } catch (err) {
    ui.mostrarAviso(err?.response?.data?.error || 'No se pudo registrar la autorización.', 'error');
  } finally {
    enviandoRetiro.value = false;
  }
}

async function solicitarCambioTelefono() {
  if (!estudianteSeleccionadoId.value || enviandoTelefono.value) return;
  enviandoTelefono.value = true;
  try {
    const { data } = await api.post('/regencia/cambios-contacto', {
      estudianteId: estudianteSeleccionadoId.value,
      telefonoNuevo: cambioTel.value.telefonoNuevo
    });
    cambioTel.value.telefonoNuevo = '';
    ui.mostrarAviso(data.mensaje || 'Solicitud enviada a validación de Secretaría.', 'ok');
  } catch (err) {
    ui.mostrarAviso(err?.response?.data?.error || 'Teléfono inválido o no pudo enviarse la solicitud.', 'error');
  } finally {
    enviandoTelefono.value = false;
  }
}

async function enviarMensaje() {
  if (!estudianteSeleccionadoId.value || enviandoMensaje.value) return;
  enviandoMensaje.value = true;
  try {
    const { data } = await api.post('/gestion/mensajes', {
      estudianteId: estudianteSeleccionadoId.value,
      ...nuevoMensaje.value
    });
    nuevoMensaje.value.asunto = '';
    nuevoMensaje.value.contenido = '';
    ui.mostrarAviso(data.mensajeConfirmacion || 'Consulta enviada correctamente.', 'ok');
    await cargarMensajes();
  } catch (err) {
    ui.mostrarAviso(err?.response?.data?.error || 'No se pudo enviar tu consulta.', 'error');
  } finally {
    enviandoMensaje.value = false;
  }
}

onMounted(cargarTodo);
</script>

<style scoped>
.familia-selector-card {
  margin-bottom: 1rem;
  padding: 1.15rem 1.25rem;
  background: #fff;
  border: 1px solid var(--ids-borde);
  border-left: 4px solid var(--ids-verde);
  border-radius: 14px;
}

.familia-selector-principal {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem 1.25rem;
}

.familia-hijo-nombre {
  margin: 0.2rem 0 0;
  color: var(--ids-verde-oscuro);
  font-size: 1.25rem;
  line-height: 1.25;
}

.familia-hijo-meta {
  margin: 0.25rem 0 0;
  color: var(--ids-texto-sec);
  font-size: 0.95rem;
}

.familia-selector-lista {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
  margin-top: 0.9rem;
  padding-top: 0.85rem;
  border-top: 1px solid var(--ids-borde);
}

.familia-inicio-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 310px), 1fr));
  gap: 1rem;
  margin-top: 1.25rem;
}

.familia-subtitulo-lista {
  margin: 1.25rem 0 0.65rem;
  color: var(--ids-verde-oscuro);
  font-size: 1rem;
}
</style>
