<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

import PageHeader from '@/components/PageHeader.vue';
import { useBreakpoints } from '@/composables/useBreakpoints';

const route = useRoute();
const { isWide } = useBreakpoints();

// Below 1024 px an open section replaces the list: its header is then the page's only <h1>.
const showsOnlySection = computed(() => !isWide.value && route.name === 'section');
</script>

<template>
  <PageHeader v-if="!showsOnlySection" title="Library" />
  <RouterView />
</template>
