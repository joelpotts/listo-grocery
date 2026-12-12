import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import ToastHost from '@/components/ToastHost.vue';
import { useToast } from '@/composables/useToast';
import { useToastStore } from '@/stores/toast';
import { mockMatchMedia } from './mockMatchMedia';

function mountHost(): ReturnType<typeof mount> {
  const pinia = createPinia();
  setActivePinia(pinia);
  return mount(ToastHost, { global: { plugins: [pinia] }, attachTo: document.body });
}

function addAnchor(left: number, width: number): HTMLElement {
  const element = document.createElement('div');
  element.setAttribute('data-toast-anchor', '');
  element.getBoundingClientRect = () => ({ left, width }) as DOMRect;
  document.body.append(element);
  return element;
}

beforeEach(() => {
  vi.useFakeTimers();
  mockMatchMedia(false);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('ToastHost', () => {
  it('is a polite status region that exists while empty', () => {
    const wrapper = mountHost();

    const host = wrapper.get('[role="status"]');
    expect(host.attributes('aria-live')).toBe('polite');
    expect(host.attributes('aria-atomic')).toBe('true');
    expect(host.text()).toBe('');
    wrapper.unmount();
  });

  it('shows the message without moving focus', async () => {
    const wrapper = mountHost();
    const input = document.createElement('input');
    document.body.append(input);
    input.focus();

    useToast().show({ message: 'Deleted Dinner', action: { label: 'Undo', run: vi.fn() } });
    await nextTick();

    expect(wrapper.text()).toContain('Deleted Dinner');
    expect(document.activeElement).toBe(input);
    wrapper.unmount();
  });

  it('renders the action as a button and runs it, then closes the toast', async () => {
    const wrapper = mountHost();
    const run = vi.fn();

    useToast().show({ message: 'Deleted', action: { label: 'Undo', run } });
    await nextTick();
    const button = wrapper.get('button');
    await button.trigger('click');

    expect(button.element.tagName).toBe('BUTTON');
    expect(button.text()).toBe('Undo');
    expect(run).toHaveBeenCalledTimes(1);
    expect(useToastStore().current).toBeNull();
    wrapper.unmount();
  });

  it('renders a disabled action that does nothing', async () => {
    const wrapper = mountHost();
    const run = vi.fn();

    useToast().show({ message: 'Added', action: { label: '+1', run, disabled: true } });
    await nextTick();
    await wrapper.get('button').trigger('click');

    expect(wrapper.get('button').attributes('disabled')).toBeDefined();
    expect(run).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('pauses the timer while hovered and resumes with the remaining time', async () => {
    const wrapper = mountHost();
    useToast().show({ message: 'Deleted', action: { label: 'Undo', run: vi.fn() } });
    await nextTick();

    vi.advanceTimersByTime(2000);
    await wrapper.get('.toast').trigger('pointerenter');
    vi.advanceTimersByTime(60_000);
    expect(useToastStore().current).not.toBeNull();

    await wrapper.get('.toast').trigger('pointerleave');
    vi.advanceTimersByTime(2999);
    expect(useToastStore().current).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(useToastStore().current).toBeNull();
    wrapper.unmount();
  });

  it('pauses the timer while focus is inside and resumes on blur', async () => {
    const wrapper = mountHost();
    useToast().show({ message: 'Added' });
    await nextTick();

    vi.advanceTimersByTime(1000);
    await wrapper.get('.toast').trigger('focusin');
    vi.advanceTimersByTime(60_000);
    expect(useToastStore().current).not.toBeNull();

    await wrapper.get('.toast').trigger('focusout');
    vi.advanceTimersByTime(1999);
    expect(useToastStore().current).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(useToastStore().current).toBeNull();
    wrapper.unmount();
  });

  it('centres over the last data-toast-anchor, else in the viewport', async () => {
    addAnchor(0, 1200);
    addAnchor(0, 720);
    const wrapper = mountHost();

    useToast().show({ message: 'Hello' });
    await nextTick();
    expect(wrapper.get('.toast-host').attributes('style')).toContain('left: 360px');
    wrapper.unmount();

    document.body.innerHTML = '';
    const bare = mountHost();
    useToast().show({ message: 'Hello' });
    await nextTick();
    expect(bare.get('.toast-host').attributes('style')).toBeUndefined();
    bare.unmount();
  });

  it('has no entrance transition under reduced motion', () => {
    mockMatchMedia(true);
    const wrapper = mountHost();

    expect(wrapper.get('.toast-host').classes()).toContain('toast-host--static');
    wrapper.unmount();
  });
});
