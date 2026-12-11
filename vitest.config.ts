import { defineConfig, mergeConfig } from 'vitest/config';

import viteConfig from './vite.config.ts';

const domTests = ['tests/unit/components/**/*.test.ts', 'tests/unit/views/**/*.test.ts'];

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      reporters: ['verbose'],
      projects: [
        {
          extends: true,
          test: {
            name: 'unit',
            environment: 'node',
            include: ['tests/unit/**/*.test.ts'],
            exclude: domTests,
            setupFiles: ['tests/unit/setup.ts'],
          },
        },
        {
          extends: true,
          test: {
            name: 'dom',
            environment: 'happy-dom',
            include: domTests,
            setupFiles: ['tests/unit/setup.ts'],
          },
        },
      ],
    },
  }),
);
