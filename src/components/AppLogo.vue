<script setup lang="ts">
interface Props {
  /** Width and height in px. */
  size?: number;
}

const { size = 28 } = defineProps<Props>();
</script>

<template>
  <!-- PLAN §8.6 #1 (D17): a placeholder, a plain rounded square of the brand green, until the owner's logo (LST-30). -->
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    :width="size"
    :height="size"
    aria-hidden="true"
    focusable="false"
  >
    <rect x="0" y="0" width="24" height="24" rx="6" fill="var(--color-brand)" />
  </svg>
</template>
