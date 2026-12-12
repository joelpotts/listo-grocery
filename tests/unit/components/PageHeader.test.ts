import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import type { Pinia } from 'pinia';
import { h } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';

import PageHeader from '@/components/PageHeader.vue';
import { copy } from '@/domain/copy';
import { usePageHeaderStore } from '@/stores/pageHeader';
import { mockViewport } from './mockMatchMedia';

let pinia: Pinia;
let titleTarget: HTMLElement;
let actionsTarget: HTMLElement;

beforeEach(() => {
  pinia = createPinia();
  setActivePinia(pinia);
  titleTarget = document.createElement('div');
  titleTarget.id = 'app-bar-title';
  actionsTarget = document.createElement('div');
  actionsTarget.id = 'app-bar-actions';
  document.body.append(titleTarget, actionsTarget);
});

afterEach(() => {
  titleTarget.remove();
  actionsTarget.remove();
  vi.unstubAllGlobals();
});

async function mountHeader(
  props: Record<string, unknown> = {},
  slots = {},
): Promise<ReturnType<typeof mount>> {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: { render: () => h('div') } }],
  });
  const wrapper = mount(PageHeader, {
    props: { title: 'Dinner', ...props },
    slots,
    global: { plugins: [pinia, router] },
    attachTo: document.body,
  });
  await flushPromises();
  return wrapper;
}

/** A parent that keeps `editing` in step with the header, like a real view. */
async function mountEditable(
  props: Record<string, unknown> = {},
): Promise<ReturnType<typeof mount>> {
  const wrapper = await mountHeader({
    title: 'Party',
    editable: true,
    editLabel: 'List name',
    editing: false,
    'onUpdate:editing': (value: boolean) => wrapper.setProps({ editing: value }),
    ...props,
  });
  return wrapper;
}

function isEditing(wrapper: ReturnType<typeof mount>): boolean {
  const props: Record<string, unknown> = wrapper.props();
  return props['editing'] === true;
}

describe('PageHeader below 768 px', () => {
  beforeEach(() => {
    mockViewport(390);
  });

  it('puts the title and actions into the app bar', async () => {
    const wrapper = await mountHeader({}, { actions: () => h('button', 'Share') });

    expect(titleTarget.querySelector('h1')?.textContent?.trim()).toBe('Dinner');
    expect(actionsTarget.textContent).toContain('Share');
    expect(wrapper.find('h1').exists()).toBe(false);
    wrapper.unmount();
  });

  it('marks the teleported title group so the app bar title style still applies', async () => {
    const wrapper = await mountHeader();

    expect(titleTarget.querySelector('.page-header__title-group--app-bar h1')).not.toBeNull();
    wrapper.unmount();
  });

  it('renders the meta line and aside in the page', async () => {
    const wrapper = await mountHeader(
      { meta: '6 items · 1 in cart' },
      { aside: () => h('span', '1 of 6') },
    );

    expect(wrapper.text()).toContain('6 items · 1 in cart');
    expect(wrapper.text()).toContain('1 of 6');
    wrapper.unmount();
  });

  it('renders the eyebrow above the title in the page', async () => {
    const wrapper = await mountHeader({ eyebrow: 'Section', inPage: true });

    const eyebrow = wrapper.get('.page-header__eyebrow');
    expect(eyebrow.text()).toBe('Section');
    expect(eyebrow.element.nextElementSibling?.querySelector('h1')).not.toBeNull();
    wrapper.unmount();
  });

  it('registers Back with the store for backTo', async () => {
    const wrapper = await mountHeader({ backTo: '/' });

    expect(usePageHeaderStore().activeBack).toEqual({ to: '/' });
    wrapper.unmount();
  });

  it('registers a Back callback for showBack that emits back', async () => {
    const wrapper = await mountHeader({ showBack: true });

    usePageHeaderStore().activeBack?.onBack?.();

    expect(wrapper.emitted('back')).toHaveLength(1);
    wrapper.unmount();
  });

  it('has no Back entry without backTo or showBack, nor with inPage', async () => {
    const plain = await mountHeader();
    expect(usePageHeaderStore().activeBack).toBeNull();
    plain.unmount();

    const inPage = await mountHeader({ backTo: '/', inPage: true });
    expect(usePageHeaderStore().activeBack).toBeNull();
    expect(inPage.find('h1').exists()).toBe(true);
    inPage.unmount();
  });

  it('removes its store entry when unmounted', async () => {
    const wrapper = await mountHeader({ backTo: '/' });

    wrapper.unmount();

    expect(usePageHeaderStore().activeBack).toBeNull();
  });
});

describe('PageHeader from 768 px', () => {
  beforeEach(() => {
    mockViewport(800);
  });

  it('renders the title as an in-page heading and the back link text', async () => {
    const wrapper = await mountHeader({ backTo: '/', backLabel: 'Lists' });

    expect(wrapper.get('h1').text()).toBe('Dinner');
    expect(wrapper.get('a').text()).toBe('Lists');
    expect(titleTarget.children).toHaveLength(0);
    expect(wrapper.find('.page-header__title-group--app-bar').exists()).toBe(false);
    wrapper.unmount();
  });

  it('names the back link "Back" without a backLabel', async () => {
    const wrapper = await mountHeader({ backTo: '/' });

    expect(wrapper.get('a').text()).toBe(copy.back);
    wrapper.unmount();
  });

  it('renders the actions in the page', async () => {
    const wrapper = await mountHeader({}, { actions: () => h('button', 'Share') });

    expect(wrapper.text()).toContain('Share');
    expect(actionsTarget.children).toHaveLength(0);
    wrapper.unmount();
  });

  it('renders an h2 for level 2', async () => {
    const wrapper = await mountHeader({ level: 2 });

    expect(wrapper.find('h2').text()).toBe('Dinner');
    expect(wrapper.find('h1').exists()).toBe(false);
    wrapper.unmount();
  });

  it('emits back from a showBack button', async () => {
    const wrapper = await mountHeader({ showBack: true });

    await wrapper.get('button').trigger('click');

    expect(wrapper.emitted('back')).toHaveLength(1);
    wrapper.unmount();
  });
});

