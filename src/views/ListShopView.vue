<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import BottomBar from '@/components/BottomBar.vue';
import ConfirmDialog from '@/components/ConfirmDialog.vue';
import MissingState from '@/components/MissingState.vue';
import PageHeader from '@/components/PageHeader.vue';
import ShopFinish from '@/components/shopping/ShopFinish.vue';
import ShopList from '@/components/shopping/ShopList.vue';
import { useBreakpoints } from '@/composables/useBreakpoints';
import { useListBuildActions } from '@/composables/useListBuildActions';
import { useListData } from '@/composables/useListData';
import { useListView } from '@/composables/useListView';
import { useWakeLock } from '@/composables/useWakeLock';
import { setChecked } from '@/db/listsRepo';
import { copy } from '@/domain/copy';
import { groupListItems } from '@/domain/grouping';
import type { ListItem } from '@/domain/types';

const route = useRoute();
const router = useRouter();
const { isWide } = useBreakpoints();
const listId = computed(() => String(route.params.id));
const { list, items, sections } = useListData(listId);
const { listView } = useListView();
const { archive } = useListBuildActions();
useWakeLock();

const isConfirmOpen = ref(false);
// Counted when the dialog opens and not updated while it is open.
const notTickedCount = ref(0);

const activeList = computed(() => (list.value?.status === 'active' ? list.value : null));
const listItems = computed(() => items.value ?? []);
const unticked = computed(() => listItems.value.filter((item) => !item.checked));
const cartItems = computed(() =>
  listItems.value
    .filter((item) => item.checked)
    // PLAN P11: most recently ticked first.
    .sort((a, b) => (b.checkedAt ?? 0) - (a.checkedAt ?? 0)),
);
const groups = computed(() =>
  listView.value === 'grouped'
    ? groupListItems(unticked.value, sections.value ?? [])
    : [{ key: 'flat', items: [...unticked.value].sort((a, b) => a.order - b.order) }],
);
const tickedCount = computed(() => cartItems.value.length);
const isAllTicked = computed(() => unticked.value.length === 0);
const progressPercent = computed(() => (tickedCount.value / listItems.value.length) * 100);

// PLAN §7.6: an archived list (P4) or an empty one (P20) belongs to build mode.
watch(
  [list, items],
  ([currentList, currentItems]) => {
    const isArchived = currentList?.status === 'archived';
    const isEmpty = currentList?.status === 'active' && currentItems?.length === 0;
    if (isArchived || isEmpty) {
      void router.replace(`/lists/${listId.value}`);
    }
  },
  { immediate: true },
);

async function handleToggle(item: ListItem): Promise<void> {
  try {
    await setChecked(item.id, !item.checked);
  } catch (error) {
    // The list was archived or the item deleted elsewhere; the live query shows the new state.
    if (import.meta.env.DEV) {
      console.warn('setChecked failed', error);
    }
  }
}

async function archiveNow(): Promise<void> {
  isConfirmOpen.value = false;
  // Changed in another tab: the redirect rules take over.
  if (activeList.value === null) {
    return;
  }
  await archive(activeList.value);
}

function handleFinish(): void {
  if (isAllTicked.value) {
    void archiveNow();
    return;
  }
  notTickedCount.value = unticked.value.length;
  isConfirmOpen.value = true;
}
</script>

<template>
  <div class="shop">
    <MissingState
      v-if="list === null"
      :message="copy.listMissing"
      :action-label="copy.goToLists"
      to="/"
    />
    <template
      v-else-if="
        activeList !== null && items !== undefined && sections !== undefined && items.length > 0
      "
    >
      <PageHeader
        :title="activeList.name"
        :back-to="`/lists/${activeList.id}`"
        :back-label="copy.editList"
        in-page
      >
        <template #aside>
          <p class="shop__progress" aria-live="polite">
            {{ copy.shopProgress(tickedCount, items.length) }}
          </p>
        </template>
      </PageHeader>
      <div class="shop__bar" aria-hidden="true">
        <div class="shop__bar-fill" :style="{ width: `${progressPercent}%` }"></div>
      </div>

      <ShopList :groups="groups" :cart-items="cartItems" @toggle="handleToggle" />

      <BottomBar>
        <ShopFinish :is-all-ticked="isAllTicked" @finish="handleFinish" />
      </BottomBar>
      <div v-if="isWide" class="shop__finish">
        <ShopFinish :is-all-ticked="isAllTicked" @finish="handleFinish" />
      </div>

      <ConfirmDialog
        v-model:open="isConfirmOpen"
        :title="copy.finishArchive"
        :message="copy.notTickedConfirm(notTickedCount)"
        :confirm-label="copy.menuArchive"
        @confirm="archiveNow"
      />
    </template>
  </div>
</template>

<style scoped>
.shop {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-12);
  width: 100%;
  max-width: var(--content-max);
  margin: 0 auto;
}

.shop__progress {
  margin: 0;
  padding-top: var(--space-4);
  color: var(--color-text-muted);
  font: var(--type-secondary);
  white-space: nowrap;
}

.shop__bar {
  height: 4px;
  overflow: hidden;
  border-radius: var(--radius-full);
  background: var(--color-surface-2);
}

.shop__bar-fill {
  height: 100%;
  border-radius: var(--radius-full);
  background: var(--color-accent);
}

.shop__finish {
  position: sticky;
  bottom: var(--space-24);
  display: flex;
  flex-direction: column;
  align-items: stretch;
  align-self: flex-end;
  width: 20rem;
  gap: var(--space-8);
  margin-top: auto;
}
</style>
