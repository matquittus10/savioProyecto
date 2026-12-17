<template>
  <section class="login-view" aria-labelledby="login-title">
    <div class="login-layout">
      <aside class="login-intro">
        <p class="login-eyebrow">Instituto Domingo Savio · Nivel Secundario</p>
        <h2>Tu comunidad educativa, <span>más cerca.</span></h2>
        <p>Accede al seguimiento académico, la comunicación institucional y las herramientas de tu perfil.</p>
        <div class="login-intro-rule" aria-hidden="true"></div>
        <p class="login-intro-note">Cada integrante cuenta con un espacio y permisos de acceso propios.</p>
      </aside>

      <div class="login-main-column">
        <div class="login-card">
          <div class="login-top-bar">
            <a href="/" class="login-back-link" @click.prevent="volverAlInicio">
              <span aria-hidden="true">←</span>
              Volver al inicio
            </a>
          </div>
          <div class="login-card-heading">
            <p class="login-eyebrow">Acceso a la plataforma</p>
            <h1 id="login-title">Ingresa a tu espacio educativo</h1>
            <p>Selecciona la forma de ingreso correspondiente a tu cuenta.</p>
          </div>

          <p class="login-alert login-alert-info">
            <strong>Demostración académica.</strong> Usamos autenticación simulada y datos ficticios.
            No se envían mensajes al celular.
          </p>

          <div v-if="modo !== 'recuperar'" class="login-methods" aria-label="Método de ingreso">
            <button
              type="button"
              class="login-method"
              :class="{ activo: modo === 'familia' }"
              :aria-pressed="modo === 'familia'"
              @click="cambiarModo('familia')"
            >
              <span class="login-method-title">Familias y apoderados</span>
              <span class="login-method-detail">Carnet o celular</span>
            </button>
            <button
              type="button"
              class="login-method"
              :class="{ activo: modo === 'institucional' }"
              :aria-pressed="modo === 'institucional'"
              @click="cambiarModo('institucional')"
            >
              <span class="login-method-title">Acceso institucional</span>
              <span class="login-method-detail">Docentes, estudiantes y personal</span>
            </button>
          </div>

          <div v-else class="login-recovery-heading">
            <p class="login-eyebrow">Recuperación de acceso</p>
            <h2>Recupera tu ingreso</h2>
            <p>Usa el carnet o número de celular registrado en la institución.</p>
          </div>

          <div v-if="errorMsg" class="login-alert login-alert-error" role="alert">{{ errorMsg }}</div>
          <div v-if="infoMsg" class="login-alert login-alert-info" role="status" aria-live="polite">{{ infoMsg }}</div>
          <p v-if="enviando" class="login-progress" role="status" aria-live="polite">Procesando tu solicitud…</p>

          <form
            v-if="modo === 'familia'"
            class="login-form"
            :aria-busy="enviando"
            @submit.prevent="pasoFamilia === 1 ? pedirCodigo() : validarCodigo()"
          >
            <p class="login-form-help">Ingresa sin correo electrónico con el dato registrado en la institución.</p>
            <div class="login-field">
              <label for="id-familia">Carnet de identidad (CI) o número de celular</label>
              <input
                id="id-familia"
                v-model="identificadorFamilia"
                :readonly="enviando || pasoFamilia === 2"
                type="text"
                inputmode="numeric"
                placeholder="Escribe tu CI o celular"
                autocomplete="off"
                required
              />
            </div>

            <div v-if="pasoFamilia === 2" class="login-field">
              <label for="codigo-6">Código de 6 números</label>
              <input
                id="codigo-6"
                v-model="codigoSeis"
                class="login-code-input"
                type="text"
                inputmode="numeric"
                maxlength="6"
                autocomplete="one-time-code"
                placeholder="Código de 6 números"
                required
              />
              <p v-if="codigoDemoVisible" class="login-demo-code">
                Código de demostración: <strong>{{ codigoDemoVisible }}</strong>
              </p>
              <p v-else class="login-field-hint">
                Por seguridad, esta instancia no muestra el código en pantalla para este acceso. Consulta con quien dirige la demostración.
              </p>
            </div>

            <div class="login-actions">
              <button type="submit" class="login-button login-button-primary" :disabled="enviando">
                {{ enviando ? 'Procesando…' : pasoFamilia === 1 ? 'Recibir código' : 'Ingresar al portal familiar' }}
              </button>
              <button
                v-if="pasoFamilia === 2"
                type="button"
                class="login-button login-button-secondary"
                :disabled="enviando"
                @click="cambiarModo('familia')"
              >
                Cambiar número
              </button>
            </div>
          </form>

          <div v-if="modo === 'institucional'" class="login-form-stack">
            <form class="login-form" :aria-busy="enviando" @submit.prevent="ingresarInstitucional">
              <div class="login-field">
                <label for="usuario-inst">Usuario institucional</label>
                <input
                  id="usuario-inst"
                  v-model="usuarioInst"
                  type="text"
                  autocomplete="username"
                  required
                />
              </div>
              <div class="login-field">
                <label for="pass-inst">Contraseña</label>
                <input
                  id="pass-inst"
                  v-model="passwordInst"
                  type="password"
                  autocomplete="current-password"
                  required
                />
              </div>
              <button type="submit" class="login-button login-button-primary" :disabled="enviando">
                {{ enviando ? 'Ingresando…' : 'Ingresar' }}
              </button>
            </form>

            <div class="login-sso">
              <p class="login-sso-title">Opción para docentes y estudiantes</p>
              <form class="login-form" :aria-busy="enviando" @submit.prevent="ingresarSso">
                <div class="login-field">
                  <label for="correo-sso">Correo institucional de Microsoft 365</label>
                  <input id="correo-sso" v-model="correoSso" type="email" autocomplete="username" />
                </div>
                <button type="submit" class="login-button login-button-secondary" :disabled="enviando">
                  Ingresar con Microsoft 365 <span class="login-simulated">(simulado)</span>
                </button>
              </form>
            </div>
          </div>

          <form
            v-if="modo === 'recuperar'"
            class="login-form"
            :aria-busy="enviando"
            @submit.prevent="pasoRec === 1 ? pedirCodigoRecuperacion() : confirmarRecuperacion()"
          >
            <div class="login-field">
              <label for="rec-id">Carnet de identidad (CI) o número de celular registrado</label>
              <input
                id="rec-id"
                v-model="recIdentificador"
                :readonly="enviando || pasoRec === 2"
                type="text"
                inputmode="numeric"
                autocomplete="off"
                required
              />
            </div>

            <template v-if="pasoRec === 2">
              <p class="login-field-hint">
                El código de recuperación nunca se muestra en pantalla. Para probar el acceso familiar, vuelve a las opciones de ingreso.
              </p>
              <div class="login-field">
                <label for="rec-codigo">Código de recuperación de 6 números</label>
                <input id="rec-codigo" v-model="recCodigo" class="login-code-input" type="text" maxlength="6" inputmode="numeric" autocomplete="one-time-code" required />
              </div>
              <div class="login-field">
                <label for="rec-pass">Nueva contraseña (solo para cuentas institucionales)</label>
                <input id="rec-pass" v-model="recNuevaPass" type="password" autocomplete="new-password" placeholder="Mínimo 6 caracteres" />
                <span class="login-field-hint">Las familias pueden dejar este campo vacío.</span>
              </div>
            </template>

            <button type="submit" class="login-button login-button-primary" :disabled="enviando">
              {{ enviando ? 'Procesando…' : pasoRec === 1 ? 'Solicitar código de recuperación' : 'Restablecer e ingresar' }}
            </button>
          </form>

          <div class="login-recovery-link">
            <button
              v-if="modo !== 'recuperar'"
              type="button"
              class="login-text-button"
              @click="cambiarModo('recuperar')"
            >
              ¿Olvidaste tu acceso? Recupera tu ingreso
            </button>
            <button v-else type="button" class="login-text-button" @click="cambiarModo('familia')">
              Volver a las opciones de ingreso
            </button>
          </div>
        </div>

        <details class="login-demo">
          <summary>Accesos para demostración académica</summary>
          <div class="login-demo-content">
            <p>Estos accesos utilizan cuentas y datos ficticios. Úsalos únicamente en una instancia preparada para demostración.</p>
            <div class="login-demo-grid">
              <button type="button" class="login-demo-button" @click="rellenarFamilia('71520101')">Familia · vínculo multihijo y retiro</button>
              <button type="button" class="login-demo-button" @click="rellenarFamilia('71520102')">Familia · solo consulta</button>
              <button type="button" class="login-demo-button" @click="rellenarFamilia('72033445')">Familia · apoderada no parental</button>
              <button type="button" class="login-demo-button" @click="entrarDirecto('diego.morales')">Docente · Matemática y Física</button>
              <button type="button" class="login-demo-button" @click="entrarDirecto('martha.gutierrez')">Docente · Comunicación</button>
              <button type="button" class="login-demo-button" @click="entrarDirecto('ana.quispe')">Estudiante</button>
              <button type="button" class="login-demo-button" @click="entrarDirecto('julio.garcia')">Regencia</button>
              <button type="button" class="login-demo-button" @click="entrarDirecto('carmen.valdez')">Secretaría</button>
              <button type="button" class="login-demo-button" @click="entrarDirecto('eduardo.salinas')">Dirección general</button>
            </div>
          </div>
        </details>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore, RUTAS_POR_ROL } from '../stores/authStore';

