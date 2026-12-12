// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';

import { focusPageHeading } from '@/composables/focusPageHeading';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('focusPageHeading', () => {
  it('makes the first <h1> focusable with tabindex -1 and focuses it', async () => {
    document.body.innerHTML = '<button>Back</button><h1>Dinner</h1><h1>Other</h1>';

    await focusPageHeading();

    const heading = document.querySelector('h1');
    expect(heading?.getAttribute('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(heading);
  });

  it('does nothing when the page has no <h1>', async () => {
    document.body.innerHTML = '<button>Back</button>';

    await focusPageHeading();

    expect(document.activeElement).toBe(document.body);
  });
});
