# Scrum Poker

Sala de *planning poker* em tempo real para estimar as tasks da sprint. O time entra por um link, cada pessoa vota **em segredo**, alguém revela todos os votos de uma vez e a rodada recomeça para o próximo card. Sem cadastro, sem integração: o Jira fica aberto ao lado.

![CI](https://github.com/sonvicente/scrum-poker/actions/workflows/ci.yml/badge.svg)

| Entrada | Votando | Revelado |
|---|---|---|
| ![Entrada](docs/images/01-entrada.png) | ![Votando](docs/images/02-votando.png) | ![Revelado](docs/images/03-revelado.png) |

## Por que existe

O time é remoto e usa o Jira para listar as tasks. Faltava um lugar simples para estimar em conjunto: abrir uma sala, votar, revelar e conversar quando os votos divergem. O projeto também serve de estudo e de portfólio, então o código de tempo real e a arquitetura foram cuidados. Roda na Cloudflare: um Worker que serve o app e uma sala por Durable Object.

## Fluxo da reunião

1. Alguém cria uma sala e manda o link no chat. Cada pessoa digita seu nome (fica salvo no navegador) e entra.
2. Cada pessoa escolhe uma carta. Os outros veem só **votou** ou **pensando**.
3. Qualquer pessoa clica **Revelar**. Todas as cartas viram ao mesmo tempo, com média e aviso quando os votos divergem.
4. Qualquer pessoa clica **Nova votação**. As cartas somem e o ciclo recomeça.

Cartas: `1, 2, 3, 5, 8, 13, 21, ?, ☕`. A média ignora `?` e `☕`. Há divergência quando o menor e o maior voto numérico estão separados por 2 ou mais posições na sequência.

## Como o voto secreto funciona

O servidor é a autoridade. A cada mudança ele envia a **cada pessoa** o estado da sala já filtrado por `buildRoomView` (`server/src/application/room-view.ts`):

- antes da revelação, o valor do voto dos outros **nunca sai do servidor**; só chega `hasVoted: true`;
- o seu próprio voto chega apenas em `myVote`;
- depois da revelação, todos os valores são enviados.
- o identificador secreto de cada pessoa (`clientId`) **também nunca é enviado a ninguém**: quem conhece o `clientId` de alguém consegue agir como essa pessoa, então os outros recebem apenas um `id` público derivado por hash e a flag `isMe`.

Não é uma regra de tela escondendo dados: abrir as ferramentas do navegador não revela nada. Isso é testado em três níveis: unitário (`room-view.test.ts`), integração pela rede (`socketio-gateway.integration.test.ts`) e E2E com Playwright, que captura os frames do websocket e confere que o valor não apareceu.

## Arquitetura

Monorepo com npm workspaces: `shared` (contrato), `server`, `client` e `e2e`. Em produção é **um Worker só** na Cloudflare: o cliente React vai como arquivos estáticos e o código em `server/` roda como Worker, com **um Durable Object por sala**.

```
scrum-poker/
  shared/src/          tipos das mensagens, cartas e esquemas Zod (contrato único)
  server/src/
    domain/            regras da sala, puras e sem dependências (room.ts)
    application/       casos de uso, portas e a visão por pessoa (room-view.ts)
    infrastructure/    Durable Object da sala, repositório em storage, relógio, gerador de código
    index.ts           entrada do Worker: roteia /ws/<código> e /healthz
  client/
    cloudflare.config.ts  configuração do Worker (nome, assets, Durable Object)
    src/               app/ · features/ · stores/ · components/ · lib/ (socket.ts)
  e2e/                 testes Playwright
  deploy/              roteiro antigo da VPS Oracle (legado, ver abaixo)
```

```
navegador ──WebSocket /ws/ABC234──▶ Worker (index.ts) ──▶ Durable Object "ABC234"
   ▲                                 valida Origin e código     guarda a sala (SQLite),
   └──────── cada pessoa recebe só a sua visão da sala ◀────────  aplica os casos de uso
```

**Servidor: Clean Architecture enxuta.** Dependências apontam para dentro: `infrastructure → application → domain`. O domínio é imutável e testável sem rede. Casos de uso são funções que recebem as portas (`RoomRepository`, `Clock`, `CodeGenerator`, `Notifier`) por parâmetro. O Durable Object é só mais um adaptador: ele implementa as portas e traduz mensagens do websocket em chamadas aos casos de uso.

**Uma sala, um objeto.** O código da sala (`ABC234`) é o nome do Durable Object, então todo mundo da mesma sala cai no mesmo objeto, que serializa as ações e dispensa travas. O objeto usa websockets *hibernáveis*: quando ninguém está falando, ele sai da memória sem derrubar as conexões. O estado fica no storage SQLite do objeto e é recarregado ao acordar.

**Prazos por alarme.** Em vez de um `setInterval`, o objeto agenda um alarme para o próximo prazo: o fim da tolerância de quem caiu (2 minutos) ou o fim da vida de uma sala vazia (2 horas). Ao disparar, remove o que expirou; sala expirada apaga o próprio storage.

**Cliente: Bulletproof React.** Organização por funcionalidade com fluxo de dependência em um só sentido: `components/lib/hooks/utils/types → stores → features → app`. Uma feature nunca importa outra; quem as combina é a rota em `app/routes`. O ESLint (`import/no-restricted-paths`) faz essa regra valer. O estado vive num único `RoomProvider` (React Context); o cliente não calcula regra de jogo, só mostra.

## Mensagens do websocket

Definidas em `shared/src/events.ts`. Cada mensagem é um quadro de texto JSON `{ t, ... }`. Pedidos que precisam de resposta levam um `id` numérico e recebem de volta um quadro `ack`. Todo payload recebido pelo servidor é validado com Zod; payload inválido responde `INVALID_PAYLOAD` sem alterar estado.

| Direção | Mensagem (`t`) | Conteúdo | Resposta |
|---|---|---|---|
| cliente → servidor | `room:create` | `id`, `{ clientId, name }` | `ack` com `Result<{ code }>` |
| cliente → servidor | `room:join` | `id`, `{ code, clientId, name }` | `ack` com `Result<null>` |
| cliente → servidor | `vote:cast` | `{ card }` | `room:error` se falhar |
| cliente → servidor | `vote:reveal` | — | — |
| cliente → servidor | `vote:reset` | — | — |
| cliente → servidor | `room:leave` | — | — |
| servidor → cliente | `room:state` | `view` (`RoomView`) | a cada mudança, já filtrado |
| servidor → cliente | `room:error` | `error` (`ErrorCode`) | — |
| servidor → cliente | `ack` | `id`, `result` | — |

A conexão já nasce ligada a uma sala pelo endereço: `/ws/<CÓDIGO>` para entrar e `/ws/new` para o servidor sortear um código novo. Códigos de erro: `ROOM_NOT_FOUND`, `NAME_TAKEN`, `ROOM_FULL`, `INVALID_NAME`, `INVALID_CARD`, `NOT_IN_ROOM`, `VOTES_LOCKED`, `INVALID_PAYLOAD`, `SERVER_BUSY`, `RATE_LIMITED`.

## Regras da sala

- Nome de 1 a 30 caracteres; até 20 pessoas por sala; nome repetido (sem diferenciar maiúsculas) é recusado.
- Código de 6 caracteres sem letras ambíguas (`0 O 1 I L`).
- Quem perde a conexão mantém vaga e voto por **2 minutos**; **Sair** libera na hora.
- Sala sem ninguém conectado é apagada **2 horas** depois.
- Mensagens acima de 16 KB fecham a conexão. O Worker recusa handshakes de websocket cujo `Origin` seja de outro site.
- Quem recarrega a página ou abre uma segunda aba continua sendo a mesma pessoa (identificada por um `clientId` salvo no navegador).

## Stack e por quê

| Escolha | Motivo |
|---|---|
| **Cloudflare Workers + Durable Objects** | Uma sala é exatamente um "átomo de coordenação": um objeto por sala, com websocket e storage. Sem servidor para manter e com plano gratuito |
| **WebSocket nativo** | O Worker fala JSON puro; o cliente tem um `AppSocket` pequeno com reconexão e fila de envio |
| **React + Vite + TypeScript** | Build rápido; o plugin da Cloudflare para Vite roda Worker e cliente juntos no desenvolvimento |
| **Tailwind + shadcn/ui** | Combinação do Bulletproof React; componentes copiados para dentro do projeto, com acessibilidade pronta |
| **Zod** | Uma fonte da verdade para validar entrada no servidor e no formulário |
| **Vitest + Testing Library** | Testes rápidos para domínio, casos de uso e interface |
| **Playwright** | Prova o fluxo inteiro com várias pessoas e o sigilo na rede |
| **`cf` (Cloudflare CLI)** | `cf dev`, `cf build` e `cf deploy`, com a configuração tipada em `client/cloudflare.config.ts` |

## Decisões e alternativas descartadas

- **Um Durable Object por sala em vez de um servidor Node.** A primeira versão era Express + Socket.IO com as salas em memória, hospedada numa VM. Funcionava, mas exigia manter a máquina, o HTTPS e o domínio. Socket.IO também não roda em Workers, então a camada de rede foi trocada por WebSocket nativo; domínio e casos de uso foram reaproveitados sem mudança.
- **Cloudflare Containers:** rodaria o servidor Node quase intacto, mas exige plano pago e o contêiner pode dormir, perdendo as salas.
- **Estado persistido, sem banco à parte.** Não há histórico a guardar; o storage do próprio objeto basta e mantém a sala viva após reinícios.
- **Supabase/Firebase:** hospedagem mais simples, mas a regra do jogo iria para o navegador e se aprende menos de websocket.
- **Sem integração com o Jira:** o time deixa o Jira aberto e vota por card.

## Como rodar

Requisitos: Node 22 (`.nvmrc`) e npm.

```bash
npm ci
npm run dev -w client      # cf dev: app, Worker e Durable Object juntos em http://localhost:5173
```

Não há processo separado de servidor: o plugin da Cloudflare para Vite executa o Worker no mesmo runtime (`workerd`) usado em produção.

## Testes e CI

```bash
npm run lint
npm run typecheck
npm test                # unitários (shared, server, client)
npm run test:e2e        # Playwright; sobe `cf dev` sozinho na porta 4010
```

O GitHub Actions (`.github/workflows/ci.yml`) roda lint, typecheck, testes e build, e o E2E num job à parte. Para instalar o navegador do Playwright na primeira vez: `npx playwright install chromium`.

## Publicação

```bash
cf auth login              # uma vez; abre o navegador
npm run deploy             # cf build + cf deploy, a partir de client/
```

Na primeira vez a conta precisa de um subdomínio `workers.dev` (ou de um domínio próprio em *Workers & Pages → Settings → Domains*). A configuração está em `client/cloudflare.config.ts`: nome do Worker, assets estáticos com fallback de SPA, `runWorkerFirst` só para `/ws/*` e `/healthz`, e a classe `RoomObject` com storage SQLite.

A pasta [`deploy/`](deploy/README.md) guarda o roteiro antigo de VM (Oracle, DuckDNS, Caddy), que só vale para a versão anterior com servidor Node.

## Limitações conhecidas

- Sem login nem papéis: qualquer pessoa da sala revela e reinicia (pensado para um time pequeno e de confiança).
- Se a mesma pessoa clicar **Sair** numa aba, outra aba dela continua aberta mas já não está na sala; os votos dessa aba retornam `NOT_IN_ROOM`.
- Não há limite global de salas nem de criações por minuto (cada sala é isolada num objeto). Para proteger contra abuso, use uma regra de *rate limiting* da Cloudflare em `/ws/new`.
- Uma sala fica numa região só (a do primeiro acesso); quem está longe dela sente um pouco mais de latência.

## Próximos passos

Histórico das votações, cronômetro, importar tasks do Jira e gravar os pontos de volta, papel de facilitador.