const router = useRouter();
const auth = useAuthStore();

const modo = ref('familia');
const enviando = ref(false);
const errorMsg = ref('');
const infoMsg = ref('');

// Familia
const identificadorFamilia = ref('');
const pasoFamilia = ref(1);
const codigoSeis = ref('');
const codigoDemoVisible = ref('');

// Institucional
const usuarioInst = ref('');
const passwordInst = ref('');
const correoSso = ref('');

// Recuperación
const recIdentificador = ref('');
const pasoRec = ref(1);
const recCodigo = ref('');
const recNuevaPass = ref('');

function cambiarModo(nuevo) {
  modo.value = nuevo;
  pasoFamilia.value = 1;
  codigoSeis.value = '';
  codigoDemoVisible.value = '';
  pasoRec.value = 1;
  recCodigo.value = '';
  recNuevaPass.value = '';
  errorMsg.value = '';
  infoMsg.value = '';
}

function volverAlInicio() {
  router.push('/');
}

function extraerError(err) {
  return err?.response?.data?.error || 'No se pudo completar la operación. Verifica tu conexión.';
}

async function pedirCodigo() {
  enviando.value = true;
  errorMsg.value = '';
  codigoSeis.value = '';
  codigoDemoVisible.value = '';
  try {
    const data = await auth.solicitarCodigoFamilia(identificadorFamilia.value, 'login');
    if (modo.value !== 'familia') return;
    pasoFamilia.value = 2;
    infoMsg.value = data.mensaje;
    codigoDemoVisible.value = data.codigoDemo || '';
    if (data.codigoDemo) {
      codigoSeis.value = data.codigoDemo;
    }
  } catch (err) {
    errorMsg.value = extraerError(err);
  } finally {
    enviando.value = false;
  }
}

