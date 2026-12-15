<template>
  <div class="inicio-publico">
    <a class="inicio-salto" href="#contenido">Saltar al contenido</a>

    <header class="inicio-header">
      <div class="inicio-header-interior">
        <RouterLink class="inicio-marca" to="/" aria-label="Instituto Domingo Savio, inicio">
          <span class="inicio-marca-nombre">Instituto Domingo Savio</span>
          <span class="inicio-marca-descripcion">Plataforma Educativa · Nivel Secundario</span>
        </RouterLink>

        <nav class="inicio-nav-escritorio" aria-label="Navegación principal">
          <a href="#inicio">Inicio</a>
          <a href="#institucion">Institución</a>
          <a href="#plataforma">Plataforma</a>
          <a href="#contacto">Acceso</a>
          <RouterLink class="inicio-boton inicio-boton-nav" :to="rutaAcceso">
            {{ auth.estaAutenticado ? 'Ir a mi panel' : 'Ingresar' }}
          </RouterLink>
        </nav>

        <details class="inicio-menu-movil">
          <summary aria-label="Abrir menú de navegación">Menú</summary>
          <nav aria-label="Navegación móvil">
            <a href="#inicio">Inicio</a>
            <a href="#institucion">Institución</a>
            <a href="#plataforma">Plataforma</a>
            <a href="#contacto">Acceso</a>
            <RouterLink :to="rutaAcceso">
              {{ auth.estaAutenticado ? 'Ir a mi panel' : 'Ingresar a la plataforma' }}
            </RouterLink>
          </nav>
        </details>
      </div>
    </header>

    <main id="contenido">
      <section id="inicio" class="inicio-hero" aria-labelledby="inicio-titulo">
        <div class="inicio-contenedor inicio-hero-grid">
          <div class="inicio-hero-texto">
            <p class="inicio-ceja"><span aria-hidden="true"></span> Instituto Domingo Savio · La Paz, Bolivia</p>
            <h1 id="inicio-titulo">Educamos con valores, <em>construimos futuro.</em></h1>
            <p class="inicio-bajada">
              Un espacio digital para acompañar el recorrido escolar, acercar a las familias y compartir la vida académica del Nivel Secundario.
            </p>
            <div class="inicio-acciones">
              <RouterLink class="inicio-boton" :to="rutaAcceso">
                {{ auth.estaAutenticado ? 'Ir a mi panel' : 'Ingresar a la plataforma' }}
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="M4 10h11m-4-4 4 4-4 4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" /></svg>
              </RouterLink>
              <a class="inicio-boton-secundario" href="#institucion">Conocer nuestra institución</a>
            </div>
            <p class="inicio-hero-nota">Plataforma complementaria al sistema oficial de educación.</p>
          </div>

          <figure class="inicio-hero-foto">
            <img
              src="/images/ids/fachada.webp"
              width="597"
              height="335"
              alt="Fachada del Instituto Domingo Savio en La Paz."
              fetchpriority="high"
              decoding="async"
            />
            <figcaption><span aria-hidden="true"></span> Instituto Domingo Savio · La Paz</figcaption>
          </figure>
        </div>
        <a class="inicio-indicador-scroll" href="#institucion"><span aria-hidden="true"></span> Descubre la plataforma</a>
      </section>

      <section id="institucion" class="inicio-institucion" aria-labelledby="institucion-titulo">
        <div class="inicio-contenedor inicio-institucion-grid">
          <div>
            <p class="inicio-ceja">Nuestra institución</p>
            <h2 id="institucion-titulo">Acompañar el aprendizaje, <em>cada día.</em></h2>
          </div>
          <div class="inicio-institucion-cuerpo">
            <p>
              El Instituto Domingo Savio ofrece educación de Nivel Secundario en La Paz, Bolivia. Esta plataforma complementa el seguimiento escolar y la comunicación entre la institución y las familias.
            </p>
            <a class="inicio-enlace" href="#plataforma">Conoce lo que puedes hacer <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </section>

      <section id="plataforma" class="inicio-seccion inicio-funciones" aria-labelledby="plataforma-titulo">
        <div class="inicio-contenedor">
          <div class="inicio-seccion-cabecera">
            <p class="inicio-ceja">Un espacio para estar al día</p>
            <h2 id="plataforma-titulo">La vida escolar, más cerca.</h2>
            <p>Herramientas institucionales para acompañar el aprendizaje y organizar la comunicación escolar.</p>
          </div>

          <div class="inicio-funciones-grid">
            <article v-for="(funcion, indice) in funciones" :key="funcion.titulo" class="inicio-funcion">
              <span class="inicio-funcion-numero" aria-hidden="true">0{{ indice + 1 }}</span>
              <span class="inicio-funcion-linea" aria-hidden="true"></span>
              <h3>{{ funcion.titulo }}</h3>
              <p>{{ funcion.descripcion }}</p>
            </article>
          </div>
        </div>
      </section>

      <section class="inicio-comunidad" aria-labelledby="comunidad-titulo">
        <div class="inicio-contenedor inicio-comunidad-grid">
          <div class="inicio-comunidad-intro">
            <p class="inicio-ceja">Una comunidad conectada</p>
            <h2 id="comunidad-titulo">Cada persona, <em>un papel importante.</em></h2>
            <p>La plataforma reúne a quienes acompañan y hacen posible el recorrido educativo.</p>
          </div>
          <ul class="inicio-roles" aria-label="Integrantes de la comunidad educativa">
            <li v-for="(rol, indice) in roles" :key="rol">
              <span aria-hidden="true">0{{ indice + 1 }}</span>
              {{ rol }}
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="M4 10h11m-4-4 4 4-4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg>
            </li>
          </ul>
        </div>
      </section>

      <section class="inicio-equipo" aria-labelledby="equipo-titulo">
        <div class="inicio-contenedor inicio-equipo-grid">
          <div class="inicio-equipo-intro">
            <p class="inicio-ceja">Comunidad educativa</p>
            <h2 id="equipo-titulo">Un equipo que acompaña el camino.</h2>
            <p>Conoce al equipo institucional del Instituto Domingo Savio.</p>
          </div>
          <figure class="inicio-equipo-foto">
            <img
              src="/images/ids/equipo-institucional.webp"
              width="2406"
              height="1600"
              alt="Fotografía grupal del equipo institucional del Instituto Domingo Savio."
              loading="lazy"
              decoding="async"
            />
            <figcaption>Equipo institucional del Instituto Domingo Savio</figcaption>
          </figure>
        </div>
      </section>

      <section id="contacto" class="inicio-acceso" aria-labelledby="acceso-titulo">
        <div class="inicio-contenedor inicio-acceso-panel">
          <div>
            <p class="inicio-ceja">Acceso para la comunidad educativa</p>
            <h2 id="acceso-titulo">Tu espacio escolar está a un paso.</h2>
            <p>Familias, estudiantes, docentes y personal institucional cuentan con accesos diferenciados.</p>
          </div>
          <RouterLink class="inicio-boton inicio-boton-claro" :to="rutaAcceso">
            {{ auth.estaAutenticado ? 'Ir a mi panel' : 'Ingresar a la plataforma' }}
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="M4 10h11m-4-4 4 4-4 4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" /></svg>
          </RouterLink>
        </div>
      </section>
    </main>

    <footer class="inicio-footer">
      <div class="inicio-contenedor">
        <div class="inicio-footer-principal">
          <div class="inicio-footer-marca">
            <strong>Instituto Domingo Savio</strong>
            <span>Plataforma Educativa Institucional · Nivel Secundario</span>
            <span>La Paz, Bolivia</span>
          </div>
          <nav aria-label="Navegación del pie de página">
            <a href="#inicio">Inicio</a>
            <a href="#institucion">Institución</a>
            <a href="#plataforma">Plataforma</a>
            <a href="#contacto">Acceso</a>
            <RouterLink :to="rutaAcceso">{{ auth.estaAutenticado ? 'Mi panel' : 'Ingresar' }}</RouterLink>
          </nav>
        </div>
        <div class="inicio-footer-base">
          <span>Plataforma complementaria al sistema oficial de educación.</span>
          <a href="#inicio">Volver arriba ↑</a>
        </div>
      </div>
    </footer>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useAuthStore } from '../stores/authStore';

