<script setup lang="ts">
import { computed, ref, watch } from 'vue';

import ConfirmDialog from '@/components/ConfirmDialog.vue';
import TextField from '@/components/TextField.vue';
import { MAX_NAME_LENGTH } from '@/domain/validation';

interface Props {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  /** The word that has to be typed, e.g. "delete" (case-insensitive, trimmed). */
  word: string;
  /** Label of the field, e.g. "Type delete". */
  fieldLabel: string;
}

const { title, message, confirmLabel, danger = false, word, fieldLabel } = defineProps<Props>();

const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ confirm: []; cancel: [] }>();

const typed = ref('');
const isMatch = computed(() => typed.value.trim().toLowerCase() === word.toLowerCase());

watch(open, (isOpen) => {
  if (isOpen) {
    typed.value = '';
  }
});
</script>

<template>
  <ConfirmDialog
    v-model:open="open"
    :title="title"
    :message="message"
    :confirm-label="confirmLabel"
    :danger="danger"
    :confirm-disabled="!isMatch"
    @confirm="emit('confirm')"
    @cancel="emit('cancel')"
  >
    <TextField v-model="typed" :label="fieldLabel" :maxlength="MAX_NAME_LENGTH" autofocus />
  </ConfirmDialog>
</template>
