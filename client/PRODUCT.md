# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Pessoas de um time de Scrum **remoto**, reunidas numa chamada de vídeo para estimar as tasks da sprint. Cada pessoa usa o **notebook**, com o Jira aberto ao lado; o celular precisa funcionar, mas não é o foco. O uso é rápido e repetido: um card após o outro, durante uma reunião, com atenção dividida entre a chamada, o Jira e o app.

O time é pequeno e de confiança. Qualquer pessoa da sala pode revelar os votos e iniciar uma nova votação. Não há papéis nem moderação.

## Product Purpose

Uma sala de planning poker em tempo real. Alguém cria a sala e manda o link no chat. Cada pessoa vota **em segredo**, qualquer pessoa revela todos os votos de uma vez, o time vê a média e um aviso quando os votos divergem, e então uma nova votação recomeça para o próximo card.

Sucesso é a reunião andar: entrar sem atrito, votar sem ser influenciado pelos outros, revelar junto e conversar quando as estimativas divergem. O app também serve de projeto de estudo e de portfólio; por isso o código de tempo real e a arquitetura são cuidados.

## Positioning

O sigilo do voto é real, não uma regra de tela: antes da revelação, o valor do voto dos outros nunca sai do servidor (só chega "votou" ou "pensando"). Não exige cadastro nem integração; o Jira continua sendo o lugar das tasks e o app cuida só da votação.

## Operating Context

- A reunião acontece numa chamada de vídeo; o link da sala é compartilhado no chat.
- Cada pessoa digita o nome (salvo no navegador) e entra com o código ou o link da sala.
- Cartas: `1, 2, 3, 5, 8, 13, 21, ?, ☕`. A média ignora `?` e `☕`. Há divergência quando o menor e o maior voto numérico estão separados por 2 ou mais posições na sequência.
- Quem perde a conexão mantém vaga e voto por 2 minutos; **Sair** libera na hora. Salas vazias são apagadas 2 horas depois.
- Quem recarrega a página ou abre uma segunda aba continua sendo a mesma pessoa.

## Capabilities and Constraints

- Nome de 1 a 30 caracteres; até 20 pessoas por sala; nome repetido na mesma sala (sem diferenciar maiúsculas) é recusado.
- Código da sala de 6 caracteres, sem letras ambíguas (`0 O 1 I L`).
- Dá para trocar o voto até a revelação; depois de revelar, os votos ficam travados até **Nova votação**.
- Pode-se revelar sem todos terem votado; quem não votou aparece como "sem voto".
- Sem login, sem papéis, sem histórico de votações, sem cronômetro e sem integração com o Jira (todos adiados, não rejeitados).
- Roda na Cloudflare: um Worker que serve o app e um Durable Object por sala. Cliente em React, Vite, TypeScript e Tailwind v4, com componentes no estilo shadcn/ui.
- Fora de escopo por ora: vários idiomas.

## Brand Commitments

- O nome do produto na interface é **Scrum Poker**.
- O título da aba do navegador é **"SMAREX - Scrum Poker"** (decisão do dono, 2026-12-17). Não mudar nem explicar o que é SMAREX.
- Toda tela fora da sala de votação (landing, formulário de nome, erros de sala) mostra a carta ilustrada SMAREX (`client/src/assets/smarex.webp`) no lugar da marca e do texto. O `h1` "Scrum Poker" e o texto "Cada um escolhe sua carta em segredo. Quando todos votaram, o time revela junto e vê onde as estimativas divergem." continuam no DOM só para leitores de tela. Tudo vive em `EntryLayout`.
- A interface é em **português do Brasil**.
- Entrar sem cadastro, só com nome e código ou link da sala, é parte do produto.

## Evidence on Hand

- Capturas de tela do fluxo em `docs/images/` (`01-entrada.png`, `02-votando.png`, `03-revelado.png`); elas mostram a interface anterior ao redesign visual.
- Design doc em `docs/superpowers/specs/2026-12-16-scrum-poker-design.md` e README com o fluxo, as regras da sala e a arquitetura.
- Não há depoimentos, números de uso nem identidade de marca (logo, paleta ou tipografia definidas) a preservar. Trabalho futuro não deve inventá-los.

## Product Principles

1. **O sigilo do voto não se negocia.** Nenhuma decisão de interface pode sugerir, vazar ou depender do valor de um voto antes da revelação.
2. **A reunião manda no ritmo.** O caminho de criar, entrar, votar, revelar e reiniciar tem que ser curto e previsível, porque é repetido muitas vezes por reunião.
3. **A revelação é o momento do produto.** Votar é privado e silencioso; revelar é coletivo, e a divergência entre os votos é o que o time precisa enxergar.
4. **Sem atrito de entrada.** Nenhuma etapa de cadastro, configuração ou explicação entre o link e a primeira carta.
5. **Simples por escolha.** O Jira continua ao lado; o app não tenta virar gerenciador de tasks.
