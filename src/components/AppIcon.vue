<script setup lang="ts">
import { ICONS } from '@/components/icons';
import type { IconName } from '@/components/icons';

interface Props {
  name: IconName;
  /** Width and height in px. */
  size?: number;
}

const { name, size = 24 } = defineProps<Props>();
</script>

<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    :width="size"
    :height="size"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <component :is="tag" v-for="([tag, attrs], index) in ICONS[name]" :key="index" v-bind="attrs" />
  </svg>
</template>
