// Types for ctx.exports. `cf dev` and `cf build` also generate these into client/.cloudflare/types,
// but the server workspace is type-checked on its own, so the Durable Object export is declared here.
declare namespace Cloudflare {
  interface Exports {
    RoomObject: DurableObjectNamespace<import('./infrastructure/room-durable-object').RoomObject>;
  }
}
