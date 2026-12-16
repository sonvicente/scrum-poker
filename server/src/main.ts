import { startServer } from './server';

const port = Number(process.env.PORT ?? 3001);

startServer({ port, sweepEveryMs: 15_000 }).then(() => {
  console.log(`scrum-poker server listening on :${port}`);
});
