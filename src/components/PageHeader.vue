<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue';
import type { RouteLocationRaw } from 'vue-router';

import AppButton from '@/components/AppButton.vue';
import AppIcon from '@/components/AppIcon.vue';
import IconButton from '@/components/IconButton.vue';
import TextField from '@/components/TextField.vue';
import { useBreakpoints } from '@/composables/useBreakpoints';
import { copy } from '@/domain/copy';
import { MAX_NAME_LENGTH } from '@/domain/validation';
import { usePageHeaderStore } from '@/stores/pageHeader';
import type { AppBarBack } from '@/stores/pageHeader';

interface Props {
  title: string;
  /** Meta line under the title ("6 items · 1 in cart"). */
  meta?: string;
  /** Small label above the title in the page ("Section" on an import preview). */
  eyebrow?: string;
  /** Back as a link. */
  backTo?: RouteLocationRaw;
  /** Visible back text in the page ("Lists"); the accessible name is "Back" without it. */
  backLabel?: string;
  /** Back without a route: emits `back`. */
  showBack?: boolean;
  /** Pencil and inline name field. */
  editable?: boolean;
  /** Accessible name of the pencil and the field ("List name"); needed when `editable`. */
  editLabel?: string;
  /** Shown under the field while editing. */
  editError?: string;
  /** Heading level: 2 for the detail column of a master-detail page. */
  level?: 1 | 2;
  /** Render in the page even below 768 px (shopping mode). */
  inPage?: boolean;
}

const {
  title,
  meta = undefined,
  eyebrow = undefined,
  backTo = undefined,
  backLabel = undefined,
  showBack = false,
  editable = false,
  editLabel = undefined,
  editError = undefined,
  level = 1,
  inPage = false,
} = defineProps<Props>();

const editing = defineModel<boolean>('editing', { default: false });
const emit = defineEmits<{ rename: [name: string]; back: [] }>();

const { isNavbar } = useBreakpoints();
const pageHeaderStore = usePageHeaderStore();
const storeId = Symbol('pageHeader');

const draft = ref('');
const hasEmptyNameError = ref(false);
const editRoot = useTemplateRef<HTMLElement>('editRoot');
const field = useTemplateRef<InstanceType<typeof TextField>>('field');
const pencil = useTemplateRef<InstanceType<typeof IconButton>>('pencil');
// Focus goes back to the pencil only when Enter, Done or Escape closes edit mode, not after a blur.
let shouldFocusPencilOnClose = false;

const isInAppBar = computed(() => !isNavbar.value && !inPage);
const headingTag = computed(() => `h${level}`);
const hasBack = computed(() => backTo !== undefined || showBack);
const hasInPageBack = computed(() => hasBack.value && !isInAppBar.value);
const fieldError = computed(() => (hasEmptyNameError.value ? copy.enterName : editError));
const appBarBack = computed<AppBarBack | null>(() => {
  if (backTo !== undefined) {
    return { to: backTo };
  }
  return showBack ? { onBack: () => emit('back') } : null;
});

function prepareEditing(): void {
  draft.value = title;
  hasEmptyNameError.value = false;
  void nextTick(() => {
    field.value?.focus();
    field.value?.select();
  });
}

function startEditing(): void {
  if (editable) {
    editing.value = true;
  }
}

function focusPencil(): void {
  const element: unknown = pencil.value?.$el;
  if (element instanceof HTMLElement) {
    element.focus();
  }
}

function handleSubmit(): void {
  const name = draft.value.trim();
  if (name === '') {
    hasEmptyNameError.value = true;
    return;
  }
  shouldFocusPencilOnClose = true;
  emit('rename', name);
}

function handleEscape(): void {
  shouldFocusPencilOnClose = true;
  editing.value = false;
}

function handleFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget;
  if (!editing.value || (next instanceof Node && editRoot.value?.contains(next))) {
    return;
  }
  shouldFocusPencilOnClose = false;
  const name = draft.value.trim();
  if (name !== '' && name !== title) {
    emit('rename', name);
    return;
  }
  editing.value = false;
}

watch(draft, () => {
  hasEmptyNameError.value = false;
});

watch(
  editing,
  (isEditing) => {
    if (isEditing) {
      prepareEditing();
    } else if (shouldFocusPencilOnClose) {
      shouldFocusPencilOnClose = false;
      void nextTick(focusPencil);
    }
  },
  { immediate: true },
);