async function validarCodigo() {
  enviando.value = true;
  errorMsg.value = '';
  try {
    const usuario = await auth.verificarCodigoFamilia(identificadorFamilia.value, codigoSeis.value);
    router.push(RUTAS_POR_ROL[usuario.rol]);
  } catch (err) {
    errorMsg.value = extraerError(err);
  } finally {
    enviando.value = false;
  }
}

async function ingresarInstitucional() {
  enviando.value = true;
  errorMsg.value = '';
  try {
    const usuario = await auth.loginInstitucional(usuarioInst.value, passwordInst.value);
    router.push(RUTAS_POR_ROL[usuario.rol]);
  } catch (err) {
    errorMsg.value = extraerError(err);
  } finally {
    enviando.value = false;
  }
}

async function ingresarSso() {
  enviando.value = true;
  errorMsg.value = '';
  try {
    const usuario = await auth.loginSsoM365(correoSso.value);
    router.push(RUTAS_POR_ROL[usuario.rol]);
  } catch (err) {
    errorMsg.value = extraerError(err);
  } finally {
    enviando.value = false;
  }
}

async function pedirCodigoRecuperacion() {
  enviando.value = true;
  errorMsg.value = '';
  recCodigo.value = '';
  try {
    const data = await auth.solicitarCodigoFamilia(recIdentificador.value, 'recuperacion');
    if (modo.value !== 'recuperar') return;
    pasoRec.value = 2;
    infoMsg.value = data.mensaje;
  } catch (err) {
    errorMsg.value = extraerError(err);
  } finally {
    enviando.value = false;
  }
}

