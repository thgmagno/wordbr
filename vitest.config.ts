import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'unit', globals: true, include: ['src/**/*.spec.ts'] } },
      {
        test: {
          name: 'e2e',
          globals: true,
          include: ['test/**/*.e2e-spec.ts'],
          globalSetup: 'test/preparar-banco.ts',
        },
      },
    ],
  },
});
