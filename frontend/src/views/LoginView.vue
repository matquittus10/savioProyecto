<template>
  <section aria-labelledby="titulo-acceso">
    <div class="card">
      <div class="etiqueta-rol">Acceso inclusivo · Máximo 3 pasos</div>
      <h2 id="titulo-acceso" class="card-titulo">Ingresa a tu espacio educativo</h2>
      <p class="subtitulo">
        Elige tu tipo de cuenta. Las familias y apoderados ingresan solo con su carnet (CI) o número de celular, sin necesidad de correo electrónico.
      </p>

      <div class="tabs" role="tablist">
        <button
          type="button"
          class="tab-btn"
          :class="{ activo: modo === 'familia' }"
          role="tab"
          :aria-selected="modo === 'familia'"
          @click="cambiarModo('familia')"
        >
          Ingreso Familias / Apoderados (CI o Celular)
        </button>
        <button
          type="button"
          class="tab-btn"
          :class="{ activo: modo === 'institucional' }"
          role="tab"
          :aria-selected="modo === 'institucional'"
          @click="cambiarModo('institucional')"
        >
          Ingreso Docentes / Estudiantes / Personal
        </button>
        <button
          type="button"
          class="tab-btn"
          :class="{ activo: modo === 'recuperar' }"
          role="tab"
          :aria-selected="modo === 'recuperar'"
          @click="cambiarModo('recuperar')"
        >
          ¿Olvidaste tu acceso? Recupéralo aquí
        </button>
      </div>

      <div v-if="errorMsg" class="alerta alerta-error" role="alert">{{ errorMsg }}</div>
      <div v-if="infoMsg" class="alerta alerta-ok" role="status">{{ infoMsg }}</div>

      <!-- Flujo 1: Familias / Apoderados sin correo ni sigla técnica OTP (IT-01) -->
      <form v-if="modo === 'familia'" @submit.prevent="pasoFamilia === 1 ? pedirCodigo() : validarCodigo()">
        <div class="campo">
          <label for="id-familia">Carnet de identidad (CI) o número de celular registrado</label>
          <input
            id="id-familia"
            v-model="identificadorFamilia"
            type="text"
            inputmode="tel"
            placeholder="Ejemplo: 71520101 o 4821901"
            autocomplete="tel"
            required
          />
        </div>

        <template v-if="pasoFamilia === 2">
          <div class="campo">
            <label for="codigo-6">Código de 6 números enviado a tu celular</label>
            <input
              id="codigo-6"
              v-model="codigoSeis"
              class="codigo-input"
              type="text"
              inputmode="numeric"
              maxlength="6"
              placeholder="Ej. 482910"
              required
            />
          </div>
          <p v-if="codigoDemoVisible" class="alerta alerta-ambar">
            Modo demostración: tu código de 6 números es <strong>{{ codigoDemoVisible }}</strong>
          </p>
        </template>

        <div class="fila-acciones">
          <button type="submit" class="btn btn-primario" :disabled="enviando">
            {{ pasoFamilia === 1 ? 'Recibir código de 6 números' : 'Ingresar al portal familiar' }}
          </button>
          <button
            v-if="pasoFamilia === 2"
            type="button"
            class="btn btn-secundario"
            @click="pasoFamilia = 1; codigoSeis = ''; codigoDemoVisible = ''"
          >
            Cambiar número
          </button>
        </div>
      </form>

      <!-- Flujo 2: Acceso Institucional + SSO M365 opcional -->
      <div v-if="modo === 'institucional'">
        <form @submit.prevent="ingresarInstitucional">
          <div class="campo">
            <label for="usuario-inst">Usuario institucional</label>
            <input
              id="usuario-inst"
              v-model="usuarioInst"
              type="text"
              placeholder="Ejemplo: diego.morales"
              autocomplete="username"
              required
            />
          </div>
          <div class="campo">
            <label for="pass-inst">Contraseña</label>
            <input
              id="pass-inst"
              v-model="passwordInst"
              type="password"
              autocomplete="current-password"
              required
            />
          </div>
          <div class="fila-acciones">
            <button type="submit" class="btn btn-primario" :disabled="enviando">Ingresar</button>
          </div>
        </form>

        <hr style="margin: 1.25rem 0; border: none; border-top: 1px solid var(--ids-borde)" />

        <form @submit.prevent="ingresarSso">
          <div class="campo">
            <label for="correo-sso">Opción Microsoft 365 (Docentes y Estudiantes)</label>
            <input
              id="correo-sso"
              v-model="correoSso"
              type="email"
              placeholder="Ejemplo: ana.quispe@ids.edu.bo"
            />
          </div>
          <button type="submit" class="btn btn-secundario" :disabled="enviando">
            Ingresar con Microsoft 365 (SSO simulado)
          </button>
        </form>
      </div>

      <!-- Flujo 3: Recuperación autónoma (< 2 min sin intervención de TI, RNF-03) -->
      <form v-if="modo === 'recuperar'" @submit.prevent="pasoRec === 1 ? pedirCodigoRecuperacion() : confirmarRecuperacion()">
        <p class="subtitulo">
          Restablece tu acceso sin esperar soporte técnico. Ingresa tu usuario, CI o celular registrado.
        </p>
        <div class="campo">
          <label for="rec-id">Usuario, CI o número de celular</label>
          <input id="rec-id" v-model="recIdentificador" type="text" placeholder="Ej. martha.gutierrez o 71520101" required />
        </div>

        <template v-if="pasoRec === 2">
          <p v-if="recCodigoDemo" class="alerta alerta-ambar">
            Código de recuperación (demo): <strong>{{ recCodigoDemo }}</strong>
          </p>
          <div class="campo">
            <label for="rec-codigo">Código de 6 números enviado a tu celular</label>
            <input id="rec-codigo" v-model="recCodigo" class="codigo-input" maxlength="6" inputmode="numeric" required />
          </div>
          <div class="campo">
            <label for="rec-pass">Nueva contraseña (solo cuentas institucionales; apoderados pueden dejar vacío)</label>
            <input id="rec-pass" v-model="recNuevaPass" type="password" placeholder="Mínimo 6 caracteres" />
          </div>
        </template>

        <button type="submit" class="btn btn-primario" :disabled="enviando">
          {{ pasoRec === 1 ? 'Enviar código de recuperación' : 'Restablecer e ingresar' }}
        </button>
      </form>
    </div>

    <!-- Accesos de demostración (datos 100% ficticios Ley N.° 548) -->
    <div class="card">
      <h3 class="card-titulo">Cuentas de prueba rápida (datos ficticios — Ley N.° 548)</h3>
      <p class="subtitulo">Contraseña institucional demo: <code>Savio2026!</code></p>
      <div class="grid-2">
        <button type="button" class="btn btn-suave" @click="rellenarFamilia('71520101')">
          Sra. Patricia Arce (Madre multihijo · Retiro)
        </button>
        <button type="button" class="btn btn-suave" @click="rellenarFamilia('71520102')">
          Sr. Roberto Flores (Padre · Solo consulta)
        </button>
        <button type="button" class="btn btn-suave" @click="rellenarFamilia('72033445')">
          Sra. Rosa María (Abuela apoderada sin correo)
        </button>
        <button type="button" class="btn btn-suave" @click="entrarDirecto('diego.morales')">
          Prof. Diego Morales (Docente · Mat/Fís)
        </button>
        <button type="button" class="btn btn-suave" @click="entrarDirecto('martha.gutierrez')">
          Profa. Martha Gutiérrez (Docente · Com)
        </button>
        <button type="button" class="btn btn-suave" @click="entrarDirecto('ana.quispe')">
          Ana Quispe (Estudiante · 3.° A)
        </button>
        <button type="button" class="btn btn-suave" @click="entrarDirecto('julio.garcia')">
          Sr. Julio César García (Regente)
        </button>
        <button type="button" class="btn btn-suave" @click="entrarDirecto('carmen.valdez')">
          Sra. Carmen Valdez (Secretaría)
        </button>
        <button type="button" class="btn btn-suave" @click="entrarDirecto('eduardo.salinas')">
          Lic. Eduardo Salinas (Director General)
        </button>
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
const recCodigoDemo = ref('');
const recNuevaPass = ref('');

function cambiarModo(nuevo) {
  modo.value = nuevo;
  errorMsg.value = '';
  infoMsg.value = '';
}

function extraerError(err) {
  return err?.response?.data?.error || 'No se pudo completar la operación. Verifica tu conexión.';
}

async function pedirCodigo() {
  enviando.value = true;
  errorMsg.value = '';
  try {
    const data = await auth.solicitarCodigoFamilia(identificadorFamilia.value, 'login');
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
  try {
    const data = await auth.solicitarCodigoFamilia(recIdentificador.value, 'recuperacion');
    pasoRec.value = 2;
    recCodigoDemo.value = data.codigoDemo || '';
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
  cambiarModo('familia');
  identificadorFamilia.value = celular;
  pasoFamilia.value = 1;
  pedirCodigo();
}

async function entrarDirecto(usuario) {
  cambiarModo('institucional');
  usuarioInst.value = usuario;
  passwordInst.value = 'Savio2026!';
  await ingresarInstitucional();
}
</script>