async function confirmarRecuperacion() {
  enviando.value = true;
  errorMsg.value = '';
  try {
    const data = await auth.recuperarAcceso({
      identificador: recIdentificador.value,
      codigo: recCodigo.value,
      nuevaPassword: recNuevaPass.value || undefined
    });
    router.push(RUTAS_POR_ROL[data.usuario.rol]);
  } catch (err) {
    errorMsg.value = extraerError(err);
  } finally {
    enviando.value = false;
  }
}

function rellenarFamilia(celular) {
  if (enviando.value) return;
  cambiarModo('familia');
  identificadorFamilia.value = celular;
  pedirCodigo();
}

async function entrarDirecto(usuario) {
  cambiarModo('institucional');
  usuarioInst.value = usuario;
  passwordInst.value = 'Savio2026!';
  await ingresarInstitucional();
}
</script>

<style scoped>
.login-view {
  width: 100%;
  max-width: 1080px;
  margin: 0 auto;
  padding: clamp(1rem, 3vw, 2.25rem) 0 2.5rem;
  color: #202b25;
}

.login-layout {
  display: grid;
  grid-template-columns: minmax(250px, 0.8fr) minmax(0, 1.2fr);
  align-items: stretch;
  overflow: hidden;
  background: #fff;
  border: 1px solid #dce3dd;
  border-radius: 20px;
  box-shadow: 0 18px 48px rgba(23, 49, 35, 0.09);
}

.login-intro {
  position: relative;
  min-height: 100%;
  padding: clamp(2rem, 4.5vw, 3.5rem) clamp(1.5rem, 4vw, 3rem);
  display: flex;
  flex-direction: column;
  justify-content: center;
  overflow: hidden;
  color: #fff;
  background: #174f38;
}

.login-intro::after {
  position: absolute;
  right: -125px;
  bottom: -160px;
  width: 310px;
  height: 310px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 50%;
  content: '';
  pointer-events: none;
}

.login-eyebrow {
  margin: 0 0 0.8rem;
  color: #286c4d;
  font-size: 0.875rem;
  font-weight: 750;
  letter-spacing: 0.07em;
  line-height: 1.5;
  text-transform: uppercase;
}

.login-intro .login-eyebrow {
  color: #d2e5d8;
}

.login-intro h2 {
  max-width: 420px;
  margin: 0;
  color: #fff;
  font-size: clamp(2.1rem, 4vw, 3.3rem);
  font-weight: 720;
  letter-spacing: -0.05em;
  line-height: 1.08;
}

.login-intro h2 span {
  display: block;
  color: #c7dfcf;
}

.login-intro > p:not(.login-eyebrow) {
  max-width: 390px;
  margin: 1.25rem 0 0;
  color: #e4eee7;
  font-size: 1.0625rem;
  line-height: 1.7;
}

.login-intro-rule {
  width: 48px;
  height: 2px;
  margin-top: 2rem;
  background: #bad5c3;
}

.login-intro .login-intro-note {
  margin-top: 1rem !important;
  color: #d2e5d8 !important;
  font-size: 0.9375rem !important;
}

