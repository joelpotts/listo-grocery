<script setup lang="ts">
import MissingState from '@/components/MissingState.vue';
import { copy } from '@/domain/copy';
</script>

<template>
  <MissingState :message="copy.pageNotFound" :action-label="copy.goToLists" to="/" />
</template>
