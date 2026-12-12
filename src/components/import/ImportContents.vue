<script setup lang="ts">
import { computed } from 'vue';

import { copy } from '@/domain/copy';
import { formatItemCount, sourceLine } from '@/domain/format';
import type { Envelope, SharedLibItem, SharedListItem, SharedSubsection } from '@/sharing/envelope';

interface Props {
  envelope: Envelope;
  /** One line per subsection ("Risotto · 3 items") so the clash choices stay in view. */
  isCollapsed?: boolean;
}

const { envelope, isCollapsed = false } = defineProps<Props>();

interface ContentRow {
  key: string;
  name: string;
  quantityText?: string;
  note?: string;
  sourceText?: string;
}

function libraryRow(item: SharedLibItem, index: number): ContentRow {
  const [name, note] = item;
  return { key: `${index}-${name}`, name, ...(note ? { note } : {}) };
}

function listRow(item: SharedListItem, index: number): ContentRow {
  const [name, quantity, note, sources] = item;
  const sourceText = sourceLine(
    (sources ?? []).map(([sectionName, subsectionName]) => ({
      sectionName,
      ...(subsectionName === undefined ? {} : { subsectionName }),
    })),
  );
  return {
    key: `${index}-${name}`,
    name,
    ...(quantity > 1 ? { quantityText: copy.importItemQuantity(quantity) } : {}),
    ...(note ? { note } : {}),
    ...(sourceText === '' ? {} : { sourceText }),
  };
}

const directRows = computed<ContentRow[]>(() => {
  if (envelope.t === 'list') {
    return envelope.d.i.map(listRow);
  }
  return envelope.d.i.map(libraryRow);
});

const subsections = computed<SharedSubsection[]>(() =>
  envelope.t === 'section' ? envelope.d.s : [],
);

const rowsOf = (subsection: SharedSubsection): ContentRow[] => subsection.i.map(libraryRow);
</script>

<template>
  <div class="import-contents">
    <ul v-if="directRows.length > 0" class="import-contents__rows">
      <li v-for="row in directRows" :key="row.key" class="import-contents__row">
        <span class="import-contents__name">
          {{ row.name }}
          <span v-if="row.quantityText" class="import-contents__quantity">
            {{ row.quantityText }}
          </span>
        </span>
        <span v-if="row.note" class="import-contents__secondary">{{ row.note }}</span>
        <span v-if="row.sourceText" class="import-contents__secondary">{{ row.sourceText }}</span>
      </li>
    </ul>
    <section
      v-for="(subsection, index) in subsections"
      :key="`${index}-${subsection.n}`"
      class="import-contents__subsection"
    >
      <h2 v-if="isCollapsed" class="import-contents__subsection-line">
        {{ subsection.n }} &middot; {{ formatItemCount(subsection.i.length) }}
      </h2>
      <template v-else>
        <h2 class="import-contents__subsection-name">{{ subsection.n }}</h2>
        <ul class="import-contents__rows">
          <li v-for="row in rowsOf(subsection)" :key="row.key" class="import-contents__row">
            <span class="import-contents__name">{{ row.name }}</span>
            <span v-if="row.note" class="import-contents__secondary">{{ row.note }}</span>
          </li>
        </ul>
      </template>
    </section>
  </div>
</template>

<style scoped>
.import-contents {
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-card);
  overflow: hidden;
}

.import-contents:empty {
  display: none;
}

.import-contents__rows {
  margin: 0;
  padding: 0;
  list-style: none;
}

.import-contents__row {
  display: flex;
  flex-direction: column;
  padding: var(--space-12) var(--space-16);
  border-top: var(--border-width) solid var(--color-border);
  overflow-wrap: anywhere;
}

.import-contents > :first-child > :first-child,
.import-contents__rows:first-child > :first-child {
  border-top: 0;
}

.import-contents__name {
  font: var(--type-body);
  color: var(--color-text);
}

.import-contents__quantity {
  margin-left: var(--space-8);
  color: var(--color-text-muted);
  font: var(--type-secondary);
}

.import-contents__secondary {
  color: var(--color-text-muted);
  font: var(--type-secondary);
}

.import-contents__subsection-name,
.import-contents__subsection-line {
  margin: 0;
  padding: var(--space-12) var(--space-16);
  border-top: var(--border-width) solid var(--color-border);
  color: var(--color-text);
  font: var(--type-card-title);
  overflow-wrap: anywhere;
}

.import-contents__subsection-name {
  background: var(--color-page);
  color: var(--color-text-muted);
  font: var(--type-group-heading);
}

.import-contents__subsection:first-child > :first-child {
  border-top: 0;
}
</style>
