import {defineConfig} from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    passWithNoTests: true,
    env: {
      DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
      ADMIN_TOKEN: 'test-admin-token-16chars',
      NODE_ENV: 'test',
      REDIS_URL: 'redis://localhost:6379',
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/**'],
    },
  },
});