.login-main-column {
  min-width: 0;
  padding: clamp(1.5rem, 4vw, 3rem);
  background: #fff;
}

.login-top-bar {
  margin-bottom: 1rem;
}

.login-back-link {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 44px;
  padding: 0.35rem 0.65rem 0.35rem 0.25rem;
  border-radius: 8px;
  color: #174f38;
  font-size: 0.9375rem;
  font-weight: 700;
  text-decoration: none;
  transition: background-color 160ms ease, color 160ms ease;
}

.login-back-link:hover {
  background: #e8f0eb;
  color: #174f38;
}

.login-back-link:focus-visible {
  outline: 3px solid #216b4b;
  outline-offset: 3px;
}

.login-card-heading h1,
.login-recovery-heading h2 {
  margin: 0;
  color: #174f38;
  font-size: clamp(1.8rem, 3vw, 2.25rem);
  font-weight: 720;
  letter-spacing: -0.04em;
  line-height: 1.15;
}

.login-card-heading > p:last-child,
.login-recovery-heading > p:last-child {
  margin: 0.65rem 0 0;
  color: #536159;
  font-size: 1rem;
  line-height: 1.6;
}

.login-methods {
  margin: 1.5rem 0 1.25rem;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.7rem;
}

.login-method {
  min-width: 0;
  min-height: 78px;
  padding: 0.85rem 0.9rem;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 0.25rem;
  color: #29372f;
  background: #fff;
  border: 1px solid #cbd7ce;
  border-radius: 10px;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.login-method:hover {
  border-color: #216b4b;
  background: #f8faf8;
}

.login-method.activo {
  color: #174f38;
  background: #e8f0eb;
  border-color: #216b4b;
  box-shadow: inset 0 0 0 1px #216b4b;
}

.login-method-title {
  font-size: 0.9375rem;
  font-weight: 750;
  line-height: 1.35;
}

.login-method-detail {
  color: #536159;
  font-size: 0.875rem;
  line-height: 1.35;
}

.login-form-stack {
  display: grid;
  gap: 1.25rem;
}

.login-form {
  display: grid;
  gap: 1rem;
}

.login-form-help {
  margin: 0;
  color: #536159;
  font-size: 1rem;
  line-height: 1.55;
}

.login-field {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.login-field label {
  color: #26352c;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.4;
}

.login-field input {
  width: 100%;
  min-height: 48px;
  padding: 0.7rem 0.8rem;
  color: #202b25;
  background: #fff;
  border: 1px solid #9eafa3;
  border-radius: 8px;
  font: inherit;
  font-size: 1rem;
}

.login-field input:focus-visible,
.login-button:focus-visible,
.login-text-button:focus-visible,
.login-demo summary:focus-visible,
.login-demo-button:focus-visible {
  outline: 3px solid #216b4b;
  outline-offset: 3px;
}

.login-field-hint {
  color: #536159;
  font-size: 0.9375rem;
  line-height: 1.45;
}

.login-code-input {
  max-width: 250px;
  font-size: 1.25rem !important;
  font-variant-numeric: tabular-nums;
  font-weight: 700 !important;
  letter-spacing: 0.2em;
  text-align: center;
}

.login-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
}

.login-button {
  min-height: 48px;
  padding: 0.7rem 1.1rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  border: 1px solid transparent;
  border-radius: 8px;
  font: inherit;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.35;
  text-align: center;
  cursor: pointer;
  transition: background-color 160ms ease, border-color 160ms ease, transform 160ms ease;
}

.login-button-primary {
  color: #fff;
  background: #216b4b;
}

.login-button-primary:hover:not(:disabled) {
  background: #174f38;
  transform: translateY(-1px);
}

.login-button-secondary {
  color: #174f38;
  background: #fff;
  border-color: #8ea294;
}

.login-button-secondary:hover:not(:disabled) {
  background: #e8f0eb;
  border-color: #216b4b;
}

.login-button:disabled {
  opacity: 0.62;
  cursor: wait;
}

.login-alert,
.login-progress,
.login-demo-code {
  margin: 1rem 0 0;
  padding: 0.8rem 0.9rem;
  border-radius: 8px;
  font-size: 0.9375rem;
  line-height: 1.55;
}

.login-alert-error {
  color: #7f1d1d;
  background: #fee2e2;
  border: 1px solid #dc2626;
}

.login-alert-info {
  color: #14532d;
  background: #dcfce7;
  border: 1px solid #16a34a;
}

.login-progress {
  color: #174f38;
  background: #e8f0eb;
}

.login-demo-code {
  color: #78350f;
  background: #fef3c7;
  border: 1px solid #d97706;
}

.login-recovery-link {
  margin-top: 1.2rem;
  padding-top: 1rem;
  border-top: 1px solid #e0e6e1;
}

.login-text-button {
  min-height: 44px;
  padding: 0.4rem 0;
  color: #174f38;
  background: transparent;
  border: 0;
  font: inherit;
  font-size: 0.9375rem;
  font-weight: 700;
  text-align: left;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.login-recovery-heading {
  margin: 1.4rem 0 1rem;
}

.login-sso {
  padding-top: 1.15rem;
  border-top: 1px solid #dce3dd;
}

.login-sso-title {
  margin: 0 0 0.85rem;
  color: #35433b;
  font-size: 0.9375rem;
  font-weight: 700;
}

.login-simulated {
  font-size: 0.875rem;
  font-weight: 500;
}

.login-demo {
  margin-top: 1rem;
  background: #fff;
  border: 1px solid #cbd7ce;
  border-radius: 12px;
}

.login-demo summary {
  min-height: 52px;
  padding: 0.8rem 1rem;
  display: flex;
  align-items: center;
  color: #35433b;
  font-size: 0.9375rem;
  font-weight: 700;
  cursor: pointer;
}

.login-demo-content {
  padding: 0 1rem 1rem;
  border-top: 1px solid #e0e6e1;
}

.login-demo-content > p {
  margin: 0.85rem 0;
  color: #536159;
  font-size: 0.9375rem;
  line-height: 1.55;
}

.login-demo-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.5rem;
}

.login-demo-button {
  min-height: 44px;
  padding: 0.6rem 0.7rem;
  color: #174f38;
  background: #f4f7f4;
  border: 1px solid #d3ded5;
  border-radius: 7px;
  font: inherit;
  font-size: 0.875rem;
  font-weight: 650;
  line-height: 1.4;
  text-align: left;
  cursor: pointer;
}

.login-demo-button:hover {
  background: #e8f0eb;
  border-color: #216b4b;
}

@media (max-width: 820px) {
  .login-layout {
    grid-template-columns: minmax(0, 0.7fr) minmax(0, 1.3fr);
  }

  .login-demo-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 650px) {
  .login-view {
    padding-top: 0.25rem;
  }

  .login-layout {
    grid-template-columns: 1fr;
    border-radius: 14px;
  }

  .login-intro {
    min-height: auto;
    padding: 1.4rem 1.25rem;
  }

  .login-intro h2 {
    max-width: 520px;
    font-size: clamp(1.8rem, 8vw, 2.45rem);
  }

  .login-intro > p:not(.login-eyebrow) {
    margin-top: 0.7rem;
    font-size: 1rem;
  }

  .login-intro-rule,
  .login-intro-note {
    display: none;
  }

  .login-main-column {
    padding: 1.25rem;
  }

  .login-methods {
    grid-template-columns: 1fr;
    gap: 0.5rem;
  }

  .login-method {
    min-height: 66px;
  }
}

@media (max-width: 400px) {
  .login-main-column {
    padding: 1rem;
  }

  .login-actions {
    flex-direction: column;
  }

  .login-actions .login-button,
  .login-form > .login-button,
  .login-sso .login-button {
    width: 100%;
  }

  .login-demo-grid {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .login-view *,
  .login-view *::before,
  .login-view *::after {
    transition-duration: 0.01ms !important;
  }
}
</style>
