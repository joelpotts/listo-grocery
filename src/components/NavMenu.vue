<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import AppIcon from '@/components/AppIcon.vue';
import { NAV_ITEMS } from '@/components/navItems';
import { useLayer } from '@/composables/useLayer';

interface Props {
  /** Id of the panel, so the Menu button can point `aria-controls` at it. */
  id: string;
}

const { id } = defineProps<Props>();
const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ escape: [] }>();

const route = useRoute();
const panel = ref<HTMLElement | null>(null);

function close(): void {
  open.value = false;
}

function handleEscape(): void {
  close();
  emit('escape');
}

// PLAN §7.1: a layer in the shared stack (Escape for the top layer, shared scroll lock), no focus trap.
// The parent returns focus to the Menu button on Escape: Safari doesn't focus a button on click.
useLayer({
  open,
  panel,
  onEscape: handleEscape,
  trapFocus: false,
  lockScroll: true,
  restoreFocus: false,
});

function focusFirstItem(): void {
  panel.value?.querySelector<HTMLElement>('a')?.focus();
}

watch(open, (isOpen) => {
  if (isOpen) {
    void nextTick(focusFirstItem);
  }
});

watch(() => route.fullPath, close);
</script>

<template>
  <Transition name="nav-menu">
    <div v-if="open" class="nav-menu">
      <div class="nav-menu__scrim" aria-hidden="true" @click="close"></div>
      <nav :id="id" ref="panel" class="nav-menu__panel">
        <ul class="nav-menu__list">
          <li v-for="item in NAV_ITEMS" :key="item.area">
            <RouterLink
              :to="item.to"
              class="nav-menu__item"
              :class="{ 'nav-menu__item--current': route.meta.area === item.area }"
              :aria-current="route.meta.area === item.area ? 'page' : undefined"
            >
              <AppIcon :name="item.icon" />
              {{ item.label }}
            </RouterLink>
          </li>
        </ul>
      </nav>
    </div>
  </Transition>
</template>

<style scoped>
.nav-menu {
  position: fixed;
  inset: 0;
  z-index: var(--z-menu-panel);
}

/* The scrim starts below the app bar, so the bar and its Menu button stay visible. */
.nav-menu__scrim {
  position: absolute;
  inset: calc(var(--app-bar-height) + env(safe-area-inset-top)) 0 0;
  background: var(--color-scrim);
}

.nav-menu__panel {
  position: absolute;
  top: calc(var(--app-bar-height) + env(safe-area-inset-top));
  left: 0;
  right: 0;
  padding: var(--space-8) max(var(--space-8), env(safe-area-inset-right)) var(--space-12)
    max(var(--space-8), env(safe-area-inset-left));
  background: var(--color-card);
  border: var(--border-raised);
  box-shadow: var(--shadow-raised);
}

.nav-menu__list {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  margin: 0;
  padding: 0;
  list-style: none;
}

.nav-menu__item {
  display: flex;
  align-items: center;
  gap: var(--space-12);
  min-height: var(--tap-min);
  padding: 0 var(--space-12);
  border-radius: var(--radius-control);
  color: var(--color-text);
  font: var(--type-body);
  font-weight: 600;
  text-decoration: none;
}

.nav-menu__item--current {
  background: var(--color-accent-subtle);
  color: var(--color-accent-text);
}

@media (hover: hover) {
  .nav-menu__item:hover:not(.nav-menu__item--current) {
    background: var(--color-surface-2);
  }
}

.nav-menu-enter-active,
.nav-menu-leave-active {
  transition: opacity var(--duration);
}

.nav-menu-enter-active .nav-menu__panel,
.nav-menu-leave-active .nav-menu__panel {
  transition: transform var(--duration);
}

.nav-menu-enter-from,
.nav-menu-leave-to {
  opacity: 0;
}

.nav-menu-enter-from .nav-menu__panel,
.nav-menu-leave-to .nav-menu__panel {
  transform: translateY(-8px);
}
</style>
