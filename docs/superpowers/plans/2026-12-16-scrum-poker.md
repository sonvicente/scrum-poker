# Scrum Poker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sala de scrum poker em tempo real (React + Node/Socket.IO) onde o time vota em segredo, revela e limpa a votação por card, publicada de graça numa VM Oracle Always Free.

**Architecture:** Monorepo npm workspaces (`shared`, `server`, `client`). O servidor segue uma Clean Architecture enxuta (`domain` → `application` → `infrastructure`, casos de uso como funções com portas injetadas, composição manual em `main.ts`). O cliente segue o Bulletproof React (feature-based, fluxo `shared → features → app`, sem importar entre features). O servidor é a autoridade: a cada mudança envia a cada pessoa o estado inteiro da sala já filtrado (`buildRoomView`), então o valor de um voto nunca sai antes da revelação.

**Tech Stack:** Node 22, TypeScript, Socket.IO, Express (só para servir o build e `/healthz`), tsx, tsup, Vitest, Zod, socket.io-client; React 18 + Vite, React Router, Testing Library, ESLint (`eslint-plugin-import`); Tailwind CSS v4 (plugin `@tailwindcss/vite`) + shadcn/ui (Radix, `sonner` para toasts, `lucide-react` para ícones); estado compartilhado do cliente via React Context (sem Redux/Zustand); Playwright (E2E); GitHub Actions (CI).

**Spec:** `docs/superpowers/specs/2026-12-16-scrum-poker-design.md`

## Global Constraints

- Cartas, nesta ordem: `1, 2, 3, 5, 8, 13, 21, ?, ☕`.
- Nome: 1 a 30 caracteres após `trim`. Até 20 pessoas por sala. Nome repetido na mesma sala (sem diferenciar maiúsculas) é recusado, salvo o mesmo `clientId`.
- Reconexão: quem cai mantém vaga e voto por 2 minutos (`GRACE_MS = 120_000`). **Sair** libera na hora.
- Sala sem ninguém conectado é apagada 2 horas depois (`ROOM_TTL_MS = 7_200_000`).
- Código da sala: 6 caracteres do alfabeto `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`.
- Qualquer pessoa revela e reinicia. Voto pode ser trocado até a revelação; depois fica travado até **Nova votação**.
- Média ignora `?` e `☕`. Divergência: menor e maior voto numérico separados por 2 ou mais posições na sequência de cartas.
- Sem banco de dados, sem login, sem integração com Jira. Estado só em memória.
- Interface em português do Brasil.
- Estilo: Tailwind + shadcn/ui. Componentes do shadcn vivem em `client/src/components/ui/`; componentes próprios do domínio (cartas) ficam na feature dona, montados com Tailwind.
- Regras de segurança: o servidor valida tudo; o valor do voto nunca vai a outro navegador antes de `revealed`.
- Todo payload recebido pelo servidor é validado com Zod (`shared/src/schemas.ts`); payload malformado responde `INVALID_PAYLOAD`, não derruba o servidor e não muda estado.
- Estado compartilhado do cliente: React Context em `client/src/stores/`; sem Redux nem Zustand.
- Rótulos fixos da UI (os testes E2E dependem deles): campos `Seu nome` e `Código da sala`; botões `Entrar`, `Criar sala`, `Revelar`, `Nova votação`, `Sair`; cada carta é um botão cujo nome acessível é o valor da carta; textos `votou`, `pensando`, `desconectado`, `Sem voto`, `Votos divergentes` e `Sala não encontrada ou expirada`.
- No cliente: sem arquivos `index.ts` re-exportando dentro de `features/`; uma feature não importa de outra.
- Hospedagem: Oracle Always Free + DuckDNS + Caddy (HTTPS). Reservas: `http://IP`, Render free.

## Review Focus

1. Revelar quando ninguém votou, ou só há `?`/`☕`: média mostra "—", sem `NaN` nem divergência.
2. A mesma pessoa abre uma segunda aba (mesmo `clientId`): continua uma só participante, e fechar uma aba não a marca como desconectada.
3. Código da sala digitado em minúsculas ou com espaços (`" ab3k9z "`) entra na sala certa.
4. Sala inexistente, expirada ou perdida após reinício do servidor: mensagem clara com saída para criar outra sala, nunca tela em branco.
5. Nome só com espaços é recusado; nome com HTML (`<b>x</b>`) aparece como texto puro.

(Cada linha tem o teste no passo da tarefa que é dona do código: itens 1 e 5 nas tarefas 9 e 8, item 2 na tarefa 6, itens 3 e 4 nas tarefas 5 e 8.)

## Estrutura de arquivos

```
scrum-poker/
  package.json  tsconfig.base.json  .nvmrc  .gitignore  README.md
  shared/src/        deck.ts  types.ts  schemas.ts  events.ts  index.ts
  server/src/
    domain/room.ts
    application/ports.ts  room-view.ts  use-cases/*.ts  testing/fakes.ts
    infrastructure/in-memory-room-repository.ts  system-clock.ts
                   random-code-generator.ts  socketio-gateway.ts
    main.ts
  client/src/
    app/  components/ui/  config/  lib/  stores/  hooks/  utils/  types/  testing/
    features/identity/  features/room/  features/voting/
  e2e/               playwright.config.ts  tests/*.spec.ts
  .github/workflows/ci.yml
  deploy/  scrum-poker.service  Caddyfile  duckdns-update.sh  README.md
```

