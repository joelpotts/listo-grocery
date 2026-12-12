<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';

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

function handleSelect(id: string): void {
  if (isListMenuAction(id)) {
    emit('action', id);
  }
}
</script>

<template>
  <div class="list-row">
    <DragHandle v-bind="handle" />
    <RouterLink class="list-row__link" :to="'/lists/' + list.id">
      <span class="list-row__name">{{ list.name }}</span>
      <span class="list-row__meta">{{ copy.listMeta(list.itemCount, list.checkedCount) }}</span>
    </RouterLink>
    <RowMenu :label="copy.moreActionsFor(list.name)" :items="items" @select="handleSelect" />
  </div>
</template>

<style scoped>
.list-row {
  display: flex;
  align-items: center;
  min-height: var(--row-min);
  padding: 0 var(--space-4);
}

.list-row__link {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  min-height: var(--row-min);
  color: var(--color-text);
  text-decoration: none;
}

.list-row__name {
  overflow: hidden;
  font: var(--type-body);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.list-row__meta {
  font: var(--type-secondary);
  color: var(--color-text-muted);
}
</style>
