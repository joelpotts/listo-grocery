<script setup lang="ts">
import { useRoute } from 'vue-router';

import AppIcon from '@/components/AppIcon.vue';
import AppLogo from '@/components/AppLogo.vue';
import { NAV_ITEMS } from '@/components/navItems';
import { nameOfApp } from '@/appInfo';

const route = useRoute();
</script>

<template>
  <header class="navbar">
    <nav class="navbar__row">
      <RouterLink to="/" class="navbar__brand" :aria-label="nameOfApp">
        <AppLogo />
        <span class="navbar__brand-name" aria-hidden="true">{{ nameOfApp }}</span>
      </RouterLink>
      <ul class="navbar__list">
        <li v-for="item in NAV_ITEMS" :key="item.area">
          <RouterLink
            :to="item.to"
            class="navbar__item"
            :class="{ 'navbar__item--current': route.meta.area === item.area }"
            :aria-current="route.meta.area === item.area ? 'page' : undefined"
          >
            <AppIcon :name="item.icon" :size="20" />
            {{ item.label }}
          </RouterLink>
        </li>
      </ul>
    </nav>
  </header>
</template>

<style scoped>
.navbar {
  position: sticky;
  top: 0;
  z-index: var(--z-bar);
  padding: env(safe-area-inset-top) env(safe-area-inset-right) 0 env(safe-area-inset-left);
  background: var(--color-card);
  border-bottom: var(--border-width) solid var(--color-border);
}

.navbar__row {
  display: flex;
  align-items: center;
  gap: var(--space-24);
  max-width: var(--page-max);
  height: var(--navbar-height);
  margin: 0 auto;
  padding: 0 var(--gutter);
}

.navbar__brand {
  display: inline-flex;
  align-items: center;
  gap: var(--space-8);
  min-height: var(--tap-min);
  color: var(--color-text);
  font: var(--type-app-bar);
  text-decoration: none;
}

.navbar__list {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  margin: 0;
  padding: 0;
  list-style: none;
}

.navbar__item {
  display: inline-flex;
  align-items: center;
  gap: var(--space-8);
  min-height: var(--tap-min);
  padding: 0 var(--space-12);
  border-radius: var(--radius-control);
  color: var(--color-text);
  font: var(--type-button);
  text-decoration: none;
}

.navbar__item--current {
  background: var(--color-accent-subtle);
  color: var(--color-accent-text);
}

@media (hover: hover) {
  .navbar__item:hover:not(.navbar__item--current) {
    background: var(--color-surface-2);
  }
}
</style>
