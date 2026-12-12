<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue';
import { useRoute } from 'vue-router';

import AppButton from '@/components/AppButton.vue';
import AppIcon from '@/components/AppIcon.vue';
import BottomBar from '@/components/BottomBar.vue';
import ConfirmDialog from '@/components/ConfirmDialog.vue';
import MissingState from '@/components/MissingState.vue';
import PageHeader from '@/components/PageHeader.vue';
import RowMenu from '@/components/RowMenu.vue';
import SectionContent from '@/components/library/SectionContent.vue';
import SectionFormSheet from '@/components/library/SectionFormSheet.vue';
import ShareSheet from '@/components/sharing/ShareSheet.vue';
import { useBreakpoints } from '@/composables/useBreakpoints';
import { useDeleteSection } from '@/composables/useDeleteSection';
import { useLiveQuery } from '@/composables/useLiveQuery';
import { useShareSheet } from '@/composables/useShareSheet';
import { getLibraryTree, getSectionTree, sortSectionItemsAZ } from '@/db/libraryRepo';
import { copy } from '@/domain/copy';

type MenuAction = 'edit' | 'share' | 'sort' | 'delete';

const MENU_ITEMS = [
  { id: 'edit', label: copy.edit, icon: 'edit' as const },
  { id: 'share', label: copy.menuShare, icon: 'share' as const },
  { id: 'sort', label: copy.sortItemsAZ, icon: 'sort' as const },
  { id: 'delete', label: copy.delete, icon: 'delete' as const, danger: true },
];

const route = useRoute();
const { isWide } = useBreakpoints();
const { deleteSection, confirm } = useDeleteSection();
const shareSheet = useShareSheet();

const sectionId = computed(() => String(route.params.sectionId));
const loaded = useLiveQuery(() => getSectionTree(sectionId.value), sectionId);
const libraryTree = useLiveQuery(getLibraryTree);

const isFormOpen = ref(false);
const content = useTemplateRef<InstanceType<typeof SectionContent>>('content');

// `useLiveQuery` keeps the previous section's value until the new one arrives (view reused in the
// detail column): show nothing until it is for this route.
const tree = computed(() => (loaded.value?.id === sectionId.value ? loaded.value : undefined));
const isMissing = computed(() => loaded.value === null);

const actions: Record<MenuAction, () => void> = {
  edit: () => {
    isFormOpen.value = true;
  },
  share: () => {
    void shareSheet.openFor({ kind: 'section', id: sectionId.value });
  },
  sort: () => {
    void sortSectionItemsAZ(sectionId.value);
  },
  delete: () => {
    if (tree.value !== undefined) {
      void deleteSection(tree.value, { navigateTo: '/library' });
    }
  },
};

function handleSelect(id: string): void {
  actions[id as MenuAction]();
}

function handleAddSubsection(): void {
  content.value?.openNewSubsectionSheet();
}
</script>

<template>
  <MissingState
    v-if="isMissing"
    :message="copy.sectionMissing"
    :action-label="copy.goToLibrary"
    to="/library"
  />
  <div v-else-if="tree !== undefined" class="section-view">
    <PageHeader
      :title="tree.name"
      :meta="tree.note"
      :level="isWide ? 2 : 1"
      :back-to="isWide ? undefined : '/library'"
      :back-label="isWide ? undefined : copy.navLibrary"
    >
      <template #actions>
        <AppButton
          v-if="isWide"
          variant="primary"
          :aria-label="copy.addSubsection"
          @click="handleAddSubsection"
        >
          <template #icon><AppIcon name="add" :size="20" /></template>
          {{ copy.subsectionButton }}
        </AppButton>
        <RowMenu
          :label="copy.moreActionsFor(tree.name)"
          :items="MENU_ITEMS"
          @select="handleSelect"
        />
      </template>
    </PageHeader>

    <SectionContent :key="tree.id" ref="content" :tree="tree" :library-tree="libraryTree" />

    <BottomBar>
      <AppButton
        variant="primary"
        size="lg"
        :aria-label="copy.addSubsection"
        @click="handleAddSubsection"
      >
        <template #icon><AppIcon name="add" :size="20" /></template>
        {{ copy.subsectionButton }}
      </AppButton>
    </BottomBar>

    <SectionFormSheet v-model:open="isFormOpen" :section="tree" />
    <ShareSheet v-model:open="shareSheet.isOpen.value" :target="shareSheet.target.value" />
    <ConfirmDialog v-bind="confirm.props" v-on="confirm.handlers" />
  </div>
</template>

<style scoped>
.section-view {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}
</style>
