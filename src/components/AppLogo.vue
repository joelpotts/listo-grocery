<script setup lang="ts">
interface Props {
  /** Width and height in px. */
  size?: number;
}

const { size = 28 } = defineProps<Props>();
</script>

<template>
  <!-- PLAN §8.6 #1: a white check in a rounded square of the brand green, the same in both themes. -->
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    :width="size"
    :height="size"
    aria-hidden="true"
    focusable="false"
  >
    <rect x="0" y="0" width="24" height="24" rx="6" fill="var(--color-brand)" />
    <path
      d="M16.8 8.4 10.2 15 7.2 12"
      fill="none"
      stroke="var(--color-on-brand)"
      stroke-width="2.5"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
</template>
