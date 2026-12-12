<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue';
import { useRoute } from 'vue-router';

import AppBar from '@/components/AppBar.vue';
import NavBar from '@/components/NavBar.vue';
import { useBreakpoints } from '@/composables/useBreakpoints';

const BOTTOM_BAR_HEIGHT_PROPERTY = '--bottom-bar-height';

const route = useRoute();
const { isNavbar } = useBreakpoints();
const bottomBarSlot = useTemplateRef<HTMLElement>('bottomBarSlot');

const hasNavigation = computed(() => route.meta.hideNav !== true);

function setBottomBarHeight(heightPx: number): void {
  document.documentElement.style.setProperty(BOTTOM_BAR_HEIGHT_PROPERTY, `${heightPx}px`);
}

function readHeightPx(entry: ResizeObserverEntry): number {
  const borderBox = entry.borderBoxSize[0];
  return borderBox?.blockSize ?? entry.target.getBoundingClientRect().height;
}

let observer: ResizeObserver | undefined;

// `main` pads itself by this property so content scrolls clear of the bottom bar (and toasts sit above it).
onMounted(() => {
  const slot = bottomBarSlot.value;
  if (slot === null || typeof ResizeObserver === 'undefined') {
    return;
  }
  setBottomBarHeight(slot.getBoundingClientRect().height);
  observer = new ResizeObserver((entries) => {
    const entry = entries[entries.length - 1];
    if (entry !== undefined) {
      setBottomBarHeight(readHeightPx(entry));
    }
  });
  observer.observe(slot);
});

onBeforeUnmount(() => {
  observer?.disconnect();
  document.documentElement.style.removeProperty(BOTTOM_BAR_HEIGHT_PROPERTY);
});
</script>

<template>
  <div class="app-shell">
    <template v-if="hasNavigation">
      <NavBar v-if="isNavbar" />
      <AppBar v-else />
    </template>
    <main id="main" class="app-shell__main">
      <div class="app-shell__page" data-toast-anchor>
        <RouterView />
      </div>
    </main>
    <div id="bottom-bar-slot" ref="bottomBarSlot" class="app-shell__bottom-bar"></div>
  </div>
</template>

<style scoped>
.app-shell {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  min-height: 100dvh;
  background: var(--color-page);
}

.app-shell__main {
  flex: 1;
  padding-bottom: var(--bottom-bar-height, 0px);
}

.app-shell__page {
  display: flex;
  flex-direction: column;
  width: 100%;
  min-height: 100%;
  /* PLAN §8.1, D16: below 1024 px one column, content at most --content-max (border-box adds the padding). */
  max-width: calc(var(--content-max) + 2 * var(--gutter));
  margin: 0 auto;
  padding: var(--space-16) max(var(--gutter), env(safe-area-inset-right)) var(--space-24)
    max(var(--gutter), env(safe-area-inset-left));
}

.app-shell__bottom-bar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: var(--z-bar);
}

/* From 1024 px the primary action lives in the PageHeader (PLAN §7.1). */
@media (min-width: 1024px) {
  .app-shell__page {
    max-width: var(--page-max);
  }

  .app-shell__bottom-bar {
    display: none;
  }
}
</style>