const auth = useAuthStore();
const rutaAcceso = computed(() => (auth.estaAutenticado ? auth.rutaInicial : '/login'));

const funciones = [
  {
    titulo: 'Seguimiento académico',
    descripcion: 'Consulta el avance de aprendizaje y las calificaciones por área durante el periodo escolar.'
  },
  {
    titulo: 'Comunicados institucionales',
    descripcion: 'Mantente al tanto de la información oficial compartida por la institución.'
  },
  {
    titulo: 'Calendario académico',
    descripcion: 'Revisa fechas importantes, actividades y entregas organizadas para el curso.'
  },
  {
    titulo: 'Asistencia y acompañamiento',
    descripcion: 'Consulta el registro de asistencia y la información relacionada con el seguimiento escolar.'
  },
  {
    titulo: 'Gestión familiar',
    descripcion: 'Accede al espacio de cada estudiante vinculado a tu cuenta familiar.'
  },
  {
    titulo: 'Trámites escolares',
    descripcion: 'Realiza solicitudes escolares y sigue su estado desde el portal familiar.'
  }
];

const roles = ['Familias y apoderados', 'Estudiantes', 'Docentes', 'Personal institucional'];
</script>

<style scoped>
.inicio-publico {
  --inicio-verde-oscuro: #174f38;
  --inicio-verde: #216b4b;
  --inicio-verde-claro: #e8f0eb;
  --inicio-fondo: #f7f8f6;
  --inicio-tinta: #202b25;
  --inicio-secundario: #536159;
  --inicio-borde: #dce3dd;
  min-height: 100vh;
  color: var(--inicio-tinta);
  background: #fff;
  font-size: 16px;
}

