<template>
  <p
    class="dashboard-save-state"
    :class="`dashboard-save-${status}`"
    :role="status === 'error' ? 'alert' : 'status'"
    aria-live="polite"
  >
    <span class="dashboard-save-indicator" aria-hidden="true"></span>
    <span>{{ mensajes[status] }}</span>
  </p>
</template>

<script setup>
defineProps({
  status: {
    type: String,
    required: true,
    validator: (value) => ['local', 'sending', 'sent', 'error'].includes(value)
  }
});

const mensajes = {
  local: 'Borrador guardado en este dispositivo; pendiente de enviar.',
  sending: 'Enviando cambios a la plataforma…',
  sent: 'Cambios enviados a la plataforma.',
  error: 'No se pudo confirmar el envío de los cambios.'
};
</script>

<style scoped>
.dashboard-save-state {
  margin: 0;
  padding: 0.7rem 0.85rem;
  display: flex;
  align-items: center;
  gap: 0.55rem;
  border: 1px solid transparent;
  border-radius: 9px;
  font-size: 0.9375rem;
  font-weight: 650;
}

.dashboard-save-indicator {
  width: 0.6rem;
  height: 0.6rem;
  flex: none;
  background: currentColor;
  border-radius: 50%;
}

.dashboard-save-local {
  color: #78350f;
  background: #fef3c7;
  border-color: #d6b453;
}

.dashboard-save-sending {
  color: #34483c;
  background: #f1f6f2;
  border-color: #9eb0a3;
}

.dashboard-save-sent {
  color: #14532d;
  background: #dcfce7;
  border-color: #86c99c;
}

.dashboard-save-error {
  color: #7f1d1d;
  background: #fee2e2;
  border-color: #e6a0a0;
}
</style>
