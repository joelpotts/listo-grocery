<script setup lang="ts">
import PageHeader from '@/components/PageHeader.vue';
import { useBreakpoints } from '@/composables/useBreakpoints';
import { copy } from '@/domain/copy';

const { isWide } = useBreakpoints();
</script>

<template>
  <PageHeader
    title="Section"
    back-to="/library"
    :back-label="copy.navLibrary"
    :level="isWide ? 2 : 1"
  />
</template>
