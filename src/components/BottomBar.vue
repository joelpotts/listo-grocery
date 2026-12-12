<script setup lang="ts">
import { useBreakpoints } from '@/composables/useBreakpoints';

const { isWide } = useBreakpoints();
</script>

<template>
  <!-- PLAN §7.1: below 1024 px the screen's primary action sits here; from 1024 px it lives in the PageHeader. -->
  <Teleport v-if="!isWide" to="#bottom-bar-slot" defer>
    <div class="bottom-bar">
      <div class="bottom-bar__content">
        <slot />
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.bottom-bar {
  padding: var(--space-12) max(var(--gutter), env(safe-area-inset-right))
    max(var(--space-12), env(safe-area-inset-bottom)) max(var(--gutter), env(safe-area-inset-left));
  background: var(--color-card);
  border-top: var(--border-width) solid var(--color-border);
}

/* PLAN §8.1, D16: the content lines up with the page column; the background spans the screen. */
.bottom-bar__content {
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
  width: 100%;
  max-width: var(--content-max);
  margin: 0 auto;
}
</style>
