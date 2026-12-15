<template>
  <article class="dashboard-metric" :aria-label="`${label}: ${value}`">
    <span class="dashboard-metric-label">{{ label }}</span>
    <strong class="dashboard-metric-value">{{ value }}</strong>
    <span v-if="context" class="dashboard-metric-context">{{ context }}</span>
  </article>
</template>

<script setup>
defineProps({
  label: { type: String, required: true },
  value: { type: [String, Number], required: true },
  context: { type: String, default: '' }
});
</script>

<style scoped>
.dashboard-metric {
  min-width: 0;
  min-height: 112px;
  padding: 1rem 1.1rem;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background: #fff;
  border: 1px solid var(--ids-borde);
  border-top: 3px solid var(--ids-verde);
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(23, 49, 35, 0.045);
}

.dashboard-metric-label {
  color: var(--ids-texto-sec);
  font-size: 0.9rem;
  font-weight: 650;
}

.dashboard-metric-value {
  color: var(--ids-verde-oscuro);
  font-size: clamp(1.8rem, 3vw, 2.25rem);
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}

.dashboard-metric-context {
  color: var(--ids-texto-sec);
  font-size: 0.8125rem;
}
</style>
