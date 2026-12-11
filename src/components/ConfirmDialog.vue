<script setup lang="ts">
import { ref, useId, useSlots } from 'vue';

import AppButton from '@/components/AppButton.vue';
import { useLayer } from '@/composables/useLayer';
import { copy } from '@/domain/copy';

interface Props {
  title: string;
  message: string;
  confirmLabel: string;
  /** The confirm button uses the danger variant. */
  danger?: boolean;
  /** Keeps the confirm button disabled (typed confirmation). */
  confirmDisabled?: boolean;
}

const {
  title,
  message,
  confirmLabel,
  danger = false,
  confirmDisabled = false,
} = defineProps<Props>();

const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ confirm: []; cancel: [] }>();

const slots = useSlots();
const titleId = useId();
const messageId = useId();
const panel = ref<HTMLElement | null>(null);

function cancel(): void {
  open.value = false;
  emit('cancel');
}

function confirm(): void {
  open.value = false;
  emit('confirm');
}

useLayer({ open, panel, onEscape: cancel });
</script>

<template>
  <Teleport to="body">
    <Transition name="confirm-dialog">
      <div v-if="open" class="confirm-dialog">
        <div class="confirm-dialog__scrim" @click="cancel"></div>
        <div
          ref="panel"
          class="confirm-dialog__panel"
          role="alertdialog"
          aria-modal="true"
          :aria-labelledby="titleId"
          :aria-describedby="messageId"
        >
          <h2 :id="titleId" class="confirm-dialog__title">
            {{ title }}
          </h2>
          <p :id="messageId" class="confirm-dialog__message">
            {{ message }}
          </p>
          <slot />
          <div class="confirm-dialog__buttons">
            <AppButton variant="neutral" :autofocus="slots.default === undefined" @click="cancel">
              {{ copy.cancel }}
            </AppButton>
            <AppButton
              :variant="danger ? 'danger' : 'primary'"
              :disabled="confirmDisabled"
              @click="confirm"
            >
              {{ confirmLabel }}
            </AppButton>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.confirm-dialog {
  position: fixed;
  inset: 0;
  z-index: var(--z-sheet);
  display: flex;
  align-items: center;
  justify-content: center;
}

.confirm-dialog__scrim {
  position: absolute;
  inset: 0;
  background: var(--color-scrim);
}

.confirm-dialog__panel {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--space-12);
  width: min(var(--confirm-width), calc(100vw - 2 * var(--gutter)));
  padding: var(--space-20);
  border: var(--border-raised);
  border-radius: var(--radius-sheet);
  background: var(--color-sheet);
  box-shadow: var(--shadow-raised);
}

.confirm-dialog__title {
  margin: 0;
  font: var(--type-sheet-title);
}

.confirm-dialog__message {
  margin: 0;
  font: var(--type-secondary);
  color: var(--color-text-muted);
}

.confirm-dialog__buttons {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-8);
  padding-top: var(--space-4);
}

.confirm-dialog-enter-active,
.confirm-dialog-leave-active {
  transition: opacity var(--duration) ease-out;
}

.confirm-dialog-enter-active .confirm-dialog__panel,
.confirm-dialog-leave-active .confirm-dialog__panel {
  transition: transform var(--duration) ease-out;
}

.confirm-dialog-enter-from,
.confirm-dialog-leave-to {
  opacity: 0;
}

.confirm-dialog-enter-from .confirm-dialog__panel,
.confirm-dialog-leave-to .confirm-dialog__panel {
  transform: scale(0.98);
}
</style>