---

### Task 1: Monorepo e pacote `shared`

**Files:**
- Create: `package.json` (workspaces `shared`, `server`, `client`), `tsconfig.base.json`, `.nvmrc` (`22`), `.gitignore`
- Create: `shared/package.json` (nome `@scrum-poker/shared`, `main`/`types` = `src/index.ts`), `shared/tsconfig.json`
- Create: `shared/src/deck.ts`, `shared/src/types.ts`, `shared/src/schemas.ts`, `shared/src/events.ts`, `shared/src/index.ts`
- Test: `shared/src/deck.test.ts`, `shared/src/schemas.test.ts`

**Interfaces:**
- Produces (`shared/src/deck.ts`):
  `export const DECK: readonly ['1','2','3','5','8','13','21','?','☕']`
  `export type Card = (typeof DECK)[number]`
  `export function isCard(value: unknown): value is Card`
- Produces (`types.ts`):
  `ErrorCode = 'ROOM_NOT_FOUND'|'NAME_TAKEN'|'ROOM_FULL'|'INVALID_NAME'|'INVALID_CARD'|'NOT_IN_ROOM'|'VOTES_LOCKED'|'INVALID_PAYLOAD'`
  `Result<T> = { ok: true; data: T } | { ok: false; error: ErrorCode }`
  `ParticipantView = { clientId: string; name: string; connected: boolean; hasVoted: boolean; vote: Card | null }`
  `RoomView = { code: string; revealed: boolean; participants: ParticipantView[]; myVote: Card | null }`
- Produces (`events.ts`):
  `ClientToServerEvents`: `'room:create'(p:{clientId;name}, ack:(r:Result<{code:string}>)=>void)`, `'room:join'(p:{code;clientId;name}, ack:(r:Result<null>)=>void)`, `'vote:cast'(p:{card:Card})`, `'vote:reveal'()`, `'vote:reset'()`, `'room:leave'()`
  `ServerToClientEvents`: `'room:state'(view: RoomView)`, `'room:error'(error: ErrorCode)`
- Produces (`schemas.ts`, Zod):
  `nameSchema = z.string().trim().min(1).max(30)`
  `createPayloadSchema = z.object({ clientId: z.string().min(1).max(64), name: z.string() })`
  `joinPayloadSchema = createPayloadSchema.extend({ code: z.string() })`
  `castPayloadSchema = z.object({ card: z.unknown() })` (a carta em si é validada pelo domínio, que responde `INVALID_CARD`)

- [ ] **Step 1: Create the workspace skeleton** — `npm init` root with `"workspaces": ["shared","server","client"]`, strict `tsconfig.base.json` (`strict`, `noUncheckedIndexedAccess`, `moduleResolution: bundler`), `git init`, `npm i -D typescript vitest -w shared` e `npm i zod -w shared`.
- [ ] **Step 2: Write the failing test** in `shared/src/deck.test.ts`:

```ts
it('DECK is the fixed Fibonacci sequence plus ? and coffee', () => {
  expect([...DECK]).toEqual(['1','2','3','5','8','13','21','?','☕']);
});
it('isCard accepts deck values only', () => {
  expect(isCard('5')).toBe(true);
  expect(isCard('4')).toBe(false);
  expect(isCard(5)).toBe(false);
  expect(isCard(undefined)).toBe(false);
});
```

Em `schemas.test.ts`:

```ts
it('nameSchema trims and enforces 1 to 30 chars', ...)        // '  Ana ' -> 'Ana'; '   ' fails; 31 chars fails; 30 ok
it('createPayloadSchema rejects null, numbers, missing fields and non-string name', ...)
it('joinPayloadSchema requires code as a string', ...)
```

- [ ] **Step 3: Run** `npm test -w shared` — Expected: FAIL (module not found).
- [ ] **Step 4: Implement** `deck.ts` and `schemas.ts` as in Interfaces; write `types.ts`, `events.ts`, and `index.ts` re-exporting all four.
- [ ] **Step 5: Run** `npm test -w shared` — Expected: PASS; `npx tsc -p shared --noEmit` clean.
- [ ] **Step 6: Commit** `git add -A && git commit -m "chore: monorepo scaffold and shared contract"`

---

### Task 2: Domínio: entrar, desconectar, sair

**Files:**
- Create: `server/package.json` (nome `@scrum-poker/server`, deps `@scrum-poker/shared`), `server/tsconfig.json`, `server/vitest.config.ts`
- Create: `server/src/domain/room.ts`
- Test: `server/src/domain/room.test.ts`

