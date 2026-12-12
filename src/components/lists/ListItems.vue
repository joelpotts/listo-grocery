<script setup lang="ts">
import { useId } from 'vue';

import DragList from '@/components/DragList.vue';
import ListItemRow from '@/components/lists/ListItemRow.vue';
import { copy } from '@/domain/copy';
import type { ItemGroup } from '@/domain/grouping';
import type { ListItem, ListView } from '@/domain/types';

interface Props {
  view: ListView;
  /** Items by `order`: shown as one card in Flat view. */
  items: readonly ListItem[];
  /** `groupListItems` result: one card per group in Grouped view. */
  groups: readonly ItemGroup[];
  /** Archived list: rows are plain text and Flat view has no drag handles (PLAN §7.8). */
  readonly?: boolean;
}

defineProps<Props>();

const emit = defineEmits<{
  edit: [item: ListItem];
  changeQuantity: [item: ListItem, delta: 1 | -1];
  reorder: [orderedIds: string[]];
}>();

const idPrefix = useId();
</script>

<template>
  <div v-if="view === 'grouped'" class="list-items">
    <section v-for="(group, index) in groups" :key="group.key" class="list-items__group">
      <h2 :id="`${idPrefix}-${index}`" class="list-items__heading">{{ group.title }}</h2>
      <ul class="list-items__card" :aria-labelledby="`${idPrefix}-${index}`">
        <li v-for="item in group.items" :key="item.id" class="list-items__item">
          <ListItemRow
            :item="item"
            :readonly="readonly"
            @edit="emit('edit', item)"
            @change-quantity="emit('changeQuantity', item, $event)"
          />
        </li>
      </ul>
    </section>
  </div>
  <ul v-else-if="readonly" class="list-items__card">
    <li v-for="item in items" :key="item.id" class="list-items__item">
      <ListItemRow :item="item" readonly />
    </li>
  </ul>
  <div v-else class="list-items list-items__card">
    <DragList
      :items="items"
      :label="copy.reorderItemsLabel"
      :item-name="(item: ListItem) => item.name"
      @reorder="emit('reorder', $event)"
    >
      <template #item="{ item, handle }">
        <ListItemRow
          :item="item"
          :handle="handle"
          @edit="emit('edit', item)"
          @change-quantity="emit('changeQuantity', item, $event)"
        />
      </template>
    </DragList>
  </div>
</template>

<style scoped>
.list-items {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
}

.list-items__group {
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
}

.list-items__heading {
  margin: 0;
  padding: 0 var(--space-4);
  color: var(--color-text-muted);
  font: var(--type-group-heading);
}

.list-items__card {
  margin: 0;
  padding: 0;
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-card);
  list-style: none;
}

.list-items__item + .list-items__item,
.list-items :deep(.drag-list__item + .drag-list__item) {
  border-top: var(--border-width) solid var(--color-border);
}
</style>
