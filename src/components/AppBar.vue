<script setup lang="ts">
import { computed, nextTick, ref, useId, useTemplateRef } from 'vue';
import { useRouter } from 'vue-router';

import AppLogo from '@/components/AppLogo.vue';
import IconButton from '@/components/IconButton.vue';
import NavMenu from '@/components/NavMenu.vue';
import { nameOfApp } from '@/appInfo';
import { copy } from '@/domain/copy';
import { usePageHeaderStore } from '@/stores/pageHeader';

const router = useRouter();
const pageHeader = usePageHeaderStore();
const isMenuOpen = ref(false);
const menuId = useId();
const menuButton = useTemplateRef<InstanceType<typeof IconButton>>('menuButton');

const back = computed(() => pageHeader.activeBack);

function handleBack(): void {
  const { to, onBack } = back.value ?? {};
  if (to !== undefined) {
    void router.push(to);
  } else {
    onBack?.();
  }
}

function focusMenuButton(): void {
  const element: unknown = menuButton.value?.$el;
  if (element instanceof HTMLElement) {
    element.focus();
  }
}

function handleMenuEscape(): void {
  void nextTick(focusMenuButton);
}

function toggleMenu(): void {
  isMenuOpen.value = !isMenuOpen.value;
}
</script>

<template>
  <header class="app-bar">
    <div class="app-bar__row">
      <IconButton v-if="back" icon="back" :label="copy.back" @click="handleBack" />
      <RouterLink v-else to="/" class="app-bar__logo" :aria-label="nameOfApp">
        <AppLogo />
      </RouterLink>
      <div id="app-bar-title" class="app-bar__title"></div>
      <div id="app-bar-actions" class="app-bar__actions"></div>
      <IconButton
        ref="menuButton"
        :icon="isMenuOpen ? 'close' : 'menu'"
        :label="isMenuOpen ? copy.closeMenu : copy.menu"
        :expanded="isMenuOpen"
        :aria-controls="menuId"
        @click="toggleMenu"
      />
    </div>
    <NavMenu :id="menuId" v-model:open="isMenuOpen" @escape="handleMenuEscape" />
  </header>
</template>

<style scoped>
.app-bar {
  position: sticky;
  top: 0;
  z-index: var(--z-bar);
  padding: env(safe-area-inset-top) max(var(--space-8), env(safe-area-inset-right)) 0
    max(var(--space-8), env(safe-area-inset-left));
  background: var(--color-card);
  border-bottom: var(--border-width) solid var(--color-border);
}

.app-bar__row {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  height: var(--app-bar-height);
}

.app-bar__logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: var(--tap-min);
  height: var(--tap-min);
  border-radius: var(--radius-control);
}

/* PageHeader teleports the page title here (it styles the heading itself). */
.app-bar__title {
  flex: 1;
  min-width: 0;
}

.app-bar__actions {
  display: flex;
  align-items: center;
  flex: none;
}
</style>
