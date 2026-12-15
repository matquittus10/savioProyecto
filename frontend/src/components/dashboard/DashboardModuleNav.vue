<template>
  <nav class="dashboard-module-nav" :aria-label="label">
    <RouterLink
      v-for="(item, index) in items"
      :key="item.value"
      class="dashboard-module-link"
      :to="destino(item.value)"
      :aria-current="valorActivo === item.value ? 'page' : undefined"
      :aria-label="item.ariaLabel || item.label"
    >
      <span class="dashboard-module-index" aria-hidden="true">{{ String(index + 1).padStart(2, '0') }}</span>
      <span>{{ item.label }}</span>
    </RouterLink>
  </nav>
</template>

<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';

const props = defineProps({
  items: {
    type: Array,
    required: true,
    validator: (items) => items.length > 0 && items.every((item) => item.value && item.label)
  },
  label: { type: String, required: true },
  queryKey: { type: String, default: 'seccion' }
});

const route = useRoute();
const valorActivo = computed(() => {
  const valor = route.query[props.queryKey];
  return props.items.some((item) => item.value === valor) ? valor : props.items[0].value;
});

function destino(value) {
  return {
    path: route.path,
    query: { ...route.query, [props.queryKey]: value },
    hash: route.hash
  };
}
</script>

<style scoped>
.dashboard-module-nav {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 175px), 1fr));
  gap: 0.6rem;
  margin: 0 0 1.25rem;
}

.dashboard-module-link {
  min-height: 52px;
  padding: 0.65rem 0.8rem;
  display: flex;
  align-items: center;
  gap: 0.65rem;
  color: var(--ids-verde-oscuro);
  background: #fff;
  border: 1px solid var(--ids-borde);
  border-radius: 10px;
  font-size: 0.9375rem;
  font-weight: 700;
  line-height: 1.3;
  text-decoration: none;
  transition: background-color 160ms ease, border-color 160ms ease, color 160ms ease;
}

.dashboard-module-link:hover,
.dashboard-module-link[aria-current='page'] {
  color: #fff;
  background: var(--ids-verde-oscuro);
  border-color: var(--ids-verde-oscuro);
}

.dashboard-module-link:focus-visible {
  outline: 3px solid #216b4b;
  outline-offset: 3px;
}

.dashboard-module-index {
  color: var(--ids-verde);
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
  font-weight: 800;
}

.dashboard-module-link:hover .dashboard-module-index,
.dashboard-module-link[aria-current='page'] .dashboard-module-index {
  color: #c9e2d1;
}

@media (prefers-reduced-motion: reduce) {
  .dashboard-module-link {
    transition: none;
  }
}
</style>
