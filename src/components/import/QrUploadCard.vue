<script setup lang="ts">
import { useTemplateRef } from 'vue';

import AppButton from '@/components/AppButton.vue';
import AppIcon from '@/components/AppIcon.vue';
import { copy } from '@/domain/copy';

const emit = defineEmits<{ choose: []; pick: [file: File] }>();

const input = useTemplateRef<HTMLInputElement>('input');

function handleClick(): void {
  emit('choose');
  input.value?.click();
}

function handleChange(): void {
  const element = input.value;
  const file = element?.files?.[0];
  if (element === null || file === undefined) {
    return;
  }
  // Reset first, so choosing the same picture again fires `change`.
  element.value = '';
  emit('pick', file);
}
</script>

<template>
  <section class="qr-card">
    <AppButton size="lg" @click="handleClick">
      <template #icon><AppIcon name="image" :size="20" /></template>
      {{ copy.importUploadImage }}
    </AppButton>
    <input
      ref="input"
      class="visually-hidden"
      type="file"
      accept="image/*"
      tabindex="-1"
      aria-hidden="true"
      @change="handleChange"
    />
  </section>
</template>

<style scoped>
@media (min-width: 64rem) {
  .qr-card {
    padding: var(--space-16);
    border: var(--border-width) solid var(--color-border);
    border-radius: var(--radius-card);
    background: var(--color-card);
  }
}
</style>