**Interfaces:**
- Consumes: `Card`, `ErrorCode`, `nameSchema` from `@scrum-poker/shared`.
- Produces (`domain/room.ts`; imutável, nunca muta o argumento):
  `Participant = { clientId: string; name: string; connected: boolean; vote: Card | null; disconnectedAt: number | null }`
  `Room = { code: string; revealed: boolean; participants: Participant[]; emptySince: number | null }`
  `DomainResult<T> = { ok: true; value: T } | { ok: false; error: ErrorCode }`
  `export const MAX_NAME = 30, MAX_PARTICIPANTS = 20`
  `createRoom(code: string, now: number): Room`
  `join(room: Room, who: { clientId: string; name: string }, now: number): DomainResult<Room>`
  `markDisconnected(room: Room, clientId: string, now: number): Room`
  `leave(room: Room, clientId: string, now: number): Room`
  `hasConnected(room: Room): boolean`
- Invariante: `emptySince` é `now` quando a sala fica sem ninguém conectado e `null` quando alguém está conectado (recalculado em `join`, `markDisconnected`, `leave`).

- [ ] **Step 1: Write the failing tests** (`NOW = 1_000_000`; fábrica `roomWith(...names)` no próprio arquivo):

```ts
it('adds a new participant, connected, no vote', ...)    // join(createRoom('ABC234', NOW), {clientId:'a', name:'Ana'}, NOW)
it('trims the name', ...)                                 // '  Ana ' -> 'Ana'
it('rejects empty or whitespace-only name', ...)          // error 'INVALID_NAME' for '' and '   '
it('rejects a name longer than 30', ...)                  // 31 chars -> 'INVALID_NAME'; 30 chars ok
it('rejects a duplicate name from another clientId, ignoring case', ...) // 'ana' vs 'Ana' -> 'NAME_TAKEN'
it('same clientId rejoining reconnects and keeps the vote', ...) // vote '5', markDisconnected, join -> connected true, vote '5', disconnectedAt null
it('rejects the 21st participant with ROOM_FULL but lets an existing clientId rejoin', ...)
it('markDisconnected sets connected=false and disconnectedAt=now, keeps vote', ...)
it('leave removes the participant and their vote immediately', ...)
it('emptySince is set when the last connected participant disconnects and cleared on rejoin', ...)
```

- [ ] **Step 2: Run** `npm test -w server -- room.test` — Expected: FAIL.
- [ ] **Step 3: Implement** the functions and constants in `domain/room.ts` (o nome é validado e normalizado com `nameSchema`; falha vira `INVALID_NAME`); helper privado `withEmptiness(room, now)` aplica a invariante de `emptySince`.
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** `git add server && git commit -m "feat(domain): room join, disconnect and leave rules"`

---

### Task 3: Domínio: votar, revelar, reiniciar, expiração

**Files:**
- Modify: `server/src/domain/room.ts`
- Test: `server/src/domain/room.test.ts`

**Interfaces:**
- Consumes: tipos e funções da Task 2; `isCard` do `shared`.
- Produces:
  `export const GRACE_MS = 120_000, ROOM_TTL_MS = 7_200_000`
  `castVote(room: Room, clientId: string, card: unknown, now: number): DomainResult<Room>` (`NOT_IN_ROOM` se a pessoa não está na sala, `INVALID_CARD` se `!isCard`, `VOTES_LOCKED` se `revealed`; voto pode ser trocado antes da revelação)
  `reveal(room: Room): Room` (`revealed = true`, sem exigir que todos tenham votado)
  `reset(room: Room): Room` (`revealed = false`, todos os votos `null`)
  `removeExpiredParticipants(room: Room, now: number): Room` (remove quem está desconectado há `>= GRACE_MS`; recalcula `emptySince`)
  `isRoomExpired(room: Room, now: number): boolean` (`emptySince !== null && now - emptySince >= ROOM_TTL_MS`)

- [ ] **Step 1: Write the failing tests:**

```ts
it('records and changes a vote before reveal', ...)
it('rejects a card outside the deck with INVALID_CARD and leaves the room unchanged', ...) // '4', 5, null, {}
it('rejects a vote from someone not in the room with NOT_IN_ROOM', ...)
it('rejects votes after reveal with VOTES_LOCKED', ...)
it('reveal works even if not everyone voted', ...)
it('reset clears every vote and unlocks voting', ...)
it('removes participants disconnected for 120000 ms but not for 119999 ms', ...)
it('keeps connected participants regardless of age', ...)
it('room is expired exactly at 7200000 ms after emptySince, not before, never while someone is connected', ...)
```

- [ ] **Step 2: Run** `npm test -w server -- room.test` — Expected: FAIL on the new tests.
- [ ] **Step 3: Implement** the five functions; `castVote` valida na ordem `NOT_IN_ROOM`, `VOTES_LOCKED`, `INVALID_CARD` (anotar a ordem num comentário curto, já que os testes a fixam).
- [ ] **Step 4: Run** the same command — Expected: all PASS.
- [ ] **Step 5: Commit** `git commit -am "feat(domain): voting, reveal, reset and expiry"`

---

### Task 4: Portas e visão da sala (voto secreto)

**Files:**
- Create: `server/src/application/ports.ts`, `server/src/application/room-view.ts`
- Test: `server/src/application/room-view.test.ts`

**Interfaces:**
- Consumes: `Room` (Task 2), `RoomView`, `Card` (shared).
- Produces (`ports.ts`):
  `interface RoomRepository { get(code: string): Room | undefined; save(room: Room): void; delete(code: string): void; all(): Room[] }`
  `interface Clock { now(): number }`
  `interface CodeGenerator { next(): string }`
  `interface Notifier { roomChanged(room: Room): void }`
  `type Deps = { rooms: RoomRepository; clock: Clock; codes: CodeGenerator; notifier: Notifier }`
