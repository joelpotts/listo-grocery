<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';

import AppButton from '@/components/AppButton.vue';
import SettingsCard from '@/components/settings/SettingsCard.vue';
import TypedConfirmDialog from '@/components/TypedConfirmDialog.vue';
import { useTheme } from '@/composables/useTheme';
import { useToast } from '@/composables/useToast';
import { deleteAllData } from '@/db/maintenance';
import { copy } from '@/domain/copy';
import { useUndoStore } from '@/stores/undo';

const CONFIRM_WORD = 'delete';

const router = useRouter();
const toast = useToast();
const undo = useUndoStore();
const { applyTheme } = useTheme();
const isDialogOpen = ref(false);

async function handleConfirm(): Promise<void> {
  // An earlier Undo must not put records back into the emptied database, even if the delete fails.
  undo.clear();
  toast.dismiss();
  try {
    await deleteAllData();
  } catch {
    toast.show({ message: copy.deleteAllDataFailed });
    return;
  }
  applyTheme('system');
  await router.push('/');
  // A new toast replaces any undo toast, which drops its snapshot (PLAN §7.10).
  toast.show({ message: copy.allDataDeleted });
}
</script>

<template>
  <SettingsCard :title="copy.settingsData">
    <AppButton variant="danger" @click="isDialogOpen = true">{{ copy.deleteAllData }}</AppButton>
    <TypedConfirmDialog
      v-model:open="isDialogOpen"
      :title="copy.deleteAllData"
      :message="copy.deleteAllDataConfirm"
      :word="CONFIRM_WORD"
      :field-label="copy.typeDelete"
      :confirm-label="copy.delete"
      danger
      @confirm="handleConfirm"
    />
  </SettingsCard>
</template>
