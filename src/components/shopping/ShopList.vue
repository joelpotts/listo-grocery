<script setup lang="ts">
import { ref, useId } from 'vue';

import ShopRow from '@/components/shopping/ShopRow.vue';
import { copy } from '@/domain/copy';
import type { ListItem } from '@/domain/types';

interface Props {
  /** Unticked items: one group per heading (Grouped) or a single group without `title` (Flat). */
  groups: readonly { key: string; title?: string; items: readonly ListItem[] }[];
  /** Ticked items, most recently ticked first. */
  cartItems: readonly ListItem[];
}

defineProps<Props>();

const emit = defineEmits<{ toggle: [item: ListItem] }>();

const idPrefix = useId();
const focusItemId = ref<string | undefined>(undefined);

/** Keeps a leaving row's height, so it can collapse from it (PLAN §8.6 #4). */
function handleBeforeLeave(element: Element): void {
  if (element instanceof HTMLElement) {
    element.style.setProperty('--leave-height', `${element.offsetHeight}px`);
  }
}

function handleToggle(item: ListItem, viaKeyboard: boolean): void {
  if (viaKeyboard) {
    focusItemId.value = item.id;
  }
  emit('toggle', item);
}
</script>

<template>
  <TransitionGroup
    name="shop-section"
    tag="div"
    class="shop-list"
    @before-leave="handleBeforeLeave"
  >
    <section v-for="(group, index) in groups" :key="group.key" class="shop-list__group">
      <h2 v-if="group.title" :id="`${idPrefix}-${index}`" class="shop-list__heading">
        {{ group.title }}
      </h2>
      <TransitionGroup
        name="shop-tick"
        tag="ul"
        class="shop-list__card"
        :aria-labelledby="group.title ? `${idPrefix}-${index}` : undefined"
        @before-leave="handleBeforeLeave"
      >
        <li v-for="item in group.items" :key="item.id" class="shop-list__item">
          <ShopRow
            :item="item"
            :should-focus="focusItemId === item.id"
            @toggle="handleToggle(item, $event)"
            @focused="focusItemId = undefined"
          />
        </li>
      </TransitionGroup>
    </section>
    <section v-if="cartItems.length > 0" key="in-cart" class="shop-list__group">
      <h2 :id="`${idPrefix}-cart`" class="shop-list__heading">{{ copy.inCartHeading }}</h2>
      <TransitionGroup
        name="shop-cart"
        tag="ul"
        class="shop-list__card shop-list__card--cart"
        :aria-labelledby="`${idPrefix}-cart`"
        @before-leave="handleBeforeLeave"
      >
        <li v-for="item in cartItems" :key="item.id" class="shop-list__item">
          <ShopRow
            :item="item"
            :should-focus="focusItemId === item.id"
            @toggle="handleToggle(item, $event)"
            @focused="focusItemId = undefined"
          />
        </li>
      </TransitionGroup>
    </section>
  </TransitionGroup>
</template>

<style scoped>
.shop-list {
  display: flex;
  flex-direction: column;
}

.shop-list__group {
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
  padding-bottom: var(--space-16);
}

.shop-list__heading {
  margin: 0;
  padding: 0 var(--space-4);
  color: var(--color-text-muted);
  font: var(--type-group-heading);
}

.shop-list__card {
  margin: 0;
  padding: 0;
  overflow: hidden;
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-card);
  list-style: none;
}

.shop-list__card--cart {
  background: var(--color-surface);
}

.shop-list__item + .shop-list__item {
  border-top: var(--border-width) solid var(--color-border);
}

/* PLAN §8.6 #4: a ticked row fades and collapses 80 ms after the tick (200 ms in total);
   unticking moves it back with no delay. */
.shop-tick-leave-active,
.shop-cart-leave-active,
.shop-section-leave-active {
  overflow: hidden;
  transition:
    opacity var(--duration-tick-collapse) ease,
    max-height var(--duration-tick-collapse) ease;
}

.shop-tick-leave-active {
  transition-delay: var(--duration-tick-fill);
}

.shop-tick-leave-from,
.shop-cart-leave-from,
.shop-section-leave-from {
  max-height: var(--leave-height);
  opacity: 1;
}

.shop-tick-leave-to,
.shop-cart-leave-to,
.shop-section-leave-to {
  max-height: 0;
  opacity: 0;
}

.shop-tick-enter-active,
.shop-cart-enter-active,
.shop-section-enter-active,
.shop-tick-move,
.shop-cart-move,
.shop-section-move {
  transition:
    opacity var(--duration-tick-collapse) ease,
    transform var(--duration-tick-collapse) ease;
}

.shop-cart-enter-active {
  transition-delay: var(--duration-tick-fill);
}

.shop-tick-enter-from,
.shop-cart-enter-from,
.shop-section-enter-from {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .shop-tick-leave-active,
  .shop-cart-leave-active,
  .shop-section-leave-active,
  .shop-tick-enter-active,
  .shop-cart-enter-active,
  .shop-section-enter-active,
  .shop-tick-move,
  .shop-cart-move,
  .shop-section-move {
    transition: none;
    transition-delay: 0s;
  }
}
</style>
