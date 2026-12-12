<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

import DragHandle from '@/components/DragHandle.vue';
import type { HandleBindings } from '@/components/dragTypes';
import RowMenu from '@/components/RowMenu.vue';
import { copy } from '@/domain/copy';
import { formatItemCount } from '@/domain/format';
import type { SectionSummary } from '@/domain/types';

interface Props {
  section: SectionSummary;
  /** From `DragList`'s `item` slot. */
  handle: HandleBindings;
  isFirst: boolean;
  isLast: boolean;
}

type MenuAction = 'edit' | 'share' | 'sort' | 'moveUp' | 'moveDown' | 'delete';

const { section, handle, isFirst, isLast } = defineProps<Props>();

const emit = defineEmits<{
  edit: [];
  share: [];
  sortItems: [];
  moveUp: [];
  moveDown: [];
  delete: [];
}>();

const route = useRoute();

const isCurrent = computed(() => route.params.sectionId === section.id);
const menuItems = computed(() => [
  { id: 'edit', label: copy.edit, icon: 'edit' as const },
  { id: 'share', label: copy.menuShare, icon: 'share' as const },
  { id: 'sort', label: copy.sortItemsAZ, icon: 'sort' as const },
  { id: 'moveUp', label: copy.moveUp, icon: 'move-up' as const, disabled: isFirst },
  { id: 'moveDown', label: copy.moveDown, icon: 'move-down' as const, disabled: isLast },
  { id: 'delete', label: copy.delete, icon: 'delete' as const, danger: true },
]);

const actions: Record<MenuAction, () => void> = {
  edit: () => emit('edit'),
  share: () => emit('share'),
  sort: () => emit('sortItems'),
  moveUp: () => emit('moveUp'),
  moveDown: () => emit('moveDown'),
  delete: () => emit('delete'),
};

function handleSelect(id: string): void {
  actions[id as MenuAction]();
}
</script>

<template>
  <div class="section-row" :class="{ 'section-row--current': isCurrent }">
    <DragHandle v-bind="handle" />
    <RouterLink
      class="section-row__link"
      :to="{ name: 'section', params: { sectionId: section.id } }"
    >
      <span class="section-row__name">{{ section.name }}</span>
      <span v-if="section.note" class="section-row__note">{{ section.note }}</span>
      <span class="section-row__count">{{ formatItemCount(section.itemCount) }}</span>
    </RouterLink>
    <RowMenu :label="copy.moreActionsFor(section.name)" :items="menuItems" @select="handleSelect" />
  </div>
</template>

<style scoped>
.section-row {
  display: flex;
  align-items: center;
  min-height: var(--row-min);
  padding-right: var(--space-4);
}

.section-row--current {
  background: var(--color-accent-subtle);
}

.section-row__link {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  padding: var(--space-8) var(--space-4);
  color: var(--color-text);
  text-decoration: none;
}

.section-row__name {
  overflow: hidden;
  font: var(--type-body);
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.section-row__note,
.section-row__count {
  overflow: hidden;
  color: var(--color-text-muted);
  font: var(--type-small);
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
