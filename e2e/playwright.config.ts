import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: 'http://localhost:4010', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // The Cloudflare Vite plugin runs the Worker, the Durable Object and the client together.
    command: 'npx cf dev -- --port 4010 --host localhost --strictPort',
    cwd: '../client',
    url: 'http://localhost:4010/healthz',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
