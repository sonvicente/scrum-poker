import { existsSync } from 'node:fs';
import { createServer, type Server as HttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from 'socket.io';
import { MAX_PAYLOAD_BYTES } from './application/limits';
import type { Deps } from './application/ports';
import { sweep } from './application/use-cases/sweep';
import { InMemoryRoomRepository } from './infrastructure/in-memory-room-repository';
import { RandomCodeGenerator } from './infrastructure/random-code-generator';
import { registerHandlers, SocketIoNotifier, type GatewayServer } from './infrastructure/socketio-gateway';
import { SystemClock } from './infrastructure/system-clock';

export type RunningServer = {
  port: number;
  deps: Deps;
  httpServer: HttpServer;
  close(): Promise<void>;
};

export type StartOptions = {
  port: number;
  sweepEveryMs?: number;
  clientDist?: string;
};

const DEFAULT_CLIENT_DIST = fileURLToPath(new URL('../../client/dist', import.meta.url));

// Composition root: wires infrastructure into the application layer by hand.
export async function startServer(options: StartOptions): Promise<RunningServer> {
  const app = express();
  app.get('/healthz', (_req, res) => {
    res.type('text/plain').send('ok');
  });

  const clientDist = options.clientDist ?? DEFAULT_CLIENT_DIST;
  if (existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.use((_req, res) => {
      res.sendFile('index.html', { root: clientDist });
    });
  }

  const httpServer = createServer(app);
  const io: GatewayServer = new Server(httpServer, { maxHttpBufferSize: MAX_PAYLOAD_BYTES });
  const deps: Deps = {
    rooms: new InMemoryRoomRepository(),
    clock: new SystemClock(),
    codes: new RandomCodeGenerator(),
    notifier: new SocketIoNotifier(io),
  };
  registerHandlers(io, deps);

  const timer = options.sweepEveryMs ? setInterval(() => sweep(deps), options.sweepEveryMs) : undefined;

  await new Promise<void>((resolve) => httpServer.listen(options.port, resolve));
  const address = httpServer.address();
  const port = typeof address === 'object' && address ? address.port : options.port;

  return {
    port,
    deps,
    httpServer,
    close: async () => {
      if (timer) clearInterval(timer);
      await io.close();
    },
  };
}
