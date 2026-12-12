<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

import { useBreakpoints } from '@/composables/useBreakpoints';
import { copy } from '@/domain/copy';

interface Props {
  /** True once the library is known to have no sections. */
  isEmpty: boolean;
}

const { isEmpty } = defineProps<Props>();

defineSlots<{
  /** The sections screen. */
  master(): unknown;
  /** The section screen (LST-11): the child route. */
  default(): unknown;
}>();

const route = useRoute();
const { isWide } = useBreakpoints();

const hasSelection = computed(() => route.name === 'section');
// PLAN §7.2: with no sections, a wide page is only the empty state. A selected (missing) section
// still gets its detail column, so the section screen can say it no longer exists.
const isMasterOnly = computed(() => isWide.value && isEmpty && !hasSelection.value);
</script>

<template>
  <div v-if="!isWide" class="library-layout">
    <slot v-if="hasSelection" />
    <slot v-else name="master" />
  </div>
  <div
    v-else
    class="library-layout library-layout--wide"
    :class="{ 'library-layout--master-only': isMasterOnly }"
  >
    <div class="library-layout__master">
      <slot name="master" />
    </div>
    <div v-if="!isMasterOnly" class="library-layout__detail">
      <div v-if="hasSelection" class="library-layout__content">
        <slot />
      </div>
      <p v-else class="library-layout__hint">{{ copy.chooseSection }}</p>
    </div>
  </div>
</template>

<style scoped>
.library-layout {
  display: flex;
  flex: 1;
  flex-direction: column;
  width: 100%;
  max-width: var(--content-max);
  margin: 0 auto;
}

.library-layout--wide {
  flex-direction: row;
  gap: var(--space-24);
  max-width: none;
  margin: 0;
}

.library-layout__master {
  display: flex;
  flex: none;
  flex-direction: column;
  width: var(--master-width);
}

.library-layout--master-only .library-layout__master {
  flex: 1;
  width: auto;
}

.library-layout__detail {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.library-layout__content {
  display: flex;
  flex-direction: column;
  max-width: var(--content-max);
}

.library-layout__hint {
  align-self: center;
  margin: auto;
  color: var(--color-text-muted);
  font: var(--type-body);
  text-align: center;
}
</style>
