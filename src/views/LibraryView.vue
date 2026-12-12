<script setup lang="ts">
import LibraryLayout from '@/components/library/LibraryLayout.vue';
import SectionsScreen from '@/components/library/SectionsScreen.vue';
import { useLiveQuery } from '@/composables/useLiveQuery';
import { getSectionsWithCounts } from '@/db/libraryRepo';

const sections = useLiveQuery(getSectionsWithCounts);
</script>

<template>
  <LibraryLayout :is-empty="sections?.length === 0">
    <template #master>
      <SectionsScreen :sections="sections" />
    </template>
    <RouterView />
  </LibraryLayout>
</template>