.inicio-publico * { box-sizing: border-box; }
.inicio-publico a { color: inherit; }
.inicio-publico a:focus-visible,
.inicio-publico summary:focus-visible { outline: 3px solid #9b6b22; outline-offset: 4px; border-radius: 4px; }
.inicio-contenedor { width: min(100% - 48px, 1160px); margin-inline: auto; }
.inicio-salto { position: fixed; z-index: 20; top: 8px; left: 8px; padding: 12px 16px; color: #fff !important; background: var(--inicio-verde-oscuro); transform: translateY(-160%); }
.inicio-salto:focus { transform: translateY(0); }

.inicio-header { position: relative; z-index: 5; background: #fff; border-bottom: 1px solid rgba(220, 227, 221, .8); }
.inicio-header-interior { width: min(100% - 48px, 1280px); min-height: 82px; margin-inline: auto; display: flex; align-items: center; justify-content: space-between; gap: 24px; }
.inicio-marca { display: flex; flex-direction: column; text-decoration: none; gap: 3px; }
.inicio-marca-nombre { color: var(--inicio-verde-oscuro); font-size: 1.05rem; line-height: 1.2; font-weight: 750; letter-spacing: -.025em; }
.inicio-marca-descripcion { color: var(--inicio-secundario); font-size: .875rem; }
.inicio-nav-escritorio { display: flex; align-items: center; gap: clamp(18px, 2.5vw, 36px); }
.inicio-nav-escritorio > a:not(.inicio-boton), .inicio-footer nav a { color: #35433b; font-size: .9375rem; text-decoration: none; transition: color var(--ids-transition); }
.inicio-nav-escritorio > a:not(.inicio-boton):hover, .inicio-footer nav a:hover { color: var(--inicio-verde); }
.inicio-menu-movil { display: none; position: relative; }
.inicio-menu-movil summary { min-height: 48px; min-width: 72px; display: grid; place-items: center; border: 1px solid var(--inicio-borde); border-radius: 10px; font-weight: 650; list-style: none; cursor: pointer; }
.inicio-menu-movil summary::-webkit-details-marker { display: none; }
.inicio-menu-movil nav { position: absolute; right: 0; top: calc(100% + 8px); width: min(290px, calc(100vw - 32px)); padding: 10px; display: grid; gap: 4px; background: #fff; border: 1px solid var(--inicio-borde); border-radius: 14px; box-shadow: var(--ids-shadow-card); }
.inicio-menu-movil nav a { min-height: 48px; display: flex; align-items: center; padding: 0 12px; color: var(--inicio-tinta); border-radius: 8px; text-decoration: none; }
.inicio-menu-movil nav a:hover { background: var(--inicio-verde-claro); }

.inicio-boton, .inicio-boton-secundario { min-height: 52px; padding: 0 22px; display: inline-flex; align-items: center; justify-content: center; gap: 12px; border: 1px solid transparent; border-radius: 9px; font: inherit; font-weight: 700; text-align: center; text-decoration: none; transition: background var(--ids-transition), color var(--ids-transition), border-color var(--ids-transition), transform var(--ids-transition); }
.inicio-boton { color: #fff !important; background: var(--inicio-verde); box-shadow: 0 5px 14px rgba(23, 79, 56, .15); }
.inicio-boton:hover { background: var(--inicio-verde-oscuro); transform: translateY(-1px); }
.inicio-boton svg, .inicio-roles svg { width: 20px; height: 20px; flex: none; }
.inicio-boton-nav { min-height: 46px; padding-inline: 20px; }
.inicio-boton-secundario { color: var(--inicio-verde-oscuro) !important; border-color: #aebdb2; background: rgba(255,255,255,.68); }
.inicio-boton-secundario:hover { background: #fff; border-color: var(--inicio-verde); }

.inicio-hero { position: relative; overflow: hidden; padding: clamp(48px, 6.5vw, 82px) 0 68px; background: linear-gradient(105deg, #f6f8f5 0%, #f6f8f5 56%, #edf3ee 100%); }
.inicio-hero::before { position: absolute; top: -220px; right: -190px; width: 540px; height: 540px; border: 1px solid rgba(33,107,75,.09); border-radius: 50%; content: ''; }
.inicio-hero-grid { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) minmax(390px, .94fr); align-items: center; gap: clamp(32px, 6vw, 88px); }
.inicio-hero-texto { max-width: 610px; }
.inicio-ceja { margin: 0 0 17px; color: var(--inicio-verde); font-size: .875rem; font-weight: 750; letter-spacing: .09em; text-transform: uppercase; }
.inicio-hero .inicio-ceja { display: flex; align-items: center; gap: 10px; }
.inicio-hero .inicio-ceja span, .inicio-punto { width: 8px; height: 8px; border-radius: 50%; background: var(--inicio-verde); }
.inicio-hero h1, .inicio-institucion h2, .inicio-comunidad h2, .inicio-acceso h2 { margin: 0; font-size: clamp(2.65rem, 5.15vw, 4.7rem); line-height: 1.04; letter-spacing: -.055em; font-weight: 720; }
.inicio-hero h1 em, .inicio-institucion h2 em, .inicio-comunidad h2 em { color: var(--inicio-verde); font-style: normal; }
.inicio-bajada { max-width: 545px; margin: 25px 0 0; color: var(--inicio-secundario); font-size: 1.125rem; line-height: 1.7; }
.inicio-acciones { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-top: 30px; }
.inicio-hero-nota { margin: 22px 0 0; color: #59675e; font-size: .9375rem; }
.inicio-hero-foto { min-width: 0; margin: 0; padding: 9px; background: #fff; border: 1px solid rgba(23,79,56,.12); border-radius: 18px; box-shadow: 0 20px 48px rgba(27,57,39,.12); }
.inicio-hero-foto img { width: 100%; height: auto; max-height: 335px; display: block; object-fit: cover; object-position: center; border-radius: 11px; }
.inicio-hero-foto figcaption { min-height: 42px; padding: 9px 8px 0; display: flex; align-items: center; gap: 9px; color: var(--inicio-secundario); font-size: .875rem; }
.inicio-hero-foto figcaption span { width: 7px; height: 7px; flex: none; background: var(--inicio-verde); border-radius: 50%; }
.inicio-indicador-scroll { position: absolute; bottom: 22px; left: 50%; display: flex; align-items: center; gap: 10px; color: #536159 !important; font-size: .875rem; text-decoration: none; transform: translateX(-50%); }
.inicio-indicador-scroll span { width: 20px; height: 30px; display: inline-block; border: 1px solid #8b9d90; border-radius: 12px; }
.inicio-indicador-scroll span::after { width: 3px; height: 6px; margin: 6px auto; display: block; border-radius: 2px; background: var(--inicio-verde); content: ''; }

.inicio-institucion { padding: clamp(58px, 7vw, 88px) 0; background: #fff; }
.inicio-institucion-grid { display: grid; grid-template-columns: 1fr 1fr; gap: clamp(35px, 8vw, 120px); align-items: center; }
.inicio-institucion .inicio-ceja, .inicio-comunidad .inicio-ceja, .inicio-acceso .inicio-ceja { margin-bottom: 17px; }
.inicio-institucion h2, .inicio-comunidad h2 { max-width: 540px; font-size: clamp(2.2rem, 4vw, 3.45rem); line-height: 1.1; }
.inicio-institucion-cuerpo p { margin: 0; color: var(--inicio-secundario); font-size: 1.0625rem; line-height: 1.8; }
.inicio-enlace { display: inline-flex; align-items: center; gap: 10px; margin-top: 23px; color: var(--inicio-verde) !important; font-weight: 700; text-decoration: none; }
.inicio-enlace span { font-size: 1.2rem; transition: transform var(--ids-transition); }
.inicio-enlace:hover span { transform: translateX(4px); }

.inicio-seccion { padding: clamp(58px, 7vw, 82px) 0; }
.inicio-funciones { background: var(--inicio-fondo); }
.inicio-seccion-cabecera { max-width: 680px; margin-bottom: 43px; }
.inicio-seccion-cabecera .inicio-ceja { margin-bottom: 13px; }
.inicio-seccion-cabecera h2 { margin: 0; color: var(--inicio-tinta); font-size: clamp(2.15rem, 4vw, 3.15rem); line-height: 1.12; letter-spacing: -.045em; }
.inicio-seccion-cabecera > p:last-child { margin: 15px 0 0; color: var(--inicio-secundario); font-size: 1.0625rem; line-height: 1.65; }
.inicio-funciones-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-top: 1px solid var(--inicio-borde); border-left: 1px solid var(--inicio-borde); }
.inicio-funcion { min-height: 224px; padding: 27px 28px 30px; position: relative; background: rgba(255,255,255,.55); border-right: 1px solid var(--inicio-borde); border-bottom: 1px solid var(--inicio-borde); transition: background var(--ids-transition), box-shadow var(--ids-transition); }
.inicio-funcion:hover { z-index: 1; background: #fff; box-shadow: var(--ids-shadow-card); }
.inicio-funcion-numero { color: #6a8473; font-size: .875rem; font-variant-numeric: tabular-nums; font-weight: 700; }
.inicio-funcion-linea { width: 32px; height: 2px; margin: 23px 0 17px; display: block; background: var(--inicio-verde); }
.inicio-funcion h3 { margin: 0 0 9px; color: var(--inicio-tinta); font-size: 1.1875rem; line-height: 1.35; letter-spacing: -.02em; }
.inicio-funcion p { max-width: 330px; margin: 0; color: var(--inicio-secundario); font-size: 1rem; line-height: 1.6; }

.inicio-comunidad { padding: clamp(58px, 7vw, 82px) 0; color: #fff; background: var(--inicio-verde-oscuro); }
.inicio-comunidad-grid { display: grid; grid-template-columns: .9fr 1fr; gap: clamp(40px, 8vw, 110px); align-items: center; }
.inicio-comunidad .inicio-ceja { color: #bdd4c4; }
.inicio-comunidad h2 { color: #fff; }
.inicio-comunidad h2 em { color: #c1dac9; }
.inicio-comunidad-intro > p:last-child { max-width: 450px; margin: 20px 0 0; color: #d9e5dc; font-size: 1.0625rem; line-height: 1.7; }
.inicio-roles { margin: 0; padding: 0; list-style: none; border-top: 1px solid rgba(255,255,255,.28); }
.inicio-roles li { min-height: 71px; display: grid; grid-template-columns: 42px 1fr 22px; align-items: center; gap: 14px; border-bottom: 1px solid rgba(255,255,255,.28); font-size: 1.0625rem; font-weight: 600; }
.inicio-roles li > span { color: #bdd4c4; font-size: .875rem; }
.inicio-roles svg { color: #bdd4c4; }

.inicio-equipo { padding: clamp(58px, 7vw, 82px) 0; background: #f3f6f3; }
.inicio-equipo-grid { display: grid; grid-template-columns: minmax(220px, .72fr) minmax(0, 1.5fr); align-items: center; gap: clamp(28px, 5vw, 72px); }
.inicio-equipo .inicio-ceja { margin-bottom: 13px; }
.inicio-equipo h2 { margin: 0; color: var(--inicio-verde-oscuro); font-size: clamp(2rem, 3.5vw, 2.8rem); line-height: 1.12; letter-spacing: -.045em; }
.inicio-equipo-intro p:last-child { margin: 17px 0 0; color: var(--inicio-secundario); font-size: 1rem; line-height: 1.65; }
.inicio-equipo-foto { min-width: 0; margin: 0; padding: 8px; background: #fff; border: 1px solid var(--inicio-borde); border-radius: 14px; box-shadow: 0 12px 30px rgba(27,57,39,.08); }
.inicio-equipo-foto img { width: 100%; height: auto; display: block; object-fit: contain; border-radius: 8px; }
.inicio-equipo-foto figcaption { padding: 11px 8px 4px; color: var(--inicio-secundario); font-size: .875rem; }

.inicio-acceso { padding: clamp(60px, 7vw, 86px) 0; background: #edf3ee; }
.inicio-acceso-panel { display: flex; justify-content: space-between; align-items: center; gap: 40px; }
.inicio-acceso h2 { max-width: 670px; font-size: clamp(2.1rem, 3.8vw, 3.2rem); line-height: 1.12; }
.inicio-acceso-panel > div > p:last-child { max-width: 650px; margin: 16px 0 0; color: var(--inicio-secundario); font-size: 1.0625rem; line-height: 1.65; }
.inicio-boton-claro { flex: none; }

.inicio-footer { padding: 42px 0 21px; color: #e5eee8; background: #123c2b; }
.inicio-footer-principal { padding-bottom: 34px; display: flex; justify-content: space-between; gap: 35px; }
.inicio-footer-marca { display: flex; flex-direction: column; gap: 7px; }
.inicio-footer-marca strong { color: #fff; font-size: 1.0625rem; }
.inicio-footer-marca span { color: #d0dfd4; font-size: .9375rem; }
.inicio-footer nav { display: flex; flex-wrap: wrap; align-content: flex-start; gap: 14px 25px; }
.inicio-footer nav a { min-height: 40px; display: inline-flex; align-items: center; color: #e5eee8; }
.inicio-footer-base { padding-top: 17px; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; border-top: 1px solid rgba(255,255,255,.2); color: #d0dfd4; font-size: .875rem; }
.inicio-footer-base a { color: #fff; text-decoration: none; }

@media (max-width: 900px) {
  .inicio-hero-grid { grid-template-columns: minmax(0, 1fr) minmax(300px, .82fr); gap: 32px; }
  .inicio-hero h1 { font-size: clamp(2.65rem, 6vw, 4rem); }
  .inicio-funcion { padding-inline: 21px; }
}

@media (max-width: 720px) {
  .inicio-contenedor, .inicio-header-interior { width: min(100% - 36px, 560px); }
  .inicio-header-interior { min-height: 72px; }
  .inicio-nav-escritorio { display: none; }
  .inicio-menu-movil { display: block; }
  .inicio-hero { padding: 55px 0 76px; }
  .inicio-hero-grid { grid-template-columns: 1fr; gap: 34px; }
  .inicio-hero h1 { max-width: 570px; font-size: clamp(2.7rem, 10vw, 4rem); }
  .inicio-bajada { margin-top: 19px; font-size: 1.0625rem; }
  .inicio-hero-foto { width: min(100%, 597px); margin-inline: auto; }
  .inicio-indicador-scroll { display: none; }
  .inicio-institucion-grid, .inicio-comunidad-grid { grid-template-columns: 1fr; gap: 27px; }
  .inicio-equipo-grid { grid-template-columns: 1fr; gap: 22px; }
  .inicio-institucion { padding-block: 68px; }
  .inicio-seccion, .inicio-comunidad { padding-block: 68px; }
  .inicio-seccion-cabecera { margin-bottom: 30px; }
  .inicio-funciones-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .inicio-funcion { min-height: 220px; padding: 23px 18px; }
  .inicio-acceso-panel { align-items: flex-start; flex-direction: column; gap: 25px; }
  .inicio-footer-principal { flex-direction: column; }
  .inicio-footer nav { gap: 6px 22px; }
}

@media (max-width: 440px) {
  .inicio-contenedor, .inicio-header-interior { width: min(100% - 32px, 390px); }
  .inicio-marca-nombre { font-size: .98rem; }
  .inicio-marca-descripcion { font-size: .8125rem; }
  .inicio-hero { padding-top: 45px; }
  .inicio-hero h1 { font-size: 2.65rem; }
  .inicio-acciones { align-items: stretch; flex-direction: column; }
  .inicio-boton, .inicio-boton-secundario { width: 100%; }
  .inicio-funciones-grid { grid-template-columns: 1fr; }
  .inicio-funcion { min-height: 0; padding: 22px; }
  .inicio-funcion-linea { margin: 15px 0 12px; }
  .inicio-footer-base { flex-direction: column; }
}

@media (prefers-reduced-motion: reduce) {
  .inicio-publico *, .inicio-publico *::before, .inicio-publico *::after { scroll-behavior: auto !important; transition-duration: .01ms !important; animation-duration: .01ms !important; animation-iteration-count: 1 !important; }
}
</style>
