<template>
  <div class="docente-dashboard">
    <DashboardPageHeader
      eyebrow="Instituto Domingo Savio · Nivel Secundario"
      title="Espacio docente"
      :user-name="auth.usuario?.nombreCompleto || ''"
      description="Organiza tus cursos, acompaña el avance de tus estudiantes y atiende las tareas de tu materia."
    />

    <div v-if="hayBorradorPendiente || hayConfirmacionServidor" class="docente-borrador-global">
      <DashboardSaveState :status="estadoGuardado" />
      <button
        v-if="seccionActual === 'calificaciones' && estadoGuardado !== 'sending'"
        type="button"
        class="docente-boton-secundario"
        @click="guardarPlanilla"
      >
        Sincronizar ahora
      </button>
    </div>

    <DashboardModuleNav label="Módulos docentes" :items="modulos" />

    <section v-if="seccionActual === 'inicio'" class="docente-seccion" aria-labelledby="docente-inicio-titulo">
      <div class="docente-encabezado-seccion">
        <div>
          <p class="docente-kicker">Tu jornada</p>
          <h2 id="docente-inicio-titulo">Inicio</h2>
          <p>Continúa una tarea o elige un curso asignado.</p>
        </div>
        <button
          v-if="asignaciones.length"
          type="button"
          class="docente-boton-principal"
          @click="irASeccion('calificaciones')"
        >
          Continuar con la planilla
        </button>
      </div>

      <DashboardAsyncState
        v-if="estadoAsignaciones !== 'ready'"
        :state="estadoAsignaciones"
        loading-message="Cargando tus asignaciones…"
        error-message="No se pudieron cargar tus cursos. Puedes intentarlo nuevamente."
        empty-message="Todavía no tienes cursos o materias asignadas."
        @retry="cargarInicial"
      />
      <template v-else>
        <div class="docente-resumen">
          <DashboardMetric label="Materias asignadas" :value="asignaciones.length" context="Según tus asignaciones actuales" />
          <div class="docente-resumen-contexto">
            <span class="docente-kicker">Planilla seleccionada</span>
            <strong v-if="asignacionActual">{{ asignacionActual.curso_nombre }} · {{ asignacionActual.materia_nombre }}</strong>
            <span v-else>Selecciona un curso para comenzar</span>
            <span>Trimestre {{ trimestre }} · los datos corresponden a la selección actual</span>
          </div>
        </div>

        <div class="docente-accesos-rapidos" aria-label="Accesos rápidos">
          <button type="button" @click="irASeccion('calificaciones')">Registrar calificaciones</button>
          <button type="button" @click="irASeccion('csv')">Importar calificaciones</button>
          <button type="button" @click="irASeccion('agenda')">Publicar guía o evento</button>
        </div>

        <div class="docente-listado-heading">
          <div>
            <h3>Mis cursos y materias</h3>
            <p>Asignaciones disponibles en tu cuenta.</p>
          </div>
          <button type="button" class="docente-boton-secundario" @click="irASeccion('cursos')">Ver mis cursos</button>
        </div>
        <ul class="docente-asignaciones-resumen">
          <li v-for="asignacion in asignaciones.slice(0, 3)" :key="asignacion.id">
            <strong>{{ asignacion.curso_nombre }}</strong>
            <span>{{ asignacion.materia_nombre }}</span>
          </li>
        </ul>
      </template>
    </section>

    <section v-else-if="seccionActual === 'cursos'" class="docente-seccion" aria-labelledby="docente-cursos-titulo">
      <div class="docente-encabezado-seccion">
        <div>
          <p class="docente-kicker">Contexto académico</p>
          <h2 id="docente-cursos-titulo">Mis cursos</h2>
          <p>Elige una asignación para abrir su planilla de calificaciones.</p>
        </div>
      </div>
      <DashboardAsyncState
        v-if="estadoAsignaciones !== 'ready'"
        :state="estadoAsignaciones"
        loading-message="Cargando tus asignaciones…"
        error-message="No se pudieron cargar tus cursos. Puedes intentarlo nuevamente."
        empty-message="Todavía no tienes cursos o materias asignadas."
        @retry="cargarInicial"
      />
      <ul v-else class="docente-cursos-lista">
        <li v-for="asignacion in asignaciones" :key="asignacion.id" class="docente-curso-fila">
          <div>
            <span class="docente-kicker">{{ asignacion.curso_nombre }}</span>
            <h3>{{ asignacion.materia_nombre }}</h3>
          </div>
          <button type="button" class="docente-boton-principal" @click="seleccionarAsignacion(asignacion)">
            Abrir planilla
          </button>
        </li>
      </ul>
    </section>

    <section v-else-if="seccionActual === 'calificaciones'" class="docente-seccion" aria-labelledby="docente-calificaciones-titulo">
      <div class="docente-encabezado-seccion">
        <div>
          <p class="docente-kicker">Registro académico</p>
          <h2 id="docente-calificaciones-titulo">Calificaciones</h2>
          <p>Edita las dimensiones de la asignación seleccionada y guarda los cambios.</p>
        </div>
      </div>

      <div class="docente-controles-planilla">
        <div class="campo">
          <label for="sel-asig">Curso y materia asignada</label>
          <select id="sel-asig" v-model="asignacionSeleccionada" :disabled="!asignaciones.length" @change="cargarPlanilla">
            <option v-for="asignacion in asignaciones" :key="asignacion.id" :value="`${asignacion.curso_id}:${asignacion.materia_id}`">
              {{ asignacion.curso_nombre }} — {{ asignacion.materia_nombre }}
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
        <button type="button" class="docente-boton-secundario docente-control-conexion" @click="alternarConexionDemo">
          {{ sinConexion ? 'Restablecer conexión (demostración)' : 'Simular modo sin conexión (demostración)' }}
        </button>
      </div>

      <div v-if="asignacionActual" class="docente-planilla-contexto">
        <strong>{{ asignacionActual.curso_nombre }} · {{ asignacionActual.materia_nombre }}</strong>
        <span>{{ filas.length }} estudiantes activos · se excluyen estudiantes retirados</span>
      </div>

      <DashboardSaveState v-if="hayBorradorPendiente || hayConfirmacionServidor" :status="estadoGuardado" />
      <div v-if="erroresPlanilla.length" class="docente-alerta docente-alerta-error" role="alert">
        <strong>Revisa los puntajes antes de guardar:</strong>
        <ul><li v-for="(error, indice) in erroresPlanilla" :key="indice">{{ error }}</li></ul>
      </div>

      <DashboardAsyncState
        v-if="estadoPlanilla !== 'ready'"
        :state="estadoPlanilla"
        loading-message="Cargando la planilla…"
        error-message="No se pudo cargar esta planilla. Revisa tu conexión e inténtalo otra vez."
        empty-message="No hay estudiantes activos en esta asignación."
        @retry="reintentarPlanilla"
      />
      <template v-else>
        <div class="docente-tabla-ayuda">
          <span>Las calificaciones se organizan por dimensiones sobre 100 puntos.</span>
          <button type="button" class="docente-enlace-boton" @click="irASeccion('dimensiones')">Consultar dimensiones</button>
        </div>
        <div class="tabla-wrapper docente-tabla-wrapper">
          <table class="docente-tabla">
            <caption class="visually-hidden">Calificaciones por dimensiones para {{ asignacionActual?.curso_nombre }} · {{ asignacionActual?.materia_nombre }}</caption>
            <thead>
              <tr>
                <th scope="col">Estudiante / RUDE</th>
                <th scope="col">Ser (5)</th>
                <th scope="col">Saber (45)</th>
                <th scope="col">Hacer (40)</th>
                <th scope="col">Decidir (5)</th>
                <th scope="col">Autoevaluación (5)</th>
                <th scope="col">Total (100)</th>
                <th scope="col">Recuperación</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="fila in filas" :key="fila.estudianteId">
                <td class="docente-estudiante">
                  <strong>{{ fila.apellidos }}, {{ fila.nombres }}</strong>
                  <span>RUDE: {{ fila.rude }}</span>
                  <span v-if="fila.licenciaMedicaVigente" class="docente-licencia">
                    Licencia vigente hoy · {{ fila.licenciaMedicaVigente.observacion }}
                  </span>
                </td>
                <td><input v-model.number="fila.ser" class="input-nota" type="number" min="0" max="5" :aria-label="`Ser de ${fila.nombres} ${fila.apellidos}`" @input="alEditarNota" /></td>
                <td><input v-model.number="fila.saber" class="input-nota" type="number" min="0" max="45" :aria-label="`Saber de ${fila.nombres} ${fila.apellidos}`" @input="alEditarNota" /></td>
                <td><input v-model.number="fila.hacer" class="input-nota" type="number" min="0" max="40" :aria-label="`Hacer de ${fila.nombres} ${fila.apellidos}`" @input="alEditarNota" /></td>
                <td><input v-model.number="fila.decidir" class="input-nota" type="number" min="0" max="5" :aria-label="`Decidir de ${fila.nombres} ${fila.apellidos}`" @input="alEditarNota" /></td>
                <td><input v-model.number="fila.autoevaluacion" class="input-nota" type="number" min="0" max="5" :aria-label="`Autoevaluación de ${fila.nombres} ${fila.apellidos}`" @input="alEditarNota" /></td>
                <td>
                  <strong>{{ calcularTotalFila(fila) }} / 100</strong>
                  <span class="docente-etiqueta-nota" :class="calcularTotalFila(fila) < 51 ? 'nota-en-proceso' : 'nota-avance'">
                    {{ calcularTotalFila(fila) < 51 ? 'En proceso / recuperable' : 'En proceso / buen avance' }}
                  </span>
                </td>
                <td>
                  <input v-model="fila.recuperacionPedagogica" type="checkbox" :aria-label="`Marcar recuperación pedagógica de ${fila.nombres} ${fila.apellidos}`" @change="alEditarNota" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="docente-barra-acciones">
          <span>Los cambios se conservan primero en este dispositivo.</span>
          <button type="button" class="docente-boton-principal" :disabled="guardando" @click="guardarPlanilla">
            {{ guardando ? 'Enviando calificaciones…' : 'Guardar cambios' }}
          </button>
        </div>
      </template>
    </section>

    <section v-else-if="seccionActual === 'dimensiones'" class="docente-seccion" aria-labelledby="docente-dimensiones-titulo">
      <div class="docente-encabezado-seccion">
        <div>
          <p class="docente-kicker">Criterios vigentes</p>
          <h2 id="docente-dimensiones-titulo">Dimensiones de evaluación</h2>
          <p>Consulta los topes que se aplican al registrar calificaciones.</p>
        </div>
        <button type="button" class="docente-boton-principal" @click="irASeccion('calificaciones')">Ir a la planilla</button>
      </div>
      <div class="docente-dimensiones-tabla-wrapper">
        <table class="docente-dimensiones-tabla">
          <caption class="visually-hidden">Dimensiones y puntajes máximos definidos para la evaluación</caption>
          <thead><tr><th scope="col">Dimensión</th><th scope="col">Puntaje máximo</th><th scope="col">Registro</th></tr></thead>
          <tbody>
            <tr v-for="dimension in dimensiones" :key="dimension.clave">
              <th scope="row">{{ dimension.nombre }}</th>
              <td>{{ dimension.maximo }} puntos</td>
              <td>Se edita en la planilla del curso y materia seleccionados.</td>
            </tr>
            <tr class="docente-total-dimensiones"><th scope="row">Total</th><td>100 puntos</td><td>La validación conserva los topes de cada dimensión.</td></tr>
          </tbody>
        </table>
      </div>
      <p class="docente-ayuda-dominio">Los parciales menores a 51 se identifican como “En proceso / recuperable”. No se muestran comparaciones ni posiciones entre estudiantes.</p>
    </section>

    <section v-else-if="seccionActual === 'csv'" class="docente-seccion" aria-labelledby="docente-csv-titulo">
      <div class="docente-encabezado-seccion">
        <div>
          <p class="docente-kicker">Carga por RUDE</p>
          <h2 id="docente-csv-titulo">Importar calificaciones CSV</h2>
          <p>Selecciona o pega un CSV de la asignación activa. La plataforma valida las filas antes de guardar.</p>
        </div>
      </div>

      <div class="docente-csv-contexto">
        <div class="campo">
          <label for="csv-asignacion">Curso y materia</label>
          <select id="csv-asignacion" v-model="asignacionSeleccionada">
            <option v-for="asignacion in asignaciones" :key="asignacion.id" :value="`${asignacion.curso_id}:${asignacion.materia_id}`">
              {{ asignacion.curso_nombre }} — {{ asignacion.materia_nombre }}
            </option>
          </select>
        </div>
        <div class="campo">
          <label for="csv-trimestre">Trimestre</label>
          <select id="csv-trimestre" v-model.number="trimestre">
            <option :value="1">1.° Trimestre</option><option :value="2">2.° Trimestre</option><option :value="3">3.° Trimestre</option>
          </select>
        </div>
      </div>
      <DashboardAsyncState
        v-if="estadoAsignaciones !== 'ready'"
        :state="estadoAsignaciones"
        loading-message="Cargando tus asignaciones…"
        error-message="No se pudieron cargar tus asignaciones."
        empty-message="No tienes asignaciones disponibles para importar calificaciones."
        @retry="cargarInicial"
      />

      <div v-else class="docente-csv-panel">
        <div class="campo">
          <label for="csv-archivo">Seleccionar archivo CSV</label>
          <input id="csv-archivo" type="file" accept=".csv,text/csv" @change="cargarArchivoCsv" />
          <small v-if="archivoCsvNombre">Archivo seleccionado: {{ archivoCsvNombre }}</small>
          <small v-else>También puedes pegar el contenido en el campo siguiente.</small>
        </div>
        <div class="campo">
          <label for="csv-texto">Contenido CSV</label>
          <textarea id="csv-texto" v-model="csvContenido" rows="8" spellcheck="false" placeholder="rude,ser,saber,hacer,decidir,autoevaluacion" @input="actualizarContenidoCsv" />
          <small>Columnas esperadas: <code>rude,ser,saber,hacer,decidir,autoevaluacion</code>.</small>
        </div>
        <div v-if="csvContenido.trim()" class="docente-csv-vista-previa" aria-live="polite">
          <div class="docente-listado-heading">
            <div><h3>Vista previa</h3><p>{{ filasCsvVista.length }} filas de datos; la validación final la realiza la plataforma.</p></div>
            <button type="button" class="docente-boton-secundario" @click="prepararImportacion">Revisar e importar</button>
          </div>
          <div class="tabla-wrapper">
            <table class="docente-vista-previa-tabla">
              <thead><tr><th scope="col">RUDE</th><th scope="col">Ser</th><th scope="col">Saber</th><th scope="col">Hacer</th><th scope="col">Decidir</th><th scope="col">Autoevaluación</th></tr></thead>
              <tbody>
                <tr v-for="(fila, indice) in filasCsvVista.slice(0, 5)" :key="`${indice}-${fila[0]}`">
                  <td v-for="(valor, columna) in fila.slice(0, 6)" :key="columna">{{ valor || '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-if="filasCsvVista.length > 5" class="docente-ayuda-dominio">Se muestran las primeras 5 filas.</p>
        </div>

        <div v-if="csvListoConfirmar" class="docente-csv-confirmacion" role="group" aria-labelledby="csv-confirmacion-titulo">
          <strong id="csv-confirmacion-titulo">Confirma la importación</strong>
          <p>Se enviará el contenido para validación en el curso, materia y trimestre seleccionados. Si contiene errores, el servidor rechazará las filas sin aplicar una importación parcial.</p>
          <button type="button" class="docente-boton-principal" :disabled="importandoCsv || !asignacionSeleccionada" @click="importarCsv">
            {{ importandoCsv ? 'Validando e importando…' : 'Confirmar e importar' }}
          </button>
        </div>
        <DashboardSaveState v-if="estadoCsv === 'sending' || estadoCsv === 'sent' || estadoCsv === 'error'" :status="estadoCsv" />
        <div v-if="erroresCsv.length" class="docente-alerta docente-alerta-error" role="alert">
          <strong>La importación fue rechazada. Revisa las filas indicadas:</strong>
          <ul><li v-for="(error, indice) in erroresCsv" :key="indice">Fila {{ error.fila }} ({{ error.rude }}): {{ error.motivo }}</li></ul>
        </div>
        <div v-if="resultadoImportacion" class="docente-alerta docente-alerta-exito" role="status">
          Se importaron {{ resultadoImportacion.guardados }} estudiantes. La planilla se actualizó.
        </div>
      </div>
    </section>

    <section v-else-if="seccionActual === 'agenda'" class="docente-seccion" aria-labelledby="docente-agenda-titulo">
      <div class="docente-encabezado-seccion">
        <div><p class="docente-kicker">Acompañamiento del curso</p><h2 id="docente-agenda-titulo">Agenda y guías</h2><p>Publica eventos académicos y materiales para tus cursos.</p></div>
      </div>
      <DashboardAsyncState
        v-if="estadoAsignaciones !== 'ready'"
        :state="estadoAsignaciones"
        loading-message="Cargando tus asignaciones…"
        error-message="No se pudieron cargar tus asignaciones."
        empty-message="No tienes asignaciones disponibles para publicar eventos o guías."
        @retry="cargarInicial"
      />
      <template v-else>
      <div class="campo docente-agenda-asignacion">
        <label for="agenda-asignacion">Curso y materia</label>
        <select id="agenda-asignacion" v-model="asignacionSeleccionada">
          <option v-for="asignacion in asignaciones" :key="asignacion.id" :value="`${asignacion.curso_id}:${asignacion.materia_id}`">
            {{ asignacion.curso_nombre }} — {{ asignacion.materia_nombre }}
          </option>
        </select>
      </div>
      <div class="docente-formularios-agenda">
        <div class="docente-recursos-agenda">
          <section class="docente-recurso-listado" aria-labelledby="docente-eventos-titulo">
            <div class="docente-listado-heading"><div><h3 id="docente-eventos-titulo">Eventos del curso</h3><p>Calendario de la asignación seleccionada.</p></div><button type="button" class="docente-boton-secundario" :disabled="estadoEventos === 'loading'" @click="cargarRecursosAgenda">Actualizar</button></div>
            <DashboardAsyncState v-if="estadoEventos !== 'ready'" :state="estadoEventos" loading-message="Cargando eventos…" error-message="No se pudieron cargar los eventos." empty-message="No hay eventos para esta asignación." @retry="cargarRecursosAgenda" />
            <ul v-else-if="eventos.length" class="docente-recursos-lista">
              <li v-for="evento in eventos" :key="evento.id"><strong>{{ evento.titulo }}</strong><span>{{ evento.fecha }} · {{ evento.tipo }}</span><small>{{ evento.descripcion }}</small></li>
            </ul>
            <DashboardAsyncState v-else state="empty" empty-message="No hay eventos para esta asignación." />
          </section>
          <section class="docente-recurso-listado" aria-labelledby="docente-guias-titulo">
            <div class="docente-listado-heading"><div><h3 id="docente-guias-titulo">Guías del curso</h3><p>Materiales disponibles para la asignación seleccionada.</p></div></div>
            <DashboardAsyncState v-if="estadoGuias !== 'ready'" :state="estadoGuias" loading-message="Cargando guías…" error-message="No se pudieron cargar las guías." empty-message="No hay guías para esta asignación." @retry="cargarRecursosAgenda" />
            <ul v-else-if="guias.length" class="docente-recursos-lista">
              <li v-for="guia in guias" :key="guia.id"><strong>{{ guia.titulo }}</strong><span>{{ guia.materia_nombre }} · {{ guia.archivo_nombre }}</span><small>{{ guia.descripcion }}</small></li>
            </ul>
            <DashboardAsyncState v-else state="empty" empty-message="No hay guías para esta asignación." />
          </section>
        </div>
        <form class="docente-formulario" @submit.prevent="crearEvento">
          <h3>Agendar examen o entrega</h3>
          <div class="campo"><label for="ev-titulo">Título</label><input id="ev-titulo" v-model="nuevoEvento.titulo" required /></div>
          <div class="campo"><label for="ev-tipo">Tipo</label><select id="ev-tipo" v-model="nuevoEvento.tipo"><option value="examen">Examen</option><option value="entrega">Entrega evaluativa</option><option value="cierre_trimestral">Cierre trimestral</option></select></div>
          <div class="campo"><label for="ev-fecha">Fecha</label><input id="ev-fecha" v-model="nuevoEvento.fecha" type="date" required /></div>
          <div class="campo"><label for="ev-desc">Descripción</label><textarea id="ev-desc" v-model="nuevoEvento.descripcion" rows="3" /></div>
          <button type="submit" class="docente-boton-principal" :disabled="operacionAgenda === 'evento'">{{ operacionAgenda === 'evento' ? 'Publicando…' : 'Publicar en calendario' }}</button>
        </form>
        <form class="docente-formulario" @submit.prevent="crearGuia">
          <h3>Publicar guía liviana</h3>
          <div class="campo"><label for="g-titulo">Título de la guía</label><input id="g-titulo" v-model="nuevaGuia.titulo" required /></div>
          <div class="campo"><label for="g-desc">Descripción breve</label><input id="g-desc" v-model="nuevaGuia.descripcion" required /></div>
          <div class="campo"><label for="g-cont">Contenido descargable liviano</label><textarea id="g-cont" v-model="nuevaGuia.contenidoTexto" rows="4" required /></div>
          <button type="submit" class="docente-boton-principal" :disabled="operacionAgenda === 'guia'">{{ operacionAgenda === 'guia' ? 'Publicando…' : 'Publicar guía' }}</button>
        </form>
      </div>
      </template>
    </section>

    <section v-else-if="seccionActual === 'mensajes'" class="docente-seccion" aria-labelledby="docente-mensajes-titulo">
      <div class="docente-encabezado-seccion">
        <div><p class="docente-kicker">Comunicación protegida</p><h2 id="docente-mensajes-titulo">Mensajes y horario</h2><p>Configura tu franja laboral y atiende consultas disponibles.</p></div>
      </div>
      <div class="docente-formularios-agenda">
        <form class="docente-formulario" @submit.prevent="guardarHorario">
          <h3>Mi franja laboral protegida</h3>
          <p>Las familias no ven tu teléfono personal. Los mensajes enviados fuera de tu horario se encolan según las reglas de la plataforma.</p>
          <div class="docente-horario-campos">
            <div class="campo"><label for="h-ini">Hora inicio</label><input id="h-ini" v-model="miHorario.horaInicio" type="time" required /></div>
            <div class="campo"><label for="h-fin">Hora fin</label><input id="h-fin" v-model="miHorario.horaFin" type="time" required /></div>
          </div>
          <div class="campo"><label for="h-desc">Descripción visible a familias</label><input id="h-desc" v-model="miHorario.descripcion" required /></div>
          <button type="submit" class="docente-boton-principal" :disabled="guardandoHorario">{{ guardandoHorario ? 'Guardando horario…' : 'Guardar franja laboral' }}</button>
          <DashboardSaveState v-if="estadoHorario" :status="estadoHorario" />
        </form>

        <div class="docente-bandeja">
          <div class="docente-listado-heading"><div><h3>Bandeja de consultas y citas</h3><p>Mensajes liberados para tu atención según el horario configurado.</p></div><button type="button" class="docente-boton-secundario" :disabled="estadoMensajes === 'loading'" @click="cargarMensajes">Actualizar</button></div>
          <DashboardAsyncState
            v-if="estadoMensajes !== 'ready'"
            :state="estadoMensajes"
            loading-message="Cargando mensajes…"
            error-message="No se pudo cargar la bandeja. Puedes volver a intentarlo."
            empty-message="No hay consultas disponibles en este momento."
            @retry="cargarMensajes"
          />
          <ul v-else-if="mensajes.length" class="docente-mensajes-lista">
            <li v-for="mensaje in mensajes" :key="mensaje.id" class="docente-mensaje">
              <div class="docente-mensaje-encabezado"><h4>{{ mensaje.asunto }}</h4><span class="docente-estado-mensaje" :class="mensaje.estado === 'respondido' ? 'estado-respondido' : 'estado-pendiente'">{{ mensaje.estado === 'encolado_fuera_horario' ? 'Encolado fuera de horario' : mensaje.estado }}</span></div>
              <p>Familia: {{ mensaje.apoderado_nombre }} · Estudiante: {{ mensaje.estudiante_nombre }}</p>
              <p>{{ mensaje.contenido }}</p>
              <p v-if="mensaje.respuesta" class="docente-respuesta-enviada">Tu respuesta: {{ mensaje.respuesta }}</p>
              <div v-else class="docente-responder">
                <label class="visually-hidden" :for="`respuesta-${mensaje.id}`">Respuesta para {{ mensaje.asunto }}</label>
                <input :id="`respuesta-${mensaje.id}`" v-model="respuestasDraft[mensaje.id]" placeholder="Escribe tu respuesta" />
                <button type="button" class="docente-boton-secundario" :disabled="!respuestasDraft[mensaje.id] || enviandoRespuesta === mensaje.id" @click="responderMensaje(mensaje.id)">{{ enviandoRespuesta === mensaje.id ? 'Enviando…' : 'Responder' }}</button>
              </div>
            </li>
          </ul>
          <DashboardAsyncState v-else state="empty" empty-message="No hay consultas disponibles en este momento." />
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import api from '../services/api';
import { useAuthStore } from '../stores/authStore';
import { useUiStore } from '../stores/uiStore';
import DashboardPageHeader from '../components/dashboard/DashboardPageHeader.vue';
import DashboardModuleNav from '../components/dashboard/DashboardModuleNav.vue';
import DashboardMetric from '../components/dashboard/DashboardMetric.vue';
import DashboardAsyncState from '../components/dashboard/DashboardAsyncState.vue';
import DashboardSaveState from '../components/dashboard/DashboardSaveState.vue';
import {
  calcularTotalFila,
  validarFilaDimensiones,
  guardarBorradorLocal,
  cargarBorradorLocal,
  limpiarBorradorLocal
} from '../utils/borradorLocal';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const ui = useUiStore();
const modulos = [
  { value: 'inicio', label: 'Inicio' },
  { value: 'cursos', label: 'Mis cursos' },
  { value: 'calificaciones', label: 'Calificaciones' },
  { value: 'dimensiones', label: 'Dimensiones' },
  { value: 'csv', label: 'Importar CSV' },
  { value: 'agenda', label: 'Agenda y guías' },
  { value: 'mensajes', label: 'Mensajes y horario' }
];
const seccionActual = computed(() => modulos.some((modulo) => modulo.value === route.query.seccion)
  ? route.query.seccion
  : 'inicio');
const dimensiones = [
  { clave: 'ser', nombre: 'Ser', maximo: 5 },
  { clave: 'saber', nombre: 'Saber', maximo: 45 },
  { clave: 'hacer', nombre: 'Hacer', maximo: 40 },
  { clave: 'decidir', nombre: 'Decidir', maximo: 5 },
  { clave: 'autoevaluacion', nombre: 'Autoevaluación', maximo: 5 }
];

const asignaciones = ref([]);
const asignacionSeleccionada = ref('');
const trimestre = ref(1);
const filas = ref([]);
const erroresPlanilla = ref([]);
const estadoAsignaciones = ref('loading');
const estadoPlanilla = ref('loading');
const guardando = ref(false);
const sinConexion = ref(false);
const hayBorradorPendiente = ref(false);
const hayConfirmacionServidor = ref(false);
const estadoGuardado = ref('local');
const secuenciaPlanilla = ref(0);

const csvContenido = ref('');
const archivoCsvNombre = ref('');
const filasCsvVista = computed(() => {
  const lineas = csvContenido.value.split(/\r?\n/).filter((linea) => linea.trim());
  const delimitador = lineas[0]?.includes(';') ? ';' : ',';
  return lineas.slice(lineas.length && /^\s*rude\s*[,;]/i.test(lineas[0]) ? 1 : 0)
    .map((linea) => linea.split(delimitador).map((celda) => celda.trim()));
});
const erroresCsv = ref([]);
const csvListoConfirmar = ref(false);
const importandoCsv = ref(false);
const estadoCsv = ref('idle');
const resultadoImportacion = ref(null);

const nuevoEvento = ref({ titulo: '', tipo: 'examen', fecha: '', descripcion: '' });
const nuevaGuia = ref({ titulo: '', descripcion: '', contenidoTexto: '' });
const miHorario = ref({ horaInicio: '08:00', horaFin: '13:00', descripcion: 'Lunes a viernes de 08:00 a 13:00' });
const estadoHorario = ref('');
const guardandoHorario = ref(false);
const operacionAgenda = ref('');
const eventos = ref([]);
const guias = ref([]);
const estadoEventos = ref('idle');
const estadoGuias = ref('idle');
const secuenciaRecursos = ref(0);
const mensajes = ref([]);
const respuestasDraft = ref({});
const estadoMensajes = ref('loading');
const enviandoRespuesta = ref(null);

const asignacionActual = computed(() => asignaciones.value.find((asignacion) =>
  `${asignacion.curso_id}:${asignacion.materia_id}` === asignacionSeleccionada.value) || null);

function idsActuales() {
  const [cursoId, materiaId] = asignacionSeleccionada.value.split(':').map(Number);
  return { cursoId, materiaId };
}

function mensajeError(error, fallback) {
  return error?.response?.data?.error || fallback;
}

function irASeccion(seccion) {
  router.push({ path: route.path, query: { ...route.query, seccion } });
}

function seleccionarAsignacion(asignacion) {
  asignacionSeleccionada.value = `${asignacion.curso_id}:${asignacion.materia_id}`;
  irASeccion('calificaciones');
}

async function cargarInicial() {
  estadoAsignaciones.value = 'loading';
  try {
    const { data } = await api.get('/academico/cursos');
    asignaciones.value = data.asignaciones || [];
    const asignacionRuta = `${route.query.cursoId || ''}:${route.query.materiaId || ''}`;
    const existeAsignacionRuta = asignaciones.value.some((asignacion) =>
      `${asignacion.curso_id}:${asignacion.materia_id}` === asignacionRuta);
    asignacionSeleccionada.value = existeAsignacionRuta
      ? asignacionRuta
      : asignaciones.value[0]
        ? `${asignaciones.value[0].curso_id}:${asignaciones.value[0].materia_id}`
        : '';
    estadoAsignaciones.value = asignaciones.value.length ? 'ready' : 'empty';
    if (seccionActual.value === 'calificaciones') {
      if (asignaciones.value.length) await cargarPlanilla();
      else estadoPlanilla.value = 'empty';
    }
    if (seccionActual.value === 'agenda' && asignaciones.value.length) await cargarRecursosAgenda();
  } catch (error) {
    estadoAsignaciones.value = 'error';
    if (seccionActual.value === 'calificaciones') estadoPlanilla.value = 'error';
    ui.mostrarAviso(mensajeError(error, 'No se pudieron cargar tus asignaciones.'), 'error');
  }
}

async function cargarPlanilla() {
  if (!asignacionSeleccionada.value) {
    estadoPlanilla.value = 'empty';
    filas.value = [];
    return;
  }
  const secuencia = ++secuenciaPlanilla.value;
  hayConfirmacionServidor.value = false;
  estadoPlanilla.value = 'loading';
  erroresPlanilla.value = [];
  const { cursoId, materiaId } = idsActuales();
  try {
    const { data } = await api.get(`/academico/cursos/${cursoId}/planilla`, {
      params: { materiaId, trimestre: trimestre.value }
    });
    if (secuencia !== secuenciaPlanilla.value) return;
    const borrador = cargarBorradorLocal(cursoId, materiaId, trimestre.value);
    if (borrador && Array.isArray(borrador.filas) && borrador.filas.length === data.filas.length) {
      filas.value = borrador.filas;
      hayBorradorPendiente.value = true;
      estadoGuardado.value = 'local';
    } else {
      filas.value = data.filas || [];
      hayBorradorPendiente.value = false;
      estadoGuardado.value = 'sent';
    }
    estadoPlanilla.value = filas.value.length ? 'ready' : 'empty';
  } catch (error) {
    if (secuencia !== secuenciaPlanilla.value) return;
    estadoPlanilla.value = 'error';
    ui.mostrarAviso(mensajeError(error, 'No se pudo cargar la planilla.'), 'error');
  }
}

function reintentarPlanilla() {
  if (estadoAsignaciones.value !== 'ready') return cargarInicial();
  return cargarPlanilla();
}

function alEditarNota() {
  if (!asignacionSeleccionada.value) return;
  const { cursoId, materiaId } = idsActuales();
  guardarBorradorLocal(cursoId, materiaId, trimestre.value, filas.value);
  hayConfirmacionServidor.value = false;
  hayBorradorPendiente.value = true;
  estadoGuardado.value = 'local';
}

async function guardarPlanilla() {
  if (!asignacionSeleccionada.value || guardando.value) return;
  erroresPlanilla.value = [];
  for (const fila of filas.value) {
    const errores = validarFilaDimensiones(fila);
    if (errores.length) erroresPlanilla.value.push(`${fila.apellidos}, ${fila.nombres}: ${errores.join('; ')}`);
  }
  if (erroresPlanilla.value.length) return;

  const { cursoId, materiaId } = idsActuales();
  if (sinConexion.value || !navigator.onLine) {
    guardarBorradorLocal(cursoId, materiaId, trimestre.value, filas.value);
    hayBorradorPendiente.value = true;
    estadoGuardado.value = 'local';
    ui.mostrarAviso('Sin conexión: los cambios siguen guardados en este dispositivo. Sincronízalos cuando tengas conexión.', 'ambar');
    return;
  }

  guardando.value = true;
  estadoGuardado.value = 'sending';
  try {
    await api.put('/academico/calificaciones', {
      cursoId,
      materiaId,
      trimestre: trimestre.value,
      registros: filas.value.map((fila) => ({
        estudianteId: fila.estudianteId,
        ser: fila.ser,
        saber: fila.saber,
        hacer: fila.hacer,
        decidir: fila.decidir,
        autoevaluacion: fila.autoevaluacion,
        recuperacionPedagogica: fila.recuperacionPedagogica,
        esCierreTrimestral: false
      }))
    });
    limpiarBorradorLocal(cursoId, materiaId, trimestre.value);
    hayBorradorPendiente.value = false;
    hayConfirmacionServidor.value = true;
    estadoGuardado.value = 'sent';
    ui.mostrarAviso('Calificaciones sincronizadas correctamente en la plataforma.', 'ok');
  } catch (error) {
    guardarBorradorLocal(cursoId, materiaId, trimestre.value, filas.value);
    hayBorradorPendiente.value = true;
    estadoGuardado.value = 'error';
    ui.mostrarAviso(mensajeError(error, 'No se pudo confirmar el envío. Tus cambios siguen guardados en este dispositivo.'), 'error');
  } finally {
    guardando.value = false;
  }
}

function prepararImportacion() {
  erroresCsv.value = [];
  resultadoImportacion.value = null;
  estadoCsv.value = 'idle';
  csvListoConfirmar.value = Boolean(asignacionSeleccionada.value && filasCsvVista.value.length);
  if (!asignacionSeleccionada.value) ui.mostrarAviso('Selecciona una asignación antes de importar.', 'error');
  else if (!filasCsvVista.value.length) ui.mostrarAviso('Agrega al menos una fila de datos al CSV.', 'error');
}

function actualizarContenidoCsv() {
  archivoCsvNombre.value = '';
  csvListoConfirmar.value = false;
  resultadoImportacion.value = null;
  erroresCsv.value = [];
  estadoCsv.value = 'idle';
}

function cargarArchivoCsv(evento) {
  const archivo = evento.target.files?.[0];
  if (!archivo) return;
  const lector = new FileReader();
  lector.onload = () => {
    csvContenido.value = String(lector.result || '');
    archivoCsvNombre.value = archivo.name;
    csvListoConfirmar.value = false;
    resultadoImportacion.value = null;
    erroresCsv.value = [];
  };
  lector.onerror = () => ui.mostrarAviso('No se pudo leer el archivo. Intenta seleccionarlo nuevamente.', 'error');
  lector.readAsText(archivo);
}

async function importarCsv() {
  if (!csvListoConfirmar.value || importandoCsv.value) return;
  importandoCsv.value = true;
  estadoCsv.value = 'sending';
  erroresCsv.value = [];
  resultadoImportacion.value = null;
  const { cursoId, materiaId } = idsActuales();
  try {
    const { data } = await api.post('/academico/calificaciones/importar-csv', {
      cursoId,
      materiaId,
      trimestre: trimestre.value,
      csvContenido: csvContenido.value
    });
    resultadoImportacion.value = { guardados: data.guardados };
    estadoCsv.value = 'sent';
    csvListoConfirmar.value = false;
    ui.mostrarAviso(`Importación exitosa (${data.guardados} estudiantes actualizados).`, 'ok');
    if (`${asignacionActual.value?.curso_id}:${asignacionActual.value?.materia_id}` === `${cursoId}:${materiaId}`) {
      await cargarPlanilla();
    }
  } catch (error) {
    erroresCsv.value = error?.response?.data?.detalles || [];
    estadoCsv.value = 'error';
    ui.mostrarAviso(mensajeError(error, 'No se pudo importar el CSV. Revisa el detalle de errores.'), 'error');
  } finally {
    importandoCsv.value = false;
  }
}

async function crearEvento() {
  if (!asignacionSeleccionada.value || operacionAgenda.value) return;
  operacionAgenda.value = 'evento';
  const { cursoId, materiaId } = idsActuales();
  try {
    await api.post('/gestion/calendario', { cursoId, materiaId, ...nuevoEvento.value });
    nuevoEvento.value = { titulo: '', tipo: 'examen', fecha: '', descripcion: '' };
    ui.mostrarAviso('Evento publicado en el calendario del curso.', 'ok');
    await cargarRecursosAgenda();
  } catch (error) {
    ui.mostrarAviso(mensajeError(error, 'No se pudo publicar el evento.'), 'error');
  } finally {
    operacionAgenda.value = '';
  }
}

async function crearGuia() {
  if (!asignacionSeleccionada.value || operacionAgenda.value) return;
  operacionAgenda.value = 'guia';
  const { cursoId, materiaId } = idsActuales();
  try {
    await api.post('/gestion/guias', { cursoId, materiaId, ...nuevaGuia.value });
    nuevaGuia.value = { titulo: '', descripcion: '', contenidoTexto: '' };
    ui.mostrarAviso('Guía liviana publicada para estudiantes y familias.', 'ok');
    await cargarRecursosAgenda();
  } catch (error) {
    ui.mostrarAviso(mensajeError(error, 'No se pudo publicar la guía.'), 'error');
  } finally {
    operacionAgenda.value = '';
  }
}

async function guardarHorario() {
  if (guardandoHorario.value) return;
  guardandoHorario.value = true;
  estadoHorario.value = 'sending';
  try {
    await api.put('/gestion/mi-horario', {
      diasHabiles: '1,2,3,4,5',
      ...miHorario.value
    });
    estadoHorario.value = 'sent';
    ui.mostrarAviso('Franja horaria laboral actualizada.', 'ok');
  } catch (error) {
    estadoHorario.value = 'error';
    ui.mostrarAviso(mensajeError(error, 'No se pudo guardar la franja laboral.'), 'error');
  } finally {
    guardandoHorario.value = false;
  }
}

async function cargarMensajes() {
  estadoMensajes.value = 'loading';
  try {
    const { data } = await api.get('/gestion/mensajes');
    mensajes.value = data.mensajes || [];
    estadoMensajes.value = 'ready';
  } catch (error) {
    estadoMensajes.value = 'error';
    ui.mostrarAviso(mensajeError(error, 'No se pudo cargar la bandeja de mensajes.'), 'error');
  }
}

async function cargarRecursosAgenda() {
  if (!asignacionActual.value) {
    estadoEventos.value = 'empty';
    estadoGuias.value = 'empty';
    eventos.value = [];
    guias.value = [];
    return;
  }
  const secuencia = ++secuenciaRecursos.value;
  const { cursoId } = idsActuales();
  estadoEventos.value = 'loading';
  estadoGuias.value = 'loading';
  const [respuestaEventos, respuestaGuias] = await Promise.allSettled([
    api.get('/gestion/calendario', { params: { cursoId } }),
    api.get('/gestion/guias', { params: { cursoId } })
  ]);
  if (secuencia !== secuenciaRecursos.value) return;
  if (respuestaEventos.status === 'fulfilled') {
    eventos.value = respuestaEventos.value.data.eventos || [];
    estadoEventos.value = 'ready';
  } else {
    estadoEventos.value = 'error';
  }
  if (respuestaGuias.status === 'fulfilled') {
    guias.value = respuestaGuias.value.data.guias || [];
    estadoGuias.value = 'ready';
  } else {
    estadoGuias.value = 'error';
  }
}

async function responderMensaje(id) {
  const texto = respuestasDraft.value[id];
  if (!texto || enviandoRespuesta.value) return;
  enviandoRespuesta.value = id;
  try {
    await api.patch(`/gestion/mensajes/${id}/responder`, { respuesta: texto });
    respuestasDraft.value[id] = '';
    ui.mostrarAviso('Respuesta enviada a la familia.', 'ok');
    await cargarMensajes();
  } catch (error) {
    ui.mostrarAviso(mensajeError(error, 'No se pudo enviar la respuesta.'), 'error');
  } finally {
    enviandoRespuesta.value = null;
  }
}

function alternarConexionDemo() {
  sinConexion.value = !sinConexion.value;
}

watch(seccionActual, (seccion, anterior) => {
  if (seccion === 'calificaciones' && anterior !== 'calificaciones') {
    if (estadoAsignaciones.value === 'ready') cargarPlanilla();
    else if (estadoAsignaciones.value === 'empty') estadoPlanilla.value = 'empty';
    else if (estadoAsignaciones.value === 'error') estadoPlanilla.value = 'error';
  }
  if (seccion === 'agenda' && anterior !== 'agenda' && estadoAsignaciones.value === 'ready') cargarRecursosAgenda();
  if (seccion === 'mensajes' && anterior !== 'mensajes') cargarMensajes();
});

watch(asignacionSeleccionada, (actual, anterior) => {
  if (anterior && actual && actual !== anterior && seccionActual.value === 'agenda') cargarRecursosAgenda();
});

onMounted(async () => {
  await cargarInicial();
  if (seccionActual.value === 'mensajes') await cargarMensajes();
});
</script>

<style scoped>
.docente-dashboard {
  --docente-texto: var(--ids-texto, #202b25);
  --docente-secundario: var(--ids-texto-sec, #536159);
  --docente-borde: var(--ids-borde, #dce3dd);
  color: var(--docente-texto);
}

.docente-seccion {
  padding: clamp(1rem, 2.5vw, 1.5rem);
  background: #fff;
  border: 1px solid var(--docente-borde);
  border-radius: 16px;
  box-shadow: 0 10px 28px rgba(23, 49, 35, 0.04);
}

.docente-encabezado-seccion,
.docente-listado-heading,
.docente-barra-acciones,
.docente-mensaje-encabezado {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.docente-encabezado-seccion {
  align-items: flex-start;
  margin-bottom: 1.1rem;
}

.docente-encabezado-seccion h2 {
  margin: 0;
  color: var(--ids-verde-oscuro);
  font-size: clamp(1.35rem, 2.4vw, 1.8rem);
}

.docente-encabezado-seccion p:last-child,
.docente-listado-heading p,
.docente-formulario > p {
  margin: 0.3rem 0 0;
  color: var(--docente-secundario);
}

.docente-kicker {
  margin: 0 0 0.2rem;
  color: var(--ids-verde);
  font-size: 0.78rem;
  font-weight: 750;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.docente-borrador-global {
  margin: 0 0 0.9rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.docente-borrador-global :deep(.dashboard-save-state) {
  flex: 1;
}

.docente-resumen {
  display: grid;
  grid-template-columns: minmax(180px, 0.55fr) minmax(0, 1.45fr);
  gap: 0.85rem;
  margin: 1rem 0;
}

.docente-resumen-contexto {
  min-height: 112px;
  padding: 1rem 1.1rem;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.25rem;
  background: #f5f8f5;
  border: 1px solid var(--docente-borde);
  border-left: 3px solid var(--ids-verde);
  border-radius: 12px;
}

.docente-resumen-contexto > span:last-child,
.docente-asignaciones-resumen span,
.docente-planilla-contexto span,
.docente-barra-acciones > span {
  color: var(--docente-secundario);
  font-size: 0.9rem;
}

.docente-resumen-contexto strong {
  color: var(--ids-verde-oscuro);
}

.docente-accesos-rapidos {
  margin: 1rem 0 1.5rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
}

.docente-accesos-rapidos button,
.docente-boton-secundario,
.docente-enlace-boton {
  min-height: 46px;
  padding: 0.6rem 0.85rem;
  color: var(--ids-verde-oscuro);
  background: #fff;
  border: 1px solid var(--docente-borde);
  border-radius: 9px;
  font: inherit;
  font-weight: 650;
  cursor: pointer;
}

.docente-boton-principal {
  min-height: 48px;
  padding: 0.65rem 1rem;
  color: #fff;
  background: var(--ids-verde-oscuro);
  border: 1px solid var(--ids-verde-oscuro);
  border-radius: 9px;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.docente-boton-secundario:hover,
.docente-accesos-rapidos button:hover {
  background: #f1f6f2;
}

.docente-boton-principal:disabled,
.docente-boton-secundario:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.docente-boton-principal:focus-visible,
.docente-boton-secundario:focus-visible,
.docente-enlace-boton:focus-visible,
.docente-accesos-rapidos button:focus-visible {
  outline: 3px solid #216b4b;
  outline-offset: 3px;
}

.docente-listado-heading {
  margin: 1rem 0 0.65rem;
}

.docente-listado-heading h3,
.docente-formulario h3,
.docente-bandeja h3 {
  margin: 0;
  color: var(--ids-verde-oscuro);
  font-size: 1.08rem;
}

.docente-asignaciones-resumen,
.docente-cursos-lista,
.docente-mensajes-lista {
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.6rem;
  list-style: none;
}

.docente-asignaciones-resumen li {
  padding: 0.7rem 0;
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  border-bottom: 1px solid var(--docente-borde);
}

.docente-cursos-lista {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
}

.docente-curso-fila {
  padding: 1rem;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 0.75rem;
  border-bottom: 1px solid var(--docente-borde);
}

.docente-curso-fila h3 {
  margin: 0.2rem 0 0;
  color: var(--docente-texto);
}

.docente-controles-planilla,
.docente-csv-contexto {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(180px, 0.45fr) auto;
  align-items: end;
  gap: 0.75rem;
}

.docente-controles-planilla .campo,
.docente-csv-contexto .campo {
  margin-bottom: 0;
}

.docente-control-conexion {
  margin-bottom: 0;
}

.docente-planilla-contexto {
  margin: 1rem 0 0.7rem;
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.4rem 1rem;
}

.docente-tabla-ayuda {
  margin: 0.8rem 0 0.5rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.5rem;
  color: var(--docente-secundario);
}

.docente-enlace-boton {
  min-height: 40px;
  padding: 0.35rem 0.55rem;
  border-color: transparent;
  text-decoration: underline;
}

.docente-tabla-wrapper {
  border: 1px solid var(--docente-borde);
  border-radius: 10px;
  overscroll-behavior-inline: contain;
}

.docente-tabla {
  min-width: 1040px;
}

.docente-tabla th,
.docente-tabla td {
  padding: 0.65rem 0.5rem;
}

.docente-tabla th {
  white-space: nowrap;
}

.docente-estudiante {
  min-width: 180px;
}

.docente-estudiante > span {
  display: block;
  margin-top: 0.2rem;
  color: var(--docente-secundario);
  font-size: 0.82rem;
}

.docente-estudiante .docente-licencia {
  max-width: 210px;
  color: #14532d;
  white-space: normal;
}

.input-nota {
  width: 72px;
  min-height: 44px;
  text-align: center;
}

.docente-etiqueta-nota {
  max-width: 175px;
  margin-top: 0.25rem;
  padding: 0.2rem 0.35rem;
  display: block;
  font-size: 0.75rem;
  line-height: 1.3;
}

.nota-en-proceso {
  color: #78350f;
  background: #fef3c7;
}

.nota-avance {
  color: #14532d;
  background: #edf7ef;
}

.docente-barra-acciones {
  margin-top: 0.8rem;
}

.docente-dimensiones-tabla-wrapper {
  overflow-x: auto;
}

.docente-dimensiones-tabla,
.docente-vista-previa-tabla {
  width: 100%;
  border-collapse: collapse;
}

.docente-total-dimensiones {
  font-weight: 750;
  background: #f1f6f2;
}

.docente-ayuda-dominio {
  margin: 0.8rem 0 0;
  color: var(--docente-secundario);
}

.docente-csv-contexto {
  grid-template-columns: minmax(0, 1fr) minmax(180px, 0.45fr);
  margin-bottom: 1rem;
}

.docente-csv-panel,
.docente-formulario,
.docente-bandeja {
  padding: 1rem;
  background: #fbfcfb;
  border: 1px solid var(--docente-borde);
  border-radius: 12px;
}

.docente-csv-panel small {
  color: var(--docente-secundario);
}

.docente-csv-vista-previa {
  margin-top: 1rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--docente-borde);
}

.docente-vista-previa-tabla {
  font-size: 0.9rem;
}

.docente-csv-confirmacion {
  margin-top: 1rem;
  padding: 1rem;
  background: #f1f6f2;
  border: 1px solid #b9d8c0;
  border-radius: 10px;
}

.docente-csv-confirmacion p {
  color: var(--docente-secundario);
}

.docente-alerta {
  margin: 0.8rem 0;
  padding: 0.85rem 1rem;
  border-radius: 9px;
}

.docente-alerta-error {
  color: #7f1d1d;
  background: #fff1ef;
  border: 1px solid #e6b5aa;
}

.docente-alerta-exito {
  color: #14532d;
  background: #edf7ef;
  border: 1px solid #b9d8c0;
}

.docente-alerta ul {
  margin-bottom: 0;
}

.docente-formularios-agenda {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: 1rem;
}

.docente-recursos-agenda {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.docente-recurso-listado {
  min-width: 0;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid var(--docente-borde);
}

.docente-recursos-lista {
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.55rem;
  list-style: none;
}

.docente-recursos-lista li {
  padding: 0.7rem 0;
  display: grid;
  gap: 0.2rem;
  border-bottom: 1px solid var(--docente-borde);
}

.docente-recursos-lista span,
.docente-recursos-lista small {
  color: var(--docente-secundario);
}

.docente-formulario > p {
  margin-bottom: 0.9rem;
}

.docente-horario-campos {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.7rem;
}

.docente-bandeja {
  min-width: 0;
}

.docente-mensajes-lista {
  margin-top: 0.8rem;
}

.docente-mensaje {
  min-width: 0;
  padding: 0.9rem;
  background: #fff;
  border: 1px solid var(--docente-borde);
  border-radius: 10px;
}

.docente-mensaje h4 {
  margin: 0;
  overflow-wrap: anywhere;
}

.docente-mensaje p {
  margin: 0.45rem 0 0;
  overflow-wrap: anywhere;
}

.docente-mensaje-encabezado {
  align-items: flex-start;
}

.docente-estado-mensaje {
  padding: 0.2rem 0.45rem;
  flex: none;
  font-size: 0.8rem;
  border-radius: 999px;
}

.estado-respondido {
  color: #14532d;
  background: #dcfce7;
}

.estado-pendiente {
  color: #78350f;
  background: #fef3c7;
}

.docente-responder {
  margin-top: 0.7rem;
  display: flex;
  align-items: center;
  gap: 0.55rem;
}

.docente-responder input {
  min-width: 0;
}

.docente-respuesta-enviada {
  color: #14532d;
}

.docente-dashboard :deep(input),
.docente-dashboard :deep(select),
.docente-dashboard :deep(textarea) {
  min-height: 46px;
}

.docente-dashboard :deep(textarea) {
  resize: vertical;
}

.docente-dashboard :deep(button:focus-visible),
.docente-dashboard :deep(a:focus-visible),
.docente-dashboard :deep(input:focus-visible),
.docente-dashboard :deep(select:focus-visible),
.docente-dashboard :deep(textarea:focus-visible) {
  outline: 3px solid #216b4b;
  outline-offset: 2px;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

@media (max-width: 760px) {
  .docente-resumen,
  .docente-formularios-agenda {
    grid-template-columns: 1fr;
  }

  .docente-recursos-agenda {
    grid-template-columns: 1fr;
  }

  .docente-controles-planilla {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .docente-control-conexion {
    grid-column: 1 / -1;
    justify-self: start;
  }
}

@media (max-width: 520px) {
  .docente-encabezado-seccion,
  .docente-listado-heading,
  .docente-barra-acciones,
  .docente-curso-fila,
  .docente-borrador-global {
    align-items: stretch;
    flex-direction: column;
  }

  .docente-controles-planilla,
  .docente-csv-contexto,
  .docente-horario-campos {
    grid-template-columns: 1fr;
  }

  .docente-asignaciones-resumen li,
  .docente-responder {
    align-items: stretch;
    flex-direction: column;
  }

  .docente-estado-mensaje {
    white-space: normal;
  }
}
</style>
