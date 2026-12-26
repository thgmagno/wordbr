# Plano de arquitetura

Decisões de escopo: [issue #88](https://github.com/thgmagno/wordle/issues/88).

**Situação:** existem os dados do dicionário e a base vazia (API, app provisório, conexão com o banco, CI e rotas de saúde). O restante deste documento é o plano.

## Tecnologia

| Camada | Escolha |
|---|---|
| API | NestJS 12 (ESM), sob `/api` |
| Banco | PostgreSQL e Prisma 7 |
| App | `web/`: React, Vite e shadcn/ui, na mesma origem da API |
| Login | Google (`@nestjs/authentication`) e convidado |
| Tempo real | Pusher, só como aviso de mudança |
| Validação | Zod |
| Testes | Vitest |
| Hospedagem | Vercel |

**Plano B:** se a Vercel não rodar bem o NestJS 12, Next.js com Base UI, sem shadcn/ui.

## Por que é diferente do guia de reconstrução

- **Vercel no lugar do Railway:** é onde o projeto já está.
- **Pusher no lugar de conexão própria:** as conexões da Vercel têm duração máxima e as instâncias não dividem memória.
- **Prazos conferidos a cada chamada:** não há processo sempre ligado para encerrar uma rodada na hora certa.

## Como roda na Vercel

- A Vercel transforma o NestJS (`src/main.ts`) em uma função, sem configuração própria. O `NodeAdapter` funciona nela.
- A API também serve o app (`web/dist`), porque a Vercel não publica essa pasta junto com o NestJS. A CDN guarda os arquivos de `assets/`.
- O caminho `join(process.cwd(), 'web/dist')` em `src/app.module.ts` precisa continuar literal: é por ele que a Vercel descobre que deve incluir a pasta no pacote.
- `scripts/migrar-producao.mjs` aplica as migrações no build, só em produção.
- `GET /health` diz se o processo está de pé; `GET /ready`, se o banco responde.

## Jogo

- Palavras de 4 a 6 letras e 6 tentativas. Acentos não contam na comparação.
- Palpites: léxico, conjugações e plurais. Sorteio: só palavras frequentes, pelo ICF.
- Entre amigos: uma rodada por jogador. O dono da palavra assiste e pode mandar dicas.
- Todas as partidas exigem conexão, para a resposta nunca ir ao aparelho antes do fim.
