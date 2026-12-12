<script setup lang="ts">
import { computed, useTemplateRef } from 'vue';

import AppButton from '@/components/AppButton.vue';
import EmptyState from '@/components/EmptyState.vue';
import IconButton from '@/components/IconButton.vue';
import CollapsibleRow from '@/components/CollapsibleRow.vue';
import PickerItemRow from '@/components/lists/PickerItemRow.vue';
import TextField from '@/components/TextField.vue';
import { copy } from '@/domain/copy';
import { formatItemCount, sourcePath } from '@/domain/format';
import { nameKey, searchKey } from '@/domain/normalize';
import type { LibraryItem, SectionTree, SubsectionNode } from '@/domain/types';
import { MAX_NAME_LENGTH } from '@/domain/validation';

interface Props {
  /** The whole library in order; `undefined` while loading. */
  tree: readonly SectionTree[] | undefined;
  /** Quantity on the list by `nameKey`. */
  onList: ReadonlyMap<string, number>;
  /** Ids of the sections and subsections that are expanded. */
  expandedIds: ReadonlySet<string>;
}

interface SearchResult {
  item: LibraryItem;
  path: string;
}

const { tree, onList, expandedIds } = defineProps<Props>();

const query = defineModel<string>('query', { required: true });
const emit = defineEmits<{
  setExpanded: [id: string, expanded: boolean];
  addItem: [item: LibraryItem];
  addSubsection: [subsection: SubsectionNode];
  goToLibrary: [];
}>();

const search = useTemplateRef<InstanceType<typeof TextField>>('search');

const trimmedQuery = computed(() => query.value.trim());
const isSearching = computed(() => trimmedQuery.value !== '');
/** Every item whose name contains the query (PLAN P14), in library order. */
const results = computed<SearchResult[]>(() => {
  const needle = searchKey(trimmedQuery.value);
  const found: SearchResult[] = [];
  for (const section of tree ?? []) {
    const containers = [
      { items: section.items, path: section.name },
      ...section.subsections.map((subsection) => ({
        items: subsection.items,
        path: sourcePath({ sectionName: section.name, subsectionName: subsection.name }),
      })),
    ];
    for (const container of containers) {
      for (const item of container.items) {
        if (searchKey(item.name).includes(needle)) {
          found.push({ item, path: container.path });
        }
      }
    }
  }
  return found;
});

function itemCountOf(section: SectionTree): number {
  return section.subsections.reduce(
    (total, subsection) => total + subsection.items.length,
    section.items.length,
  );
}

function quantityOf(item: LibraryItem): number | undefined {
  return onList.get(nameKey(item.name));
}

function clearSearch(): void {
  query.value = '';
  search.value?.focus();
}

defineExpose({ focusSearch: () => search.value?.focus() });
</script>

<template>
  <div class="picker-body">
    <div class="picker-body__search">
      <TextField
        ref="search"
        v-model="query"
        :label="copy.searchLibrary"
        hide-label
        type="search"
        inputmode="search"
        :maxlength="MAX_NAME_LENGTH"
        :placeholder="copy.searchLibrary"
      />
      <IconButton
        v-if="query !== ''"
        class="picker-body__clear"
        :label="copy.clearSearch"
        icon="close"
        @click="clearSearch"
      />
    </div>

    <template v-if="tree !== undefined">
      <EmptyState v-if="tree.length === 0" :message="copy.pickerEmptyLibrary">
        <template #action>
          <AppButton variant="primary" to="/library" @click="emit('goToLibrary')">
            {{ copy.goToLibrary }}
          </AppButton>
        </template>
      </EmptyState>

      <p v-else-if="isSearching && results.length === 0" class="picker-body__none">
        {{ copy.noLibraryMatch(trimmedQuery) }}
      </p>

      <ul v-else-if="isSearching" class="picker-body__list">
        <li v-for="result in results" :key="result.item.id" class="picker-body__entry">
          <PickerItemRow
            :item="result.item"
            :path="result.path"
            :quantity-on-list="quantityOf(result.item)"
            @add="emit('addItem', result.item)"
          />
        </li>
      </ul>

      <ul v-else class="picker-body__list">
        <li v-for="section in tree" :key="section.id" class="picker-body__entry">
          <CollapsibleRow
            :expanded="expandedIds.has(section.id)"
            @update:expanded="emit('setExpanded', section.id, $event)"
          >
            <template #summary>
              <span class="picker-body__name">{{ section.name }}</span>
              {{ ' ' }}
              <span class="picker-body__count">{{ formatItemCount(itemCountOf(section)) }}</span>
            </template>
            <ul class="picker-body__list picker-body__list--nested">
              <li v-for="item in section.items" :key="item.id" class="picker-body__entry">
                <PickerItemRow
                  :item="item"
                  :quantity-on-list="quantityOf(item)"
                  @add="emit('addItem', item)"
                />
              </li>
              <li
                v-for="subsection in section.subsections"
                :key="subsection.id"
                class="picker-body__entry"
              >
                <CollapsibleRow
                  :expanded="expandedIds.has(subsection.id)"
                  @update:expanded="emit('setExpanded', subsection.id, $event)"
                >
                  <template #summary>
                    <span class="picker-body__name">{{ subsection.name }}</span>
                    {{ ' ' }}
                    <span class="picker-body__count">
                      {{ formatItemCount(subsection.items.length) }}
                    </span>
                  </template>
                  <template #actions>
                    <AppButton
                      :disabled="subsection.items.length === 0"
                      :aria-label="copy.addSubsectionLabel(subsection.name)"
                      @click="emit('addSubsection', subsection)"
                    >
                      {{ copy.addButton }}
                    </AppButton>
                  </template>
                  <ul class="picker-body__list picker-body__list--nested">
                    <li v-for="item in subsection.items" :key="item.id" class="picker-body__entry">
                      <PickerItemRow
                        :item="item"
                        :quantity-on-list="quantityOf(item)"
                        @add="emit('addItem', item)"
                      />
                    </li>
                  </ul>
                </CollapsibleRow>
              </li>
            </ul>
          </CollapsibleRow>
        </li>
      </ul>
    </template>
  </div>
</template>

<style scoped>
.picker-body {
  display: flex;
  flex-direction: column;
  gap: var(--space-12);
}

.picker-body__search {
  position: relative;
}

.picker-body__search :deep(.text-field__input) {
  padding-right: var(--tap-min);
}

.picker-body__search :deep(input[type='search']::-webkit-search-cancel-button) {
  display: none;
}

.picker-body__clear {
  position: absolute;
  right: 0;
  bottom: 0;
}

.picker-body__none {
  margin: 0;
  padding: var(--space-16);
  color: var(--color-text-muted);
  text-align: center;
}

.picker-body__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.picker-body__list--nested {
  padding-left: var(--space-12);
}

.picker-body__entry + .picker-body__entry {
  border-top: var(--border-width) solid var(--color-border);
}

.picker-body__list--nested > .picker-body__entry:first-child {
  border-top: var(--border-width) solid var(--color-border);
}

.picker-body__name {
  font-weight: 600;
}

.picker-body__count {
  margin-left: var(--space-4);
  color: var(--color-text-muted);
  font: var(--type-small);
}
</style>
