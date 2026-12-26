# Plano de arquitetura

Decisões de escopo: [issue #88](https://github.com/thgmagno/wordbr/issues/88).

**Situação:** servidor e telas prontos e publicados.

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

- `src/main.ts` não pode ter `await` na subida: a Vercel espera o arquivo carregar e não avisa que o `listen` abriu, então toda chamada ficaria sem resposta.
- A Vercel transforma o NestJS (`src/main.ts`) em uma função, sem configuração própria. O `NodeAdapter` funciona nela.
- A API também serve o app (`web/dist`), porque a Vercel não publica essa pasta junto com o NestJS. A CDN guarda os arquivos de `assets/`.
- O caminho `join(process.cwd(), 'web/dist')` em `src/app.module.ts` precisa continuar literal: é por ele que a Vercel descobre que deve incluir a pasta no pacote.
- `scripts/migrar-producao.mjs` aplica as migrações e importa o dicionário depois do build, só em produção.
- `GET /health` diz se o processo está de pé; `GET /ready`, se o banco responde.

## Conta

- `@nestjs/authentication` cuida da sessão e do Google, com os dados no PostgreSQL (`src/conta/sessoes.store.ts`). O cookie nunca é guardado, só o hash.
- Do Google ficam o `sub` e o primeiro nome. O e-mail não é pedido.
- O convidado que sai perde o acesso, então seus dados são apagados. Ele pode ligar uma conta Google e manter o histórico.
- Convidados sem uso há 60 dias são apagados quando alguém cria uma conta. Salas paradas há 7 dias, quando alguém cria uma sala.
- Mudar uma versão em `src/conta/pessoa.ts` pede novo aceite antes de jogar.
- Limites de tentativas ficam no banco (`src/limite`).

## Jogo

- Palavras de 4 a 6 letras e 6 tentativas. Acentos não contam na comparação.
- Palpites: léxico, conjugações e plurais. Sorteio: só palavras frequentes, pelo ICF, menos as de `nao-sorteadas.txt`.
- Todas as partidas exigem conexão, para a resposta nunca ir ao aparelho antes do fim.
- Cada palpite leva seu número de ordem. Repetir o mesmo envio devolve o estado atual, sem contar de novo.

## Salas

- Uma rodada por jogador, em ordem sorteada. O dono da palavra assiste e pode mandar dicas, que não podem conter a palavra.
- Acertar vale 100 pontos no primeiro palpite e 10 a menos a cada palpite seguinte.
- A rodada dura 5 minutos ou até todos terminarem. Depois há 8 segundos de intervalo.
- O prazo é conferido quando alguém consulta a sala. A rodada seguinte conta a partir dessa hora, então a partida espera se todos saírem.
- Toda mudança trava a linha da sala (`SELECT … FOR UPDATE`) em `SalasService.alterar`.
- `src/salas/vista.ts` é a única saída de dados da sala e decide o que cada pessoa pode ver.
- O Pusher é opcional: sem ele, o app consulta a sala a cada 3 segundos.

## App

- `web/src/lib/api.ts` faz toda chamada à API; `web/src/lib/usar-sala.ts` mantém a sala atual (aviso do Pusher a cada mudança, ou consulta a cada 3 segundos).
- Abrir `/sala/CODIGO` entra na sala. Quem ainda não entrou no app faz isso antes, no mesmo endereço.
- O placar final fica na tela até a pessoa escolher jogar de novo, mesmo que a turma já tenha recomeçado.
- Sem internet, o palpite continua na tela para ser enviado de novo.
- As cores ficam em `web/src/index.css` e os arquivos da marca, em `web/src/marca`. A letra certa tem o canto dobrado, para não depender só da cor.
- Ao mudar os textos de `web/src/telas/textos.tsx`, mude a versão em `src/conta/pessoa.ts`.
- Tema e vibração ficam guardados no aparelho. A vibração (`web/src/lib/vibrar.ts`) não funciona no iPhone, porque o Safari não a oferece aos sites.
