<script setup lang="ts">
import { RouterLink } from 'vue-router';

import RowMenu from '@/components/RowMenu.vue';
import { ARCHIVE_MENU_ITEMS, isArchiveMenuAction } from '@/components/lists/archiveMenu';
import type { ArchiveMenuAction } from '@/components/lists/archiveMenu';
import { copy } from '@/domain/copy';
import { formatDate } from '@/domain/format';
import type { ListSummary } from '@/domain/types';

interface Props {
  list: ListSummary;
}

const { list } = defineProps<Props>();

const emit = defineEmits<{ action: [action: ArchiveMenuAction] }>();

function handleSelect(id: string): void {
  if (isArchiveMenuAction(id)) {
    emit('action', id);
  }
}
</script>

<template>
  <div class="archive-row">
    <RouterLink class="archive-row__link" :to="'/lists/' + list.id">
      <span class="archive-row__name">{{ list.name }}</span>
      <span class="archive-row__meta">
        {{ copy.archivedMeta(formatDate(list.archivedAt ?? list.updatedAt), list.itemCount) }}
      </span>
    </RouterLink>
    <RowMenu
      :label="copy.moreActionsFor(list.name)"
      :items="[...ARCHIVE_MENU_ITEMS]"
      @select="handleSelect"
    />
  </div>
</template>

<style scoped>
.archive-row {
  display: flex;
  align-items: center;
  min-height: var(--row-min);
  padding: 0 var(--space-4) 0 var(--space-16);
}

.archive-row__link {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  min-height: var(--row-min);
  color: var(--color-text);
  text-decoration: none;
}

.archive-row__link:focus-visible {
  border-radius: var(--radius-control);
  outline: 2px solid var(--color-focus);
  outline-offset: 2px;
}

.archive-row__name {
  overflow: hidden;
  font: var(--type-body);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.archive-row__meta {
  font: var(--type-secondary);
  color: var(--color-text-muted);
}
</style>