- Produces (`room-view.ts`): `buildRoomView(room: Room, viewerId: string): RoomView`

- [ ] **Step 1: Write the failing tests** — este é o teste do anti-objetivo "voto visível antes da revelação":

```ts
it('before reveal: other participants have vote null and hasVoted true', ...)
it('before reveal: myVote is the viewer own card, others never appear anywhere in the object', () => {
  const json = JSON.stringify(buildRoomView(roomWithVotes({ a: '8', b: '13' }), 'a'));
  expect(json).not.toContain('13');
});
it('after reveal: every vote is exposed and myVote still matches', ...)
it('viewer not in the room gets myVote null', ...)
it('exposes connected flag and keeps participant order', ...)
```

- [ ] **Step 2: Run** `npm test -w server -- room-view` — Expected: FAIL.
- [ ] **Step 3: Implement** `buildRoomView` (monta os `ParticipantView`; só preenche `vote` dos outros quando `room.revealed`) e as interfaces em `ports.ts`.
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** `git add server && git commit -m "feat(application): ports and secret-preserving room view"`

---

### Task 5: Casos de uso, repositório em memória e infraestrutura simples

**Files:**
- Create: `server/src/application/use-cases/{create-room,join-room,cast-vote,reveal-votes,reset-votes,leave-room,disconnect-participant,sweep}.ts`
- Create: `server/src/application/testing/fakes.ts` (FakeClock com `advance(ms)`, SequenceCodeGenerator, SpyNotifier que registra as salas notificadas)
- Create: `server/src/infrastructure/{in-memory-room-repository,system-clock,random-code-generator}.ts`
- Test: `server/src/application/use-cases/use-cases.test.ts`, `server/src/infrastructure/random-code-generator.test.ts`

**Interfaces:**
- Consumes: `Deps` (Task 4), funções de domínio (Tasks 2-3), `Result<T>` (shared).
- Produces (todas `(deps: Deps, input) => Result<...>`, salvam e chamam `notifier.roomChanged` quando algo muda):
  `createRoom(deps, { clientId, name }): Result<{ code: string }>` (tenta novo código se houver colisão)
  `joinRoom(deps, { code, clientId, name }): Result<null>` — normaliza `code` com `trim().toUpperCase()`; `ROOM_NOT_FOUND` se não existir
  `castVote(deps, { code, clientId, card: unknown }): Result<null>`
  `revealVotes(deps, { code }): Result<null>`, `resetVotes(deps, { code }): Result<null>`
  `leaveRoom(deps, { code, clientId }): void`, `disconnectParticipant(deps, { code, clientId }): void`
  `sweep(deps): void` — remove participantes expirados, apaga salas expiradas, notifica as salas que mudaram
  `new InMemoryRoomRepository()`, `new SystemClock()`, `new RandomCodeGenerator()` (6 chars do alfabeto sem ambíguos)

- [ ] **Step 1: Write the failing tests:**

```ts
it('createRoom returns a code, saves the room with the creator, and notifies once', ...)
it('createRoom retries when the generated code already exists', ...)   // SequenceCodeGenerator ['AAAAAA','AAAAAA','BBBBBB']
it('joinRoom normalizes " ab3k9z " to AB3K9Z', ...)                      // Review Focus 3
it('joinRoom on an unknown code returns ROOM_NOT_FOUND and notifies nobody', ...)  // Review Focus 4
it('castVote propagates domain errors (VOTES_LOCKED) without saving', ...)
it('revealVotes then resetVotes round-trips and notifies after each', ...)
it('sweep removes a participant after advance(120000) and notifies the room', ...)
it('sweep deletes a room after advance(7200000) with nobody connected', ...)
it('sweep keeps a room that has a connected participant', ...)
it('RandomCodeGenerator yields 6 chars from the allowed alphabet, no 0 O 1 I L', ...)
```

- [ ] **Step 2: Run** `npm test -w server` — Expected: FAIL.
- [ ] **Step 3: Implement** use cases (um arquivo por caso de uso, funções simples) and the three infrastructure classes.
- [ ] **Step 4: Run** `npm test -w server` — Expected: all PASS.
- [ ] **Step 5: Commit** `git commit -am "feat(application): use cases and in-memory infrastructure"`

---

### Task 6: Gateway Socket.IO, `main.ts` e teste de integração

**Files:**
- Create: `server/src/infrastructure/socketio-gateway.ts`, `server/src/main.ts`
- Modify: `server/package.json` (scripts `dev` = `tsx watch src/main.ts`, `build` = `tsup src/main.ts --noExternal @scrum-poker/shared`, `start`)
- Test: `server/src/infrastructure/socketio-gateway.integration.test.ts`

