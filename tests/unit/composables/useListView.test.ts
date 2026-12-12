import { effectScope } from 'vue';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { EffectScope } from 'vue';

import { useListView } from '@/composables/useListView';
import { getMeta } from '@/db/metaRepo';
import { resetDb } from '../helpers/db';

let scope: EffectScope | undefined;

function mountListView(): ReturnType<typeof useListView> {
  scope = effectScope();
  const result = scope.run(() => useListView());
  if (result === undefined) {
    throw new Error('useListView did not run');
  }
  return result;
}

beforeEach(resetDb);
afterEach(() => {
  scope?.stop();
  scope = undefined;
});

describe('useListView', () => {
  it('is grouped when nothing was ever chosen', async () => {
    const { listView } = mountListView();

    await new Promise((resolve) => setTimeout(resolve, 30));

    expect(listView.value).toBe('grouped');
  });

  it('stores the choice in meta.listView and follows it live', async () => {
    const { listView, setListView } = mountListView();

    await setListView('flat');

    expect(await getMeta('listView')).toBe('flat');
    await expect.poll(() => listView.value).toBe('flat');
  });

  it('survives a reload: a new instance reads the stored choice', async () => {
    await mountListView().setListView('flat');
    scope?.stop();

    const reloaded = mountListView();

    await expect.poll(() => reloaded.listView.value).toBe('flat');
  });
});
