import { describe, expect, it } from 'vitest';

import { nameOfApp } from '@/appInfo';

describe('nameOfApp', () => {
  it('is Listo', () => {
    expect(nameOfApp).toBe('Listo');
  });
});
