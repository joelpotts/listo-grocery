<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';

import AppButton from '@/components/AppButton.vue';
import AppIcon from '@/components/AppIcon.vue';
import DragHandle from '@/components/DragHandle.vue';
import type { HandleBindings } from '@/components/dragTypes';
import RowMenu from '@/components/RowMenu.vue';
import { isListMenuAction, listMenuItems } from '@/components/lists/listMenu';
import type { ListMenuAction } from '@/components/lists/listMenu';
import { copy } from '@/domain/copy';
import type { ListSummary } from '@/domain/types';

interface Props {
  list: ListSummary;
  handle: HandleBindings;
  isFirst: boolean;
  isLast: boolean;
}

const { list, handle, isFirst, isLast } = defineProps<Props>();

const emit = defineEmits<{ action: [action: ListMenuAction] }>();

const items = computed(() => listMenuItems({ isFirst, isLast }));
const hasItems = computed(() => list.itemCount > 0);
const progressPercent = computed(() => (list.checkedCount / list.itemCount) * 100);

function handleSelect(id: string): void {
  if (isListMenuAction(id)) {
    emit('action', id);
  }
}
</script>

<template>
  <div class="list-card">
    <div class="list-card__top">
      <DragHandle v-bind="handle" />
      <RouterLink class="list-card__link" :to="'/lists/' + list.id">
        <span class="list-card__name">{{ list.name }}</span>
        <span class="list-card__meta">{{ copy.listMeta(list.itemCount, list.checkedCount) }}</span>
      </RouterLink>
      <RowMenu :label="copy.moreActionsFor(list.name)" :items="items" @select="handleSelect" />
    </div>
    <div v-if="hasItems" class="list-card__progress" aria-hidden="true">
      <div class="list-card__progress-fill" :style="{ width: `${progressPercent}%` }"></div>
    </div>
    <AppButton class="list-card__start" :to="'/lists/' + list.id + '/shop'" :disabled="!hasItems">
      <template #icon>
        <AppIcon name="start-shopping" :size="20" />
      </template>
      {{ copy.startShopping }}
    </AppButton>
  </div>
</template>

<style scoped>
.list-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-12);
  height: 100%;
  padding: var(--space-8) var(--space-12) var(--space-16) var(--space-4);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-card);
}

.list-card__top {
  display: flex;
  align-items: flex-start;
}

.list-card__link {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: center;
  gap: var(--space-4);
  min-width: 0;
  min-height: var(--tap-min);
  color: var(--color-text);
  text-decoration: none;
}

.list-card__name {
  overflow: hidden;
  font: var(--type-card-title);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.list-card__meta {
  font: var(--type-secondary);
  color: var(--color-text-muted);
}

.list-card__progress {
  height: var(--space-4);
  margin-left: var(--space-12);
  overflow: hidden;
  border-radius: var(--radius-full);
  background: var(--color-surface-2);
}

.list-card__progress-fill {
  height: 100%;
  border-radius: var(--radius-full);
  background: var(--color-accent);
}

.list-card__start {
  align-self: flex-start;
  margin-top: auto;
  margin-left: var(--space-12);
}
</style>
