<template>
  <section v-if="state === 'loading'" class="dashboard-async-state" role="status" aria-live="polite">
    <span class="dashboard-state-mark" aria-hidden="true"></span>
    <p>{{ loadingMessage }}</p>
  </section>

  <section v-else-if="state === 'error'" class="dashboard-async-state dashboard-async-error" role="alert">
    <div>
      <h3>{{ errorTitle }}</h3>
      <p>{{ errorMessage }}</p>
    </div>
    <button type="button" class="dashboard-retry" @click="$emit('retry')">{{ retryLabel }}</button>
  </section>

  <section v-else-if="state === 'empty'" class="dashboard-async-state" role="status">
    <h3>{{ emptyTitle }}</h3>
    <p>{{ emptyMessage }}</p>
  </section>

  <slot v-else />
</template>

<script setup>
defineProps({
  state: { type: String, required: true, validator: (value) => ['loading', 'error', 'empty', 'ready'].includes(value) },
  loadingMessage: { type: String, default: 'Cargando información…' },
  errorTitle: { type: String, default: 'No pudimos cargar esta información' },
  errorMessage: { type: String, default: 'Revisa tu conexión e inténtalo nuevamente.' },
  emptyTitle: { type: String, default: 'No hay información para mostrar' },
  emptyMessage: { type: String, default: 'Cuando haya información disponible, aparecerá aquí.' },
  retryLabel: { type: String, default: 'Reintentar' }
});

defineEmits(['retry']);
</script>

<style scoped>
.dashboard-async-state {
  min-height: 84px;
  padding: 1rem 1.1rem;
  display: flex;
  align-items: center;
  gap: 0.8rem;
  color: var(--ids-texto);
  background: #fff;
  border: 1px solid var(--ids-borde);
  border-radius: 12px;
}

.dashboard-async-state p,
.dashboard-async-state h3 {
  margin: 0;
}

.dashboard-async-state h3 {
  color: var(--ids-verde-oscuro);
  font-size: 1rem;
}

.dashboard-async-state p {
  margin-top: 0.25rem;
  color: var(--ids-texto-sec);
}

.dashboard-state-mark {
  width: 1.1rem;
  height: 1.1rem;
  flex: none;
  border: 2px solid var(--ids-borde);
  border-top-color: var(--ids-verde);
  border-radius: 50%;
  animation: dashboard-giro 800ms linear infinite;
}

.dashboard-async-error {
  justify-content: space-between;
  gap: 1rem;
  background: #fff9f7;
  border-color: #e6b5aa;
}

.dashboard-retry {
  min-height: 48px;
  flex: none;
  padding: 0.6rem 0.9rem;
  color: #fff;
  background: var(--ids-verde-oscuro);
  border: 1px solid var(--ids-verde-oscuro);
  border-radius: 8px;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.dashboard-retry:focus-visible {
  outline: 3px solid #216b4b;
  outline-offset: 3px;
}

@keyframes dashboard-giro {
  to { transform: rotate(360deg); }
}

@media (max-width: 480px) {
  .dashboard-async-error {
    align-items: stretch;
    flex-direction: column;
  }
}

@media (prefers-reduced-motion: reduce) {
  .dashboard-state-mark {
    animation: none;
  }
}
</style>
