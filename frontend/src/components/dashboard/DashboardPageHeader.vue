<template>
  <header class="dashboard-page-header">
    <p class="dashboard-page-eyebrow">{{ eyebrow }}</p>
    <div class="dashboard-page-heading">
      <div>
        <h1>{{ title }}</h1>
        <p v-if="userName" class="dashboard-page-welcome">Te damos la bienvenida, {{ userName }}.</p>
        <p class="dashboard-page-description">{{ description }}</p>
      </div>
      <time v-if="dateLabel" class="dashboard-page-date">{{ dateLabel }}</time>
    </div>
  </header>
</template>

<script setup>
defineProps({
  eyebrow: { type: String, required: true },
  title: { type: String, required: true },
  description: { type: String, required: true },
  userName: { type: String, default: '' },
  dateLabel: { type: String, default: '' }
});
</script>

<style scoped>
.dashboard-page-header {
  margin-bottom: 1.25rem;
  padding: clamp(1.25rem, 3vw, 2rem);
  background: linear-gradient(115deg, #fff 0%, #f1f6f2 100%);
  border: 1px solid var(--ids-borde);
  border-radius: 18px;
}

.dashboard-page-eyebrow {
  margin: 0 0 0.4rem;
  color: var(--ids-verde);
  font-size: 0.875rem;
  font-weight: 750;
  letter-spacing: 0.055em;
  text-transform: uppercase;
}

.dashboard-page-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1.5rem;
}

.dashboard-page-heading h1 {
  margin: 0;
  color: var(--ids-verde-oscuro);
  font-size: clamp(1.75rem, 3.5vw, 2.45rem);
  line-height: 1.15;
  letter-spacing: -0.035em;
}

.dashboard-page-welcome {
  margin: 0.55rem 0 0;
  color: var(--ids-texto);
  font-size: 1.05rem;
  font-weight: 650;
}

.dashboard-page-description {
  max-width: 680px;
  margin: 0.4rem 0 0;
  color: var(--ids-texto-sec);
  line-height: 1.6;
}

.dashboard-page-date {
  flex: none;
  padding: 0.55rem 0.8rem;
  color: var(--ids-verde-oscuro);
  background: #fff;
  border: 1px solid var(--ids-borde);
  border-radius: 999px;
  font-size: 0.9rem;
  font-weight: 650;
  text-transform: capitalize;
}

@media (max-width: 560px) {
  .dashboard-page-heading {
    flex-direction: column;
    gap: 0.75rem;
  }
}
</style>
