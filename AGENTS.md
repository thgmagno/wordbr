# Tecnologia

O plano completo está em `docs/plano_de_arquitetura.md`.

- API: NestJS 12 (ESM), sob `/api`. É novo: consulte https://docs.nestjs.com/llms.txt antes de usar uma API dele.
- Banco: PostgreSQL com Prisma 7. App: React, Vite e shadcn/ui em `web/`, na mesma origem.
- Validação com Zod, testes com Vitest, lint com oxlint, formatação com Prettier. Node 22 e npm 11.
- Hospedagem: Vercel, com deploy a cada push na `main`.

# Regras que não podem quebrar

- A palavra secreta nunca sai do servidor antes da hora: nem em resposta, evento, log ou erro.
- Tudo o que decide o jogo (validação, avaliação, pontos, permissões) é conferido no servidor.
- Toda consulta filtra pela pessoa da sessão. O id da pessoa nunca vem de quem chama.
- Nada de relógio (`@Cron`, `setInterval`) nem de estado em memória na API: prazos ficam no banco e são conferidos a cada chamada.
- O evento de tempo real só avisa que algo mudou; os dados vêm sempre da API.
- O envio repetido ou em paralelo não pode duplicar nem perder dados.
- Segredos ficam só nas variáveis da Vercel.
