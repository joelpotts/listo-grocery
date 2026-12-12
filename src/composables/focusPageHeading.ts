import { nextTick } from 'vue';

/** Moves focus to the page's `<h1>` (made focusable with `tabindex="-1"`) once the DOM has updated. */
export async function focusPageHeading(): Promise<void> {
  await nextTick();
  const heading = document.querySelector<HTMLElement>('h1');
  if (heading === null) {
    return;
  }
  heading.setAttribute('tabindex', '-1');
  heading.focus();
}
