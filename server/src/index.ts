import { RandomCodeGenerator } from './infrastructure/random-code-generator';

export { RoomObject } from './infrastructure/room-durable-object';

const CODE_PATTERN = /^[A-Z0-9]{4,12}$/;
const codes = new RandomCodeGenerator();

export default {
  async fetch(request, _env, ctx): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/healthz') return new Response('ok');

    const match = /^\/ws\/([A-Za-z0-9]+)$/.exec(url.pathname);
    if (!match?.[1]) return new Response('Not found', { status: 404 });

    // Browsers send Origin on websocket handshakes: refuse pages from other sites.
    const origin = request.headers.get('Origin');
    if (origin && new URL(origin).host !== url.host) return new Response('Forbidden', { status: 403 });

    const raw = match[1].toUpperCase();
    const code = raw === 'NEW' ? codes.next() : raw;
    if (!CODE_PATTERN.test(code)) return new Response('Not found', { status: 404 });

    const target = new URL(request.url);
    target.pathname = `/ws/${code}`;
    return ctx.exports.RoomObject.getByName(code).fetch(new Request(target, request));
  },
} satisfies ExportedHandler;
