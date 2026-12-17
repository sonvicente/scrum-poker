import { defineConfig, exports } from 'cf/config';
import * as entrypoint from '../server/src/index.ts' with { type: 'cf-worker' };

export default defineConfig({
  worker: {
    name: 'scrum-poker',
    entrypoint,
    compatibilityDate: '2026-12-01',
    // nodejs_compat: room-view hashes ids with node:crypto. ctx.exports.RoomObject needs no flag on this date.
    compatibilityFlags: ['nodejs_compat'],
    assets: {
      notFoundHandling: 'single-page-application',
      // Websocket upgrades and the health check hit the Worker; everything else is a static asset.
      runWorkerFirst: ['/ws/*', '/healthz'],
    },
    // Logs and traces of each request, visible in the dashboard (Workers & Pages > scrum-poker > Observability).
    observability: { enabled: true },
    exports: {
      RoomObject: exports.durableObject({ storage: 'sqlite' }),
    },
  },
});
