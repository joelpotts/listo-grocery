<script setup lang="ts">
import AppButton from '@/components/AppButton.vue';
import { copy } from '@/domain/copy';

interface Props {
  /** Every item is ticked: the sentence shows and the button is primary. */
  isAllTicked: boolean;
}

defineProps<Props>();

const emit = defineEmits<{ finish: [] }>();
</script>

<template>
  <p v-if="isAllTicked" class="shop-finish__done">{{ copy.everythingInCart }}</p>
  <AppButton :variant="isAllTicked ? 'primary' : 'secondary'" size="lg" @click="emit('finish')">
    {{ copy.finishArchive }}
  </AppButton>
</template>

<style scoped>
.shop-finish__done {
  margin: 0;
  color: var(--color-text-muted);
  font: var(--type-secondary);
  text-align: center;
}
</style>