onMounted(() => {
  if (!inPage) {
    pageHeaderStore.register(storeId, appBarBack.value);
  }
});
watch(appBarBack, (back) => {
  if (!inPage) {
    pageHeaderStore.update(storeId, back);
  }
});
onBeforeUnmount(() => {
  pageHeaderStore.unregister(storeId);
});
</script>

<template>
  <div class="page-header" :class="{ 'page-header--app-bar': isInAppBar }">
    <div class="page-header__main">
      <AppButton
        v-if="hasInPageBack"
        class="page-header__back"
        variant="ghost"
        :to="backTo"
        @click="showBack && emit('back')"
      >
        <template #icon><AppIcon name="back" :size="20" /></template>
        <template v-if="backLabel">{{ backLabel }}</template>
        <span v-else class="visually-hidden">{{ copy.back }}</span>
      </AppButton>

      <p v-if="eyebrow" class="page-header__eyebrow">{{ eyebrow }}</p>

      <div class="page-header__row">
        <Teleport to="#app-bar-title" defer :disabled="!isInAppBar">
          <div
            class="page-header__title-group"
            :class="{ 'page-header__title-group--app-bar': isInAppBar }"
          >
            <div
              v-if="editing"
              ref="editRoot"
              class="page-header__edit"
              @focusout="handleFocusOut"
              @keydown.escape="handleEscape"
            >
              <TextField
                ref="field"
                v-model="draft"
                class="page-header__field"
                :label="editLabel ?? title"
                hide-label
                :maxlength="MAX_NAME_LENGTH"
                :error="fieldError"
                @enter="handleSubmit"
              />
              <AppButton variant="primary" @mousedown.prevent @click="handleSubmit">
                {{ copy.done }}
              </AppButton>
            </div>
            <template v-else>
              <component :is="headingTag" class="page-header__title">
                <span
                  class="page-header__title-text"
                  :class="{ 'page-header__title-text--editable': editable }"
                  @click="startEditing"
                >
                  {{ title }}
                </span>
              </component>
              <IconButton
                v-if="editable"
                ref="pencil"
                icon="edit"
                :label="editLabel ?? title"
                @click="startEditing"
              />
            </template>
          </div>
        </Teleport>
        <Teleport to="#app-bar-actions" defer :disabled="!isInAppBar">
          <div v-if="$slots.actions" class="page-header__actions">
            <slot name="actions" />
          </div>
        </Teleport>
      </div>

      <p v-if="meta" class="page-header__meta">{{ meta }}</p>
    </div>
    <div v-if="$slots.aside" class="page-header__aside">
      <slot name="aside" />
    </div>
  </div>
</template>

<style scoped>
.page-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-16);
  margin-bottom: var(--space-16);
}

.page-header__main {
  flex: 1;
  min-width: 0;
}

.page-header__back {
  /* Lines the back text up with the title: the ghost button pads its text by --space-16. */
  margin-left: calc(-1 * var(--space-16));
}

.page-header__eyebrow {
  margin: 0 0 var(--space-4);
  color: var(--color-text-muted);
  font: var(--type-group-heading);
}

.page-header__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-16);
}

.page-header--app-bar .page-header__row,
.page-header--app-bar .page-header__eyebrow {
  display: none;
}

.page-header__title-group {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  min-width: 0;
}

.page-header__title {
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
  color: var(--color-text);
  font: var(--type-page-title-compact);
  letter-spacing: var(--tracking-page-title);
}

.page-header__title-group--app-bar .page-header__title {
  overflow: hidden;
  font: var(--type-app-bar);
  letter-spacing: normal;
  overflow-wrap: normal;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.page-header__title-text--editable {
  cursor: text;
}

.page-header__edit {
  display: flex;
  flex: 1;
  align-items: flex-start;
  gap: var(--space-8);
  min-width: 0;
}

.page-header__field {
  flex: 1;
  min-width: 0;
}

/* The field is limited by maxlength; PLAN §7.5.1 shows no counter while renaming. */
.page-header__edit :deep(.text-field__counter) {
  display: none;
}

.page-header__actions {
  display: flex;
  align-items: center;
  flex: none;
  gap: var(--space-8);
}

.page-header__meta {
  margin: var(--space-4) 0 0;
  color: var(--color-text-muted);
  font: var(--type-secondary);
}

.page-header__aside {
  flex: none;
}

@media (min-width: 48rem) {
  .page-header__title {
    font: var(--type-page-title);
    letter-spacing: var(--tracking-page-title);
  }
}
</style>
