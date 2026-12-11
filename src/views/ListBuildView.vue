<script setup lang="ts">
import PageHeader from '@/components/PageHeader.vue';
import { copy } from '@/domain/copy';
</script>

<template>
  <PageHeader title="List" back-to="/" :back-label="copy.navLists" />
</template>