**Interfaces:**
- Consumes: casos de uso (Task 5), `buildRoomView` (Task 4), `ClientToServerEvents`/`ServerToClientEvents` (Task 1).
- Produces:
  `class SocketIoNotifier implements Notifier` — `constructor(io: Server<...>)`; `roomChanged(room)` envia `room:state` a cada socket da Socket.IO room `room.code` com `buildRoomView(room, socket.data.clientId)`
  `registerHandlers(io: Server<...>, deps: Deps): void` — guarda `socket.data = { code, clientId }` após criar/entrar; entrar na Socket.IO room `code`; valida cada payload com os esquemas de `shared/src/schemas.ts` (inválido: `INVALID_PAYLOAD`, via ack ou `room:error`, sem mudar estado); `vote:*` sem estar na sala responde `room:error` `NOT_IN_ROOM`; erros de `vote:cast` vão por `room:error`; ao `disconnect` chama `disconnectParticipant` **só se nenhum outro socket da sala tem o mesmo `clientId`**
  `main.ts`: Express serve `client/dist` (se existir) e `GET /healthz` → `200 ok`; porta de `PORT` (padrão 3001); `setInterval(() => sweep(deps), 15_000)`

- [ ] **Step 1: Write the failing integration test** (sobe `main`-like server numa porta livre com `SystemClock` e dois `socket.io-client`):

```ts
it('creator gets a code; second client joins; both receive room:state', ...)
it('SECRECY: before reveal, B never receives A vote value on the wire', async () => {
  // A votes '13'; collect every room:state B received; JSON of all must not contain '13'
  // after vote:reveal, B receives vote '13' for A
});
it('rejects an invalid card sent raw: room:error INVALID_CARD, state unchanged', ...)
it('vote:cast before joining yields room:error NOT_IN_ROOM', ...)
it('malformed payloads (null, a number, missing fields, wrong types) get INVALID_PAYLOAD and the server keeps serving other clients', ...)
it('SECOND TAB: same clientId on two sockets; closing one keeps connected=true', ...)    // Review Focus 2
it('closing the only socket marks the participant connected=false for others; rejoin restores the vote', ...)
it('room:leave removes the participant for everyone', ...)
```

- [ ] **Step 2: Run** `npm test -w server -- integration` — Expected: FAIL.
- [ ] **Step 3: Implement** `SocketIoNotifier`, `registerHandlers` and `main.ts` (composição manual de `Deps`). Estados de ack: `{ ok: true, data }` / `{ ok: false, error }`.
- [ ] **Step 4: Run** `npm test -w server` — Expected: PASS. Then `npm run build -w server && node server/dist/main.js` and `curl localhost:3001/healthz` — Expected: `ok`.
- [ ] **Step 5: Commit** `git add server && git commit -m "feat(server): socket.io gateway and runnable server"`

---

### Task 7: Cliente: esqueleto Bulletproof, `lib/socket`, identidade, ESLint

**Files:**
- Create: `client/` via Vite React-TS; `client/package.json` (deps `react-router-dom`, `socket.io-client`, `@scrum-poker/shared`, `tailwindcss`, `@tailwindcss/vite`, `sonner`, `lucide-react`; dev `vitest`, `@testing-library/react`, `@testing-library/user-event`, `jsdom`, `eslint-plugin-import`)
- Create: `client/components.json` e alias `@/` → `client/src` (`vite.config.ts` e `tsconfig`), via `npx shadcn@latest init`; adicionar com `npx shadcn@latest add button input card sonner` → `client/src/components/ui/*`, `client/src/index.css` (`@import "tailwindcss"`)
- Create: `client/vite.config.ts` (proxy `/socket.io` → `http://localhost:3001`, `ws: true`), `client/.eslintrc` com `import/no-restricted-paths`
- Create: `client/src/{app,components/ui,config,lib,hooks,utils,types,testing}/`, `client/src/lib/socket.ts`, `client/src/config/env.ts`
- Create: `client/src/features/identity/{hooks/useIdentity.ts,components/NameForm.tsx}`, `client/src/app/{index.tsx,provider.tsx,router.tsx}`
- Test: `client/src/features/identity/hooks/useIdentity.test.tsx`, `client/src/features/identity/components/NameForm.test.tsx`

**Interfaces:**
- Consumes: `ClientToServerEvents`, `ServerToClientEvents` (shared).
- Produces:
  `lib/socket.ts`: `export const socket: Socket<ServerToClientEvents, ClientToServerEvents>` com `autoConnect: false`, URL de `config/env.ts` (padrão: mesma origem)
  `useIdentity(): { identity: { clientId: string; name: string } | null; setName(name: string): void }` — `clientId` é `crypto.randomUUID()` gerado uma vez e guardado em `localStorage`; nome também
  `NameForm({ onSubmit }: { onSubmit: (name: string) => void })` (usa `Input`, `Button` e `Card` de `components/ui`; valida com `nameSchema` do shared); `<Toaster />` montado em `app/provider.tsx`
- Regras ESLint: `components/lib/hooks/utils/types` não importam de `features`, `stores` nem `app`; `stores` importa só da camada compartilhada (`lib`, `components`, `hooks`, `utils`, `types`) e nunca de `features` nem `app`; `features` não importa de `app` nem de outra feature; erro se alguma regra for quebrada.

- [ ] **Step 1: Write the failing tests:**

```ts
it('useIdentity generates a clientId once and reuses it after remount', ...)
it('useIdentity persists the name across mounts', ...)
it('NameForm blocks whitespace-only name and shows "Digite seu nome"', ...)       // Review Focus 5
it('NameForm trims and submits; input maxLength is 30', ...)
```

