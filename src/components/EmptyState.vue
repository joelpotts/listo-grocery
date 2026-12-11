<script setup lang="ts">
interface Props {
  message: string;
}

const { message } = defineProps<Props>();
</script>

<template>
  <div class="empty-state">
    <p class="empty-state__message">{{ message }}</p>
    <div v-if="$slots.action" class="empty-state__action">
      <slot name="action" />
    </div>
  </div>
</template>

<style scoped>
.empty-state {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-16);
  padding: var(--space-32) var(--space-16);
  text-align: center;
}

.empty-state__message {
  max-width: var(--confirm-width);
  margin: 0;
  font: var(--type-body);
  color: var(--color-text-muted);
}
</style>
