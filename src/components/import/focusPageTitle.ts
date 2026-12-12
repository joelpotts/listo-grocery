import { nextTick } from 'vue';

/** Moves focus to the page's `<h1>` after the next render (the Import page's focus target). */
export async function focusPageTitle(): Promise<void> {
  await nextTick();
  const heading = document.querySelector('h1');
  if (heading === null) {
    return;
  }
  heading.setAttribute('tabindex', '-1');
  heading.focus();
}