describe('PageHeader editing', () => {
  beforeEach(() => {
    mockViewport(800);
  });

  it('keeps the title text outside the pencil button', async () => {
    const wrapper = await mountEditable();
    const pencil = wrapper.get('button[aria-label="List name"]');

    expect(pencil.text()).toBe('');
    expect(wrapper.get('h1').text()).toBe('Party');
    expect(pencil.element.closest('h1')).toBeNull();
    wrapper.unmount();
  });

  it('starts editing from the pencil and from the title text', async () => {
    const fromPencil = await mountEditable();
    await fromPencil.get('button[aria-label="List name"]').trigger('click');
    expect(isEditing(fromPencil)).toBe(true);
    fromPencil.unmount();

    const fromTitle = await mountEditable();
    await fromTitle.get('.page-header__title-text').trigger('click');
    expect(isEditing(fromTitle)).toBe(true);
    fromTitle.unmount();
  });

  it('selects the text in a field limited to 80 characters', async () => {
    const wrapper = await mountEditable({ editing: true });
    await flushPromises();
    const input = wrapper.get('input').element;

    expect(input.getAttribute('maxlength')).toBe('80');
    expect(wrapper.get('label').text()).toBe('List name');
    expect(document.activeElement).toBe(input);
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe('Party'.length);
    wrapper.unmount();
  });

  it('emits rename with the trimmed name on Enter and on Done', async () => {
    const wrapper = await mountEditable({ editing: true });
    const input = wrapper.get('input');

    await input.setValue('  Party  ');
    await input.trigger('keydown', { key: 'Enter' });
    await wrapper
      .findAll('button')
      .find((button) => button.text() === copy.done)
      ?.trigger('click');

    expect(wrapper.emitted('rename')).toEqual([['Party'], ['Party']]);
    wrapper.unmount();
  });

  it('shows "Enter a name." for an empty name and emits nothing', async () => {
    const wrapper = await mountEditable({ editing: true });
    const input = wrapper.get('input');

    await input.setValue('   ');
    await input.trigger('keydown', { key: 'Enter' });

    expect(wrapper.text()).toContain(copy.enterName);
    expect(wrapper.emitted('rename')).toBeUndefined();
    expect(isEditing(wrapper)).toBe(true);
    wrapper.unmount();
  });

  it('marks the field invalid with the editError from the parent', async () => {
    const wrapper = await mountEditable({ editing: true, editError: 'That name is taken.' });
    const input = wrapper.get('input');

    expect(input.attributes('aria-invalid')).toBe('true');
    const describedBy = input.attributes('aria-describedby') ?? '';
    expect(wrapper.get(`[id="${describedBy}"]`).text()).toBe('That name is taken.');
    wrapper.unmount();
  });

  it('closes on Escape without emitting and focuses the pencil', async () => {
    const wrapper = await mountEditable({ editing: true });
    await wrapper.get('input').setValue('Other');

    await wrapper.get('input').trigger('keydown', { key: 'Escape' });
    await flushPromises();

    expect(isEditing(wrapper)).toBe(false);
    expect(wrapper.emitted('rename')).toBeUndefined();
    expect(document.activeElement).toBe(wrapper.get('button[aria-label="List name"]').element);
    wrapper.unmount();
  });

  it('reverts silently on blur with an empty value and leaves focus alone', async () => {
    const wrapper = await mountEditable({ editing: true });
    const input = wrapper.get('input');
    await input.setValue('');

    await input.trigger('focusout', { relatedTarget: null });
    await flushPromises();

    expect(isEditing(wrapper)).toBe(false);
    expect(wrapper.emitted('rename')).toBeUndefined();
    expect(document.activeElement).not.toBe(wrapper.get('button[aria-label="List name"]').element);
    wrapper.unmount();
  });

  it('emits rename on blur with a changed name', async () => {
    const wrapper = await mountEditable({ editing: true });
    const input = wrapper.get('input');
    await input.setValue('Birthday');

    await input.trigger('focusout', { relatedTarget: null });

    expect(wrapper.emitted('rename')).toEqual([['Birthday']]);
    wrapper.unmount();
  });

  it('does not treat moving focus to Done as a blur', async () => {
    const wrapper = await mountEditable({ editing: true });
    const done = wrapper.findAll('button').find((button) => button.text() === copy.done);
    await wrapper.get('input').setValue('Birthday');

    await wrapper.get('input').trigger('focusout', { relatedTarget: done?.element });

    expect(wrapper.emitted('rename')).toBeUndefined();
    expect(isEditing(wrapper)).toBe(true);
    wrapper.unmount();
  });
});
