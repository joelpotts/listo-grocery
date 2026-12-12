<script setup lang="ts">
import { computed } from 'vue';

import CollapsibleRow from '@/components/CollapsibleRow.vue';
import DragHandle from '@/components/DragHandle.vue';
import type { HandleBindings } from '@/components/dragTypes';
import RowMenu from '@/components/RowMenu.vue';
import ContainerItems from '@/components/library/ContainerItems.vue';
import { copy } from '@/domain/copy';
import type { LibraryItem, SubsectionNode } from '@/domain/types';

interface Props {
  subsection: SubsectionNode;
  /** From `DragList`'s `item` slot. */
  handle: HandleBindings;
  isFirst: boolean;
  isLast: boolean;
  tintedId?: string;
}

type MenuAction = 'edit' | 'share' | 'sort' | 'moveUp' | 'moveDown' | 'delete';

const { subsection, handle, isFirst, isLast, tintedId = undefined } = defineProps<Props>();

const expanded = defineModel<boolean>('expanded', { required: true });
const emit = defineEmits<{
  edit: [];
  share: [];
  sort: [];
  moveUp: [];
  moveDown: [];
  delete: [];
  editItem: [item: LibraryItem];
  added: [item: LibraryItem];
}>();

const menuItems = computed(() => [
  { id: 'edit', label: copy.edit, icon: 'edit' as const },
  { id: 'share', label: copy.menuShare, icon: 'share' as const },
  { id: 'sort', label: copy.sortAZ, icon: 'sort' as const },
  { id: 'moveUp', label: copy.moveUp, icon: 'move-up' as const, disabled: isFirst },
  { id: 'moveDown', label: copy.moveDown, icon: 'move-down' as const, disabled: isLast },
  { id: 'delete', label: copy.delete, icon: 'delete' as const, danger: true },
]);

const actions: Record<MenuAction, () => void> = {
  edit: () => emit('edit'),
  share: () => emit('share'),
  sort: () => emit('sort'),
  moveUp: () => emit('moveUp'),
  moveDown: () => emit('moveDown'),
  delete: () => emit('delete'),
};

function handleSelect(id: string): void {
  actions[id as MenuAction]();
}
</script>

<template>
  <CollapsibleRow v-model:expanded="expanded" class="subsection-row">
    <template #leading>
      <DragHandle v-bind="handle" />
    </template>
    <template #summary>
      <span class="subsection-row__summary">
        {{ copy.subsectionSummary(subsection.name, subsection.items.length) }}
      </span>
      <span v-if="subsection.note" class="subsection-row__note">{{ subsection.note }}</span>
    </template>
    <template #actions>
      <RowMenu
        :label="copy.moreActionsFor(subsection.name)"
        :items="menuItems"
        @select="handleSelect"
      />
    </template>
    <ContainerItems
      :container="{ sectionId: subsection.sectionId, subsectionId: subsection.id }"
      :container-name="subsection.name"
      :list-label="subsection.name"
      :items="subsection.items"
      :tinted-id="tintedId"
      @edit="emit('editItem', $event)"
      @added="emit('added', $event)"
    />
  </CollapsibleRow>
</template>

<style scoped>
.subsection-row__summary,
.subsection-row__note {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.subsection-row__summary {
  font: var(--type-body);
  font-weight: 600;
}

.subsection-row__note {
  color: var(--color-text-muted);
  font: var(--type-small);
}

.subsection-row :deep(.collapsible-row__content) {
  border-top: var(--border-width) solid var(--color-border);
}
</style>
