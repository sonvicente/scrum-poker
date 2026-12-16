import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/main.ts'],
  format: ['esm'],
  target: 'node20',
  clean: true,
  // shared is consumed as TypeScript source, so it must be bundled in.
  noExternal: ['@scrum-poker/shared'],
});