- [ ] **Step 2: Run** `npm test -w client` — Expected: FAIL.
- [ ] **Step 3: Implement** o esqueleto, a configuração de Tailwind/shadcn e os dois itens da feature `identity`. Router com duas rotas: `/` (Landing, placeholder) e `/sala/:code` (Room, placeholder); `app/provider.tsx` envolve `BrowserRouter`.
- [ ] **Step 4: Run** `npm test -w client && npm run lint -w client` — Expected: PASS. Prova das regras: criar temporariamente um import `features/room` dentro de `features/identity` e confirmar que o ESLint falha; remover.
- [ ] **Step 5: Commit** `git add client && git commit -m "feat(client): bulletproof skeleton and identity feature"`

---

### Task 8: Feature `room`: conexão, entrar/criar, participantes, rota

**Files:**
- Create: `client/src/stores/room.tsx` (React Context da sala), `client/src/features/room/{api/createRoom.ts,components/JoinForm.tsx,components/ParticipantList.tsx}`
- Modify: `client/src/app/router.tsx`; Create: `client/src/app/routes/{landing.tsx,room.tsx}`
- Test: `client/src/stores/room.test.tsx`, `client/src/features/room/components/{JoinForm,ParticipantList}.test.tsx`

**Interfaces:**
- Consumes: `socket` (Task 7), `RoomView`, `Result`, `ErrorCode` (shared), `useIdentity`.
- Produces:
  `createRoom(identity: { clientId: string; name: string }): Promise<Result<{ code: string }>>` (emite `room:create` com ack)
  `RoomProvider({ code, identity, children }: { code: string; identity: { clientId: string; name: string }; children: ReactNode })` e `useRoomState(): { status: 'connecting' | 'joined' | 'error'; view: RoomView | null; error: ErrorCode | null; leave(): void }` em `stores/room.tsx`. O provider conecta o socket, emite `room:join`, guarda cada `room:state`, **reemite `room:join` a cada evento `connect`** (reconexão) e desconecta ao desmontar; `useRoomState` lança erro fora de um `RoomProvider`
  `JoinForm({ onJoin, onCreate }: { onJoin(code: string): void; onCreate(): void })` — usa `Input` e `Button`; normaliza o código com `trim().toUpperCase()`
  `ParticipantList({ participants, revealed }: { participants: ParticipantView[]; revealed: boolean })` — usa `Card` do shadcn; mostra nome (como texto puro), "votou", "pensando", "desconectado" e o valor da carta quando `revealed`
  Rota `/sala/:code` (`app/routes/room.tsx`): sem identidade mostra `NameForm`; com identidade envolve a página em `RoomProvider` e compõe `ParticipantList` (a votação entra na Task 9); `error` `ROOM_NOT_FOUND` mostra "Sala não encontrada ou expirada" com botão "Criar nova sala"; `NAME_TAKEN` pede outro nome; erros transitórios (`room:error`) aparecem como toast (`sonner`)
  Landing (`app/routes/landing.tsx`): `NameForm` → `JoinForm`; "Criar sala" chama `createRoom` e navega para `/sala/:code`

- [ ] **Step 1: Write the failing tests** (socket falso injetado via `vi.mock('@/lib/socket')`):

```ts
it('RoomProvider emits room:join on connect and useRoomState exposes the received state', ...)
it('useRoomState throws outside a RoomProvider', ...)
it('RoomProvider re-emits room:join when the socket reconnects', ...)
it('RoomProvider reports error ROOM_NOT_FOUND from the join ack', ...)         // Review Focus 4
it('JoinForm sends " ab3k9z " as AB3K9Z', ...)                            // Review Focus 3
it('ParticipantList renders <b>x</b> as literal text, not bold', ...)     // Review Focus 5
it('ParticipantList shows only "votou" before reveal and the card after', ...)
it('room route shows "Sala não encontrada ou expirada" with a Criar nova sala button', ...)
```

- [ ] **Step 2: Run** `npm test -w client` — Expected: FAIL.
- [ ] **Step 3: Implement** the feature, the two routes and the router wiring.
- [ ] **Step 4: Run** `npm test -w client && npm run lint -w client` — Expected: PASS. Verificação manual: `npm run dev -w server` e `npm run dev -w client`; abrir duas abas, criar sala numa e entrar na outra pelo código; ambos os nomes aparecem nas duas telas.
- [ ] **Step 5: Commit** `git add client && git commit -m "feat(client): room feature, landing and room routes"`

---

### Task 9: Feature `voting`: baralho, controles, resultado

**Files:**
- Create: `client/src/features/voting/{utils/stats.ts,hooks/useVotingActions.ts,components/Deck.tsx,components/Controls.tsx,components/Result.tsx}`
- Modify: `client/src/app/routes/room.tsx` (lê o estado com `useRoomState` e compõe `ParticipantList` e os componentes de votação, passando-lhes o estado por props; as features continuam sem importar uma da outra)
- Test: `client/src/features/voting/utils/stats.test.ts`, `client/src/features/voting/components/{Deck,Result,Controls}.test.tsx`

