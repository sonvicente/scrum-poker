# Scrum Poker

Sala de _planning poker_ em tempo real para estimar as tasks da sprint. O time entra por um link, cada pessoa vota **em segredo**, alguém revela todos os votos de uma vez e a rodada recomeça para o próximo card. Sem cadastro, sem integração: o Software de gerenciamento de projetos fica aberto ao lado.

![CI](https://github.com/sonvicente/scrum-poker/actions/workflows/ci.yml/badge.svg)

| Entrada                                | Votando                                | Revelado                                 |
| -------------------------------------- | -------------------------------------- | ---------------------------------------- |
| ![Entrada](docs/images/01-entrada.png) | ![Votando](docs/images/02-votando.png) | ![Revelado](docs/images/03-revelado.png) |

## Por que existe

O time é remoto e faltava um lugar simples para estimar as tasks em conjunto: abrir uma sala, votar, revelar e conversar quando os votos divergem. O projeto também serve de estudo e de portfólio, então o código de tempo real e a arquitetura foram cuidados.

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

Monorepo com npm workspaces: `shared` (contrato), `server`, `client` e `e2e`.

```
scrum-poker/
  shared/src/          tipos dos eventos, cartas e esquemas Zod (contrato único)
  server/src/
    domain/            regras da sala, puras e sem dependências (room.ts)
    application/       casos de uso, portas e a visão por pessoa (room-view.ts)
    infrastructure/    Socket.IO, repositório em memória, relógio, gerador de código
    server.ts main.ts  composição manual das dependências
  client/src/
    app/               rotas e providers (junta as features)
    features/          identity · room · voting (uma não importa a outra)
    stores/            React Context com o estado da sala
    components/ui/     componentes shadcn/ui
    lib/ config/ hooks/ utils/ types/ testing/
  e2e/                 testes Playwright
  deploy/              serviço systemd, Caddyfile, DuckDNS, guia da Oracle
```

**Servidor: Clean Architecture enxuta.** Dependências apontam para dentro: `infrastructure → application → domain`. O domínio é imutável e testável sem rede. Casos de uso são funções que recebem as portas (`RoomRepository`, `Clock`, `CodeGenerator`, `Notifier`) por parâmetro; a montagem é manual em `server.ts`, sem contêiner de injeção. O relógio é injetável, então os prazos de 2 minutos e 2 horas são testados sem esperar.

**Cliente: Bulletproof React.** Organização por funcionalidade com fluxo de dependência em um só sentido: `components/lib/hooks/utils/types → stores → features → app`. Uma feature nunca importa outra; quem as combina é a rota em `app/routes`. O ESLint (`import/no-restricted-paths`) faz essa regra valer, e ela foi testada com violações de propósito.

**Estado do cliente:** um único `RoomProvider` (React Context) em `stores/room.tsx` guarda o que o servidor mandou. O cliente não calcula regra de jogo, só mostra. Sem Redux nem Zustand.

## Eventos do websocket

Definidos em `shared/src/events.ts`. Todo payload recebido pelo servidor é validado com Zod; payload inválido responde `INVALID_PAYLOAD` sem alterar estado.

| Direção            | Evento        | Payload                    | Resposta                    |
| ------------------ | ------------- | -------------------------- | --------------------------- |
| cliente → servidor | `room:create` | `{ clientId, name }`       | ack `Result<{ code }>`      |
| cliente → servidor | `room:join`   | `{ code, clientId, name }` | ack `Result<null>`          |
| cliente → servidor | `vote:cast`   | `{ card }`                 | `room:error` se falhar      |
| cliente → servidor | `vote:reveal` | —                          | —                           |
| cliente → servidor | `vote:reset`  | —                          | —                           |
| cliente → servidor | `room:leave`  | —                          | —                           |
| servidor → cliente | `room:state`  | `RoomView`                 | a cada mudança, já filtrado |
| servidor → cliente | `room:error`  | `ErrorCode`                | —                           |

Códigos de erro: `ROOM_NOT_FOUND`, `NAME_TAKEN`, `ROOM_FULL`, `INVALID_NAME`, `INVALID_CARD`, `NOT_IN_ROOM`, `VOTES_LOCKED`, `INVALID_PAYLOAD`.

## Regras da sala

- Nome de 1 a 30 caracteres; até 20 pessoas por sala; nome repetido (sem diferenciar maiúsculas) é recusado.
- Código de 6 caracteres sem letras ambíguas (`0 O 1 I L`).
- Quem perde a conexão mantém vaga e voto por **2 minutos**; **Sair** libera na hora.
- Sala sem ninguém conectado é apagada **2 horas** depois.
- Limites contra abuso: até 1000 salas simultâneas, 5 criações de sala por minuto por conexão e 16 KB por mensagem.
- Quem recarrega a página ou abre uma segunda aba continua sendo a mesma pessoa (identificada por um `clientId` salvo no navegador).

## Stack e por quê

| Escolha                       | Motivo                                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------------------- |
| **Socket.IO**                 | Websocket com reconexão automática e conceito de salas; é o padrão das referências do tema              |
| **React + Vite + TypeScript** | Pedido do projeto; build rápido                                                                         |
| **Tailwind + shadcn/ui**      | Combinação do Bulletproof React; componentes copiados para dentro do projeto, com acessibilidade pronta |
| **Zod**                       | Uma fonte da verdade para validar entrada no servidor e no formulário                                   |
| **Vitest + Testing Library**  | Testes rápidos para domínio, casos de uso, gateway e interface                                          |
| **Playwright**                | Prova o fluxo inteiro com várias pessoas e o sigilo na rede                                             |
| **Express**                   | Só serve o build do cliente e `/healthz`                                                                |

## Decisões e alternativas descartadas

- **Estado em memória, sem banco.** Não há histórico a guardar. Custo: reiniciar o servidor apaga as salas abertas.
- **Supabase/Firebase em vez de servidor próprio:** hospedagem mais simples, mas a regra do jogo iria para o navegador e se aprende menos de websocket.
- **Next.js + Socket.IO:** descartado, pois Socket.IO não roda nas funções serverless da Vercel; seria preciso um servidor de qualquer forma.
- **Hospedagem:** Oracle Always Free (VM sempre ligada) com DuckDNS + Caddy. Render gratuito dorme após ~15 minutos de inatividade; Railway só dá crédito único; Fly.io deixou de ter plano gratuito para contas novas. Cloudflare Tunnel com endereço fixo exige domínio pago.
- **Sem integração com o Software de gerenciamento de projetos:** o time deixa o Software aberto e vota por card.

## Como rodar

Requisitos: Node 22 (`.nvmrc`) e npm.

```bash
npm ci

# desenvolvimento (dois terminais)
npm run dev -w server      # http://localhost:3001
npm run dev -w client      # http://localhost:5173 (proxy do websocket para o servidor)

# produção local
npm run build
PORT=3001 node server/dist/main.js    # serve o app e o websocket em um só processo
```

## Testes e CI

```bash
npm run lint
npm run typecheck
npm test                # unitários e integração (shared, server, client)
npm run test:e2e        # Playwright (precisa de `npm run build` antes)
bash scripts/smoke.sh   # builda, sobe o servidor e confere /healthz e o app
```

O GitHub Actions (`.github/workflows/ci.yml`) roda lint, typecheck, testes e build, e o E2E num job à parte. Para instalar o navegador do Playwright na primeira vez: `npx playwright install chromium`.

## Publicação

Roteiro completo em [`deploy/README.md`](deploy/README.md): Oracle Always Free, DuckDNS e Caddy (HTTPS automático), com reservas (`http://IP:3001` e Render).

## Limitações conhecidas

- Estado só em memória: reiniciar o servidor apaga as salas.
- Sem login nem papéis: qualquer pessoa da sala revela e reinicia (pensado para um time pequeno e de confiança).
- Se a mesma pessoa clicar **Sair** numa aba, outra aba dela continua aberta mas já não está na sala; os votos dessa aba retornam `NOT_IN_ROOM`.
- Uma instância apenas; não há como escalar horizontalmente sem trocar o repositório em memória.

## Próximos passos

Histórico das votações, cronômetro, importar tasks do Software de gerenciamento de projetos e gravar os pontos de volta, papel de facilitador.
