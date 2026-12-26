# WordBR

Jogo de palavras em português, para família e amigos. Descubra a palavra secreta em até 6 tentativas, sozinho ou com amigos. Entre amigos, cada pessoa entrega uma palavra em segredo e os outros tentam descobrir.

**Em reconstrução.** O código antigo foi removido e o novo ainda não tem telas. O andamento está na [issue #88](https://github.com/thgmagno/wordle/issues/88).

## Rodar no computador

Precisa de Node 22 e PostgreSQL.

```bash
npm install
cp .env.example .env
npx prisma migrate deploy
npm run dev       # API em http://localhost:3000
npm run dev:web   # app, em outro terminal
```

Antes do push: `npm run types && npm run lint && npm run format:check && npm test && npm run test:e2e`.

## Documentos

- [Plano de arquitetura](docs/plano_de_arquitetura.md)
- [Dados do dicionário](data/dicionario/README.md), de [fserb/pt-br](https://github.com/fserb/pt-br) (MIT)