**Interfaces:**
- Consumes: `socket` (lib), `DECK`, `Card`, `ParticipantView` (shared). `useRoomState` de `stores/room`. Nada de `features/room`.
- Produces:
  `computeStats(votes: Card[]): { average: number | null; divergent: boolean }` — só cartas numéricas entram; `average` arredondada a 1 casa; `divergent` quando os índices em `DECK` do menor e do maior voto numérico diferem em `>= 2`; sem votos numéricos: `{ average: null, divergent: false }`
  `useVotingActions(): { cast(card: Card): void; reveal(): void; reset(): void }` (emite `vote:cast` / `vote:reveal` / `vote:reset`)
  `Deck({ selected, disabled, onSelect }: { selected: Card | null; disabled: boolean; onSelect(card: Card): void })` — 9 botões; `disabled` quando `revealed`. As cartas são um componente próprio (`<button>` estilizado com Tailwind, com `aria-pressed`), não um `Button` do shadcn, para ter identidade visual; `Controls` usa `Button` do shadcn
  `Controls({ revealed, onReveal, onReset })`
  `Result({ participants }: { participants: ParticipantView[] })` — média ("—" quando `null`), aviso "Votos divergentes — conversem" quando `divergent`, "Sem voto" para quem não votou

- [ ] **Step 1: Write the failing tests:**

```ts
it('stats: [3,5,8] -> average 5.3, divergent true (3 and 8 are 2 positions apart)', ...)
it('stats: [5,8] -> adjacent, divergent false', ...)
it('stats: [] -> average null, divergent false', ...)                       // Review Focus 1
it('stats: ["?","☕"] -> average null, divergent false, no NaN', ...)       // Review Focus 1
it('stats ignores ? and coffee when mixed with numbers', ...)
it('Deck renders the 9 cards in order and marks the selected one', ...)
it('Deck disabled blocks clicks', ...)
it('Result shows "—" and no divergence warning when nobody voted numerically', ...)
it('Result shows "Sem voto" for participants who did not vote', ...)
it('Controls: clicking Revelar and Nova votação calls the handlers', ...)
```

- [ ] **Step 2: Run** `npm test -w client` — Expected: FAIL.
- [ ] **Step 3: Implement** the feature and compose it in `app/routes/room.tsx`: `Deck` e `Controls` sempre visíveis, `Result` só após `view.revealed`.
- [ ] **Step 4: Run** `npm test -w client && npm run lint -w client` — Expected: PASS. Verificação manual com 3 abas: votar, ver "votou" sem valor, revelar, ver média/divergência, "Nova votação" limpa tudo; derrubar o servidor e subir de novo mostra a mensagem de sala não encontrada.
- [ ] **Step 5: Commit** `git add client && git commit -m "feat(client): voting feature with stats"`

---

### Task 10: Testes E2E com Playwright

**Files:**
- Create: `e2e/package.json` (workspace `e2e`; dev `@playwright/test`), `e2e/playwright.config.ts`, `e2e/tests/voting-flow.spec.ts`, `e2e/tests/resilience.spec.ts`
- Modify: `package.json` raiz (workspaces inclui `e2e`; script `test:e2e` = `playwright test -c e2e`)

**Interfaces:**
- Consumes: build de produção (`npm run build`); os rótulos fixos da UI listados nas Global Constraints.
- Produces: script `npm run test:e2e`, usado pelo CI (Task 11). `playwright.config.ts` usa `webServer: { command: 'node server/dist/main.js', env: { PORT: '4010' }, url: 'http://localhost:4010/healthz' }` e `baseURL: 'http://localhost:4010'`.

- [ ] **Step 1: Write the failing tests** (cada pessoa é um `browser.newContext()` separado, ou seja, outro `localStorage` e outro `clientId`):

```ts
test('three people vote in secret, reveal and reset', async ({ browser }) => {
  // A creates a room, reads the code from the URL; B and C join through "Código da sala" + "Entrar"
  // C records every websocket frame received (page.on('websocket', ws => ws.on('framereceived', ...)))
  // A picks 13, B picks 5; C sees "votou" twice and no card values on screen
  // SECRECY: no frame C received matches /"vote":"13"/ or /"vote":"5"/ before reveal
  // A clicks "Revelar": all three see 13 and 5 and the text "Votos divergentes"
  // B clicks "Nova votação": nobody sees a card value or "votou"
});
test('picking a card after reveal is blocked', ...)           // cartas desabilitadas após "Revelar"
```

```ts
test('reload keeps the seat and the vote', ...)               // B votes, B reloads: A still sees B "votou"; B card still selected
test('same person in two tabs is one participant', ...)       // mesmo contexto, duas abas: A vê um único nome; fechar uma aba mantém sem "desconectado"
test('unknown room shows the friendly message', ...)          // /sala/ZZZZZZ com nome salvo -> "Sala não encontrada ou expirada" e botão "Criar nova sala"
test('lowercase code with spaces joins the room', ...)        // " ab3k9z " em "Código da sala"
```

