@AGENTS.md

## Git

- Commit e push direto na `main`, sem branch nem PR.
- Desenvolvimento expresso: não há ambiente de homologação. Os testes automáticos continuam obrigatórios antes do push. Se algo der errado, o Thiago cuida disso.

## Issues

Todo trabalho começa por uma issue no GitHub, para que fique documentado e alinhado desde o começo. A principal é a #88.

- Antes de implementar uma funcionalidade, correção ou decisão de arquitetura, procure uma issue que já trate do assunto. Se não houver, abra uma.
- A issue diz o objetivo, o contexto, o escopo (o que entra e o que fica de fora) e os critérios de pronto.
- Trabalho grande vira várias issues pequenas, cada uma entregável sozinha.
- Commits citam a issue (`#12`); o commit que a conclui usa `Closes #12`.
- Decisões tomadas durante o trabalho, mudanças de escopo e pendências descobertas vão como comentário na issue, não só na conversa.
- Se a implementação mudar o plano, atualize `docs/plano_de_arquitetura.md` no mesmo trabalho e registre a mudança na issue.

## Interface (app web)

- Use sempre os componentes do shadcn/ui (`npx shadcn@latest add <componente>`, de dentro de `web/`). Só crie um componente próprio quando a biblioteca não tiver o que é preciso.
- Toda chamada à API passa por `web/src/lib/api.ts`.
- Mostre um esboço e espere a aprovação antes de construir telas novas.
- Mande capturas de tela (tamanho de celular) das telas que mudarem.
