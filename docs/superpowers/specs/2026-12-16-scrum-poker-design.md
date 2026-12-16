# Scrum Poker: design

Data: 2026-12-16. Status: aguardando aprovação.

## Intenção e porquê

O time (remoto, usa Jira) estima as tasks da sprint em uma reunião por chamada de vídeo. Hoje não há uma ferramenta própria. O app é uma sala de votação em tempo real: o Jira fica aberto ao lado, e para cada card o time vota em segredo, revela todos os votos de uma vez e limpa para o próximo card.

Também é projeto de estudo e portfólio. O código de tempo real precisa ser limpo e testável.

## Metas

- Votação secreta de verdade: o valor de um voto nunca chega ao navegador de outra pessoa antes da revelação.
- Entrar sem cadastro: nome + código ou link da sala.
- Todos veem em tempo real quem entrou, quem votou e a revelação.
- Sobreviver a queda curta de conexão sem perder o voto nem a vaga na sala.
- Rodar de graça em um servidor sempre ligado (Oracle Always Free).

## Não-metas (por enquanto)

Login e contas, histórico de votações, timer, integração com o Jira (importar ou gravar pontos), papéis (dono da sala, observador), persistência em banco, vários idiomas.

## Anti-metas (seria falha mesmo funcionando)

- Votos visíveis antes da revelação (inclusive pelas ferramentas do navegador).
- Estado da sala divergente entre participantes.
- Perder voto ou vaga quando o wifi de alguém oscila.

## Restrições

- Frontend em React (pedido do usuário).
- Sem hospedagem paga. Sem domínio pago.
- Time pequeno e de confiança: sem papéis nem moderação.

## Abordagens consideradas

- **A) React + servidor Node com Socket.IO, estado em memória (escolhida).** Aprende-se websocket de verdade, código pequeno, é o desenho das referências do GitHub. Custo: precisa de servidor ligado, e as salas somem se ele reiniciar.
- B) React + serviço pronto de tempo real (Supabase/Firebase). Hospedagem simples e salas sobrevivem a reinícios, mas ensina menos e a regra do jogo vai para o front.
- C) Next.js + Socket.IO. Descartada: na Vercel o Socket.IO não roda em funções serverless, então seria preciso um servidor de qualquer forma.

Referências no GitHub: WayneYe/ScrumPoker, Hazem-Ben-Khalfallah/scrum-poker-planning, rafa-coelho/poker-planning, jkrumm/free-planning-poker, TimHolzherr/planning-poker.

Hospedagem: escolhida a Oracle Always Free (VM sempre ligada). Descartados: Render free (dorme após ~15 min), Railway (crédito único), Fly.io (sem plano grátis para contas novas), Vercel/Netlify (sem servidor persistente). Render fica como reserva. Cloudflare Tunnel foi tirado do plano porque o túnel com endereço fixo exige domínio pago.

## Fluxo (decidido com o usuário)

1. A pessoa abre o app, digita o nome (fica salvo no navegador) e cria uma sala ou entra por código/link.
2. Cada pessoa escolhe uma carta. Os outros veem apenas "já votou".
3. Qualquer pessoa clica **Revelar**: todas as cartas viram ao mesmo tempo.
4. Qualquer pessoa clica **Nova votação**: cartas limpas, ciclo recomeça.

```
Sala: sprint-42                     [Revelar] [Nova votação]
 Ana    ✔ votou      Bruno  ✔ votou      Carla  … pensando
 ─────────────────────────────────────────────────────────
 Suas cartas:  1  2  3  5  8  13  21  ?  ☕
```

## Arquitetura

Um repositório, três pacotes (npm workspaces): `client` (Vite + React + TypeScript), `server` (Node + Socket.IO + TypeScript) e `shared` (tipos dos eventos e do estado da sala). Em produção o servidor Node também entrega o build do client, então é um único processo.

**Estado:** `Map` em memória no servidor, sem banco. Sala = código, lista de participantes, flag `revealed`. Participante = `clientId`, nome, `connected`, voto (ou nenhum).

**Identidade:** o navegador gera um `clientId` (UUID) guardado em localStorage, junto com o nome. É assim que a pessoa volta para a mesma vaga e o mesmo voto após reconexão.

**Eventos** (cliente → servidor): criar sala, entrar na sala, votar, revelar, nova votação, sair. Servidor → cliente: o estado da sala, enviado a todos a cada mudança.

**Voto secreto:** o servidor é a autoridade. Antes da revelação, o estado enviado a cada navegador contém só `votou: sim/não` por pessoa, e o valor apenas do próprio voto de quem recebe. Depois de revelar, contém todos os valores.

## Decisões minhas (o usuário pode corrigir)

- Cartas: 1, 2, 3, 5, 8, 13, 21, "?" e "☕" (Fibonacci).
- Qualquer pessoa da sala revela e reinicia. Pode revelar mesmo sem todos terem votado; quem não votou aparece como "sem voto".
- Dá para trocar o voto até a revelação. Após revelar, os votos ficam travados até **Nova votação**.
- Após revelar: mostrar a média (só cartas numéricas, ignorando "?" e "☕") e destacar divergência quando o menor e o maior voto estão separados por 2 ou mais posições na sequência de cartas.
- Queda de conexão: a pessoa aparece como desconectada e mantém voto e vaga por 2 minutos. Depois disso a vaga é liberada. **Sair** libera na hora.
- Nome repetido na mesma sala (ignorando maiúsculas) é recusado, a menos que seja o mesmo `clientId`.
- Limites: nome até 30 caracteres, até 20 pessoas por sala. Validação sempre no servidor.
- Salas vazias são apagadas 2 horas depois da última pessoa sair.
- Código da sala: curto e fácil de ditar, por exemplo 6 caracteres sem letras ambíguas.
- Interface em português do Brasil.

## Testes

A lógica das salas (entrar, votar, revelar, reiniciar, reconectar, redação dos votos) fica em módulo puro, sem Socket.IO, com testes unitários (Vitest). Um teste de integração sobe o servidor e conecta dois clientes Socket.IO para provar que o valor do voto não vaza antes da revelação. Testes de interface ficam leves.

## Publicação (Oracle Always Free)

1. VM Ubuntu Always Free, com IP público reservado (grátis) para não mudar.
2. Abrir as portas 80 e 443 na lista de segurança da Oracle **e** no firewall do próprio sistema (as imagens da Oracle trazem regras de iptables que bloqueiam por padrão).
3. Instalar Node; rodar o servidor como serviço (systemd ou pm2) para subir sozinho.
4. Nome gratuito no DuckDNS (`algo.duckdns.org`) apontando para o IP, com atualizador.
5. Caddy na frente, como proxy reverso, emitindo o certificado HTTPS (Let's Encrypt) automaticamente; websocket passa sem configuração extra.
6. Reserva 1: acesso por `http://IP` na porta 80 (sem HTTPS). Reserva 2: Render free.

Riscos conhecidos: o cadastro na Oracle pede cartão para verificação; às vezes falta máquina disponível na região; a Oracle pode recolher máquinas gratuitas ociosas por muito tempo. Os limites do plano gratuito mudam, então confirmar na página da Oracle no momento do cadastro.

## Fica para quem constrói

Visual e identidade da interface; formato exato do código da sala; estrutura interna de pastas; biblioteca de estilo; escolha entre systemd e pm2; detalhes do script de publicação.