- [ ] **Step 2: Run** `npm run build && npm run test:e2e` — Expected: FAIL (workspace/config ausentes).
- [ ] **Step 3: Implement** `e2e/package.json`, `playwright.config.ts` (somente Chromium, `retries: 0`, `trace: 'retain-on-failure'`) e ajuste qualquer rótulo da UI que não bata com as Global Constraints. Baixar o navegador com `npx playwright install chromium`.
- [ ] **Step 4: Run** `npm run test:e2e` — Expected: todos PASS.
- [ ] **Step 5: Commit** `git add -A && git commit -m "test(e2e): playwright flows for voting, secrecy and resilience"`

---

### Task 11: GitHub Actions (CI)

**Files:**
- Create: `.github/workflows/ci.yml`
- Modify: `package.json` raiz e de cada workspace (scripts `lint`, `typecheck`, `test`; na raiz, `npm run <x> --workspaces --if-present`)

**Interfaces:**
- Consumes: scripts `lint`, `typecheck`, `test`, `build`, `test:e2e`.
- Produces: workflow disparado em `push` e `pull_request`, com dois jobs: `check` (checkout, `actions/setup-node` com `node-version-file: .nvmrc` e cache npm, `npm ci`, `lint`, `typecheck`, `test`, `build`) e `e2e` (mesmo setup, `npm run build`, `npx playwright install --with-deps chromium`, `npm run test:e2e`, e envio de `e2e/playwright-report` como artefato quando falhar).

- [ ] **Step 1: Write the workflow** `ci.yml` como descrito, e os scripts `typecheck` (`tsc --noEmit`) em `shared`, `server` e `client`.
- [ ] **Step 2: Run the same sequence locally** — `npm ci && npm run lint && npm run typecheck && npm test && npm run build && npm run test:e2e` — Expected: tudo passa.
- [ ] **Step 3: Validate the YAML** — `python3 -I -c "import yaml; yaml.safe_load(open('.github/workflows/ci.yml'))"` — Expected: sem erro (se `pyyaml` faltar, ler o arquivo com atenção à indentação).
- [ ] **Step 4: Commit** `git add -A && git commit -m "ci: github actions for lint, typecheck, tests, build and e2e"`. A primeira execução real acontece depois que o repositório for enviado ao GitHub; registrar isso no relatório final em vez de afirmar que o CI passou.

---

### Task 12: Publicação (Oracle + DuckDNS + Caddy), build de produção e README

**Files:**
- Create: `deploy/scrum-poker.service` (systemd, `ExecStart=/usr/bin/node /opt/scrum-poker/server/dist/main.js`, `Restart=always`, `PORT=3001`), `deploy/Caddyfile` (proxy reverso para `localhost:3001`, domínio `SEU.duckdns.org`), `deploy/duckdns-update.sh` (usa `DUCKDNS_TOKEN`, roda por cron a cada 5 min), `deploy/README.md`, `README.md`, `docs/images/` (capturas de tela)
- Modify: `package.json` raiz (script `build` = build de `client` e `server`)

**Interfaces:**
- Consumes: `server/dist/main.js` (Task 6) serve `client/dist` (Task 7) e `/healthz`.

- [ ] **Step 1: Write the failing check** — script `scripts/smoke.sh` (ou comando no README): `npm run build && PORT=4000 node server/dist/main.js & curl -sf localhost:4000/healthz && curl -sf localhost:4000/ | grep -q "<div id=\"root\""`.
- [ ] **Step 2: Run** the smoke check before the root `build` script exists — Expected: FAIL.
- [ ] **Step 3: Implement** root `build` and the deploy files. `deploy/README.md` cobre, em ordem: criar VM Ubuntu Always Free e reservar o IP público; abrir 80/443 na lista de segurança **e** no firewall do sistema (`iptables`/`netfilter-persistent` nas imagens da Oracle); instalar Node 22; copiar o build para `/opt/scrum-poker`; habilitar o serviço; criar o domínio no DuckDNS e agendar `duckdns-update.sh`; instalar o Caddy; reservas `http://IP` e Render free; riscos (verificação por cartão, falta de capacidade na região, máquinas ociosas recolhidas). `README.md` raiz, completo e em português: o que é e por que existe; capturas de tela (tiradas no fim, com 2-3 abas); fluxo da reunião; como o voto secreto funciona (o servidor nunca envia o valor antes de `revealed`, `buildRoomView`); arquitetura (Clean Architecture enxuta no servidor, Bulletproof no cliente, árvore de pastas e regra de dependência); contrato de eventos do websocket (tabela com os eventos de `shared/src/events.ts`); stack e o porquê de cada escolha; decisões e alternativas descartadas (Supabase/Firebase, Next.js, Render, Fly.io, Cloudflare Tunnel); como rodar em desenvolvimento (`npm run dev -w server`, `npm run dev -w client`), testar (unitários, integração e E2E), fazer build e o fluxo de CI; link para `deploy/README.md`; limitações conhecidas (estado em memória, sem login) e próximos passos (histórico, timer, integração com Jira).
- [ ] **Step 4: Run** the smoke check — Expected: ambos os `curl` retornam sucesso. A publicação real na Oracle é manual e fica fora do que o agente consegue verificar; deixar a checklist no `deploy/README.md`.
- [ ] **Step 5: Commit** `git add -A && git commit -m "chore: production build, deploy files and README"`
