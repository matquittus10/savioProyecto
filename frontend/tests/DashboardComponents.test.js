import { describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter, RouterView } from 'vue-router';
import DashboardAsyncState from '../src/components/dashboard/DashboardAsyncState.vue';
import DashboardMetric from '../src/components/dashboard/DashboardMetric.vue';
import DashboardModuleNav from '../src/components/dashboard/DashboardModuleNav.vue';
import DashboardPageHeader from '../src/components/dashboard/DashboardPageHeader.vue';
import DashboardSaveState from '../src/components/dashboard/DashboardSaveState.vue';

describe('componentes compartidos de dashboard', () => {
  it('muestra identidad, bienvenida, contexto y fecha en el encabezado', () => {
    const wrapper = mount(DashboardPageHeader, {
      props: {
        eyebrow: 'Instituto Domingo Savio',
        title: 'Seguimiento del día',
        description: 'Gestiona la jornada escolar.',
        userName: 'Usuario de prueba',
        dateLabel: 'martes, 15 de diciembre de 2026'
      }
    });

    expect(wrapper.get('h1').text()).toBe('Seguimiento del día');
    expect(wrapper.text()).toContain('Te damos la bienvenida, Usuario de prueba.');
    expect(wrapper.text()).toContain('Gestiona la jornada escolar.');
    expect(wrapper.get('time').text()).toContain('15 de diciembre de 2026');
  });

  it('presenta indicadores con una etiqueta accesible', () => {
    const wrapper = mount(DashboardMetric, {
      props: { label: 'Licencias de hoy', value: 3 }
    });

    expect(wrapper.attributes('aria-label')).toBe('Licencias de hoy: 3');
    expect(wrapper.text()).toContain('Licencias de hoy');
    expect(wrapper.text()).toContain('3');
  });

  it('distingue el estado local, el envío, la confirmación API y un fallo sin prometer sincronización', () => {
    const estados = [
      ['local', 'Borrador guardado en este dispositivo; pendiente de enviar.', 'status'],
      ['sending', 'Enviando cambios a la plataforma…', 'status'],
      ['sent', 'Cambios enviados a la plataforma.', 'status'],
      ['error', 'No se pudo confirmar el envío de los cambios.', 'alert']
    ];

    for (const [status, mensaje, role] of estados) {
      const wrapper = mount(DashboardSaveState, { props: { status } });
      expect(wrapper.text()).toBe(mensaje);
      expect(wrapper.attributes('role')).toBe(role);
      expect(wrapper.text().toLowerCase()).not.toContain('automática');
      wrapper.unmount();
    }
  });

  it('expone carga, vacío y error recuperable con anuncio semántico', async () => {
    const cargando = mount(DashboardAsyncState, {
      props: { state: 'loading', loadingMessage: 'Cargando resumen…' }
    });
    expect(cargando.get('[role="status"]').text()).toContain('Cargando resumen…');

    const vacio = mount(DashboardAsyncState, {
      props: { state: 'empty', emptyTitle: 'Sin resultados', emptyMessage: 'Prueba otra búsqueda.' }
    });
    expect(vacio.get('[role="status"]').text()).toContain('Sin resultados');
    expect(vacio.text()).toContain('Prueba otra búsqueda.');

    const error = mount(DashboardAsyncState, { props: { state: 'error' } });
    expect(error.get('[role="alert"]').text()).toContain('No pudimos cargar esta información');
    await error.get('button').trigger('click');
    expect(error.emitted('retry')).toHaveLength(1);
  });

  it('persiste la sección activa en la URL y deja volver a ella al recargar', async () => {
    const opciones = [
      { value: 'porteria', label: 'Portería' },
      { value: 'directorio', label: 'Directorio y retiros' },
      { value: 'licencias', label: 'Licencias médicas' }
    ];
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{
        path: '/regente',
        component: DashboardModuleNav,
        props: { label: 'Módulos de Regencia', items: opciones }
      }]
    });
    await router.push('/regente?seccion=directorio');

    const wrapper = mount(RouterView, { global: { plugins: [router] } });
    await flushPromises();

    expect(wrapper.get('[aria-current="page"]').text()).toContain('Directorio y retiros');
    await wrapper.get('a[href*="seccion=licencias"]').trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.query.seccion).toBe('licencias');
    expect(wrapper.get('[aria-current="page"]').text()).toContain('Licencias médicas');

    await router.push('/regente?seccion=licencias');
    await flushPromises();
    expect(wrapper.get('[aria-current="page"]').text()).toContain('Licencias médicas');
    expect(wrapper.get('nav').attributes('aria-label')).toBe('Módulos de Regencia');

    await router.push('/regente');
    await flushPromises();
    expect(wrapper.get('[aria-current="page"]').text()).toContain('Portería');
    wrapper.unmount();
  });
});
