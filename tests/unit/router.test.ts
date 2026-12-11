// @vitest-environment happy-dom
import { createMemoryHistory, createRouter } from 'vue-router';
import { describe, expect, it } from 'vitest';

import { routes } from '@/router';

describe('routes', () => {
  it.each([
    { path: '/', name: 'lists', area: 'lists', hideNav: undefined },
    { path: '/lists/x', name: 'list', area: 'lists', hideNav: undefined },
    { path: '/lists/x/shop', name: 'shop', area: 'lists', hideNav: true },
    { path: '/archive', name: 'archive', area: 'lists', hideNav: undefined },
    { path: '/library', name: 'library', area: 'library', hideNav: undefined },
    { path: '/library/x', name: 'section', area: 'library', hideNav: undefined },
    { path: '/import', name: 'import', area: 'import', hideNav: undefined },
    { path: '/settings', name: 'settings', area: 'settings', hideNav: undefined },
    { path: '/nope', name: 'not-found', area: null, hideNav: undefined },
    { path: '/lists/x/y/z', name: 'not-found', area: null, hideNav: undefined },
  ])('$path resolves to $name', ({ path, name, area, hideNav }) => {
    const router = createRouter({ history: createMemoryHistory(), routes });

    const resolved = router.resolve(path);

    expect(resolved.name).toBe(name);
    expect(resolved.meta.area).toBe(area);
    expect(resolved.meta.hideNav).toBe(hideNav);
  });

  it('makes the section a child of the library', () => {
    const router = createRouter({ history: createMemoryHistory(), routes });

    const names = router.resolve('/library/x').matched.map((record) => record.name);

    expect(names).toEqual(['library', 'section']);
  });

  it('lazy-loads every view', () => {
    const records = routes.flatMap((route) => [route, ...(route.children ?? [])]);

    for (const record of records) {
      expect(record.component).toBeTypeOf('function');
    }
  });
});
