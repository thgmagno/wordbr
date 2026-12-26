import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { Conteudo, Tela, Topo } from '@/componentes/tela';

/** Ao mudar um texto, mude a versão em `src/conta/pessoa.ts` para pedir novo aceite. */
function Texto({ titulo, children }: { titulo: string; children: ReactNode }) {
  const navegar = useNavigate();
  return (
    <Tela>
      <Topo
        titulo={titulo}
        aoVoltar={() => void (history.length > 1 ? navegar(-1) : navegar('/'))}
      />
      <Conteudo className="gap-3 [&_h2]:mt-3 [&_li]:ml-5 [&_li]:list-disc">
        {children}
        <p className="mt-4 text-sm text-muted-foreground">
          Versão de 26 de dezembro de 2026.
        </p>
      </Conteudo>
    </Tela>
  );
}

export const Termos = () => (
  <Texto titulo="Termos de uso">
    <p>
      O WordBR é um jogo de palavras gratuito, feito para a família e os amigos.
      Não tem anúncios nem compras.
    </p>
    <h2>Como usar</h2>
    <ul>
      <li>Jogue com respeito: seu nome e suas dicas aparecem para a sala.</li>
      <li>Não use o nome de outra pessoa para enganar alguém.</li>
      <li>Não tente burlar o jogo nem atrapalhar o funcionamento dele.</li>
      <li>
        Crianças jogam com a autorização e o acompanhamento de um responsável.
      </li>
    </ul>
    <h2>O que esperar</h2>
    <p>
      É um projeto pessoal, sem garantia de funcionar sempre. Ele pode mudar ou
      sair do ar, e contas que atrapalhem os outros podem ser removidas.
    </p>
    <h2>Sair</h2>
    <p>Você pode apagar sua conta e seus dados quando quiser, na sua conta.</p>
  </Texto>
);

export const Privacidade = () => (
  <Texto titulo="Privacidade">
    <p>Guardamos só o que o jogo precisa para funcionar.</p>
    <h2>O que guardamos</h2>
    <ul>
      <li>O nome que você escolheu.</li>
      <li>
        Se entrar com o Google: o número que identifica sua conta e seu primeiro
        nome. Não pedimos seu e-mail nem guardamos sua foto.
      </li>
      <li>Suas partidas, palpites, palavras secretas, dicas e pontos.</li>
      <li>
        Quando você entrou, quando usou o app pela última vez e quais versões
        destes textos aceitou.
      </li>
      <li>
        Um código feito a partir do seu endereço de internet, para impedir
        abusos.
      </li>
    </ul>
    <h2>Quem vê</h2>
    <p>
      Quem está na mesma sala vê seu nome, seu andamento e seus pontos. Quem
      escolheu a palavra da rodada vê também seus palpites. Suas partidas solo
      são só suas.
    </p>
    <h2>Quem nos ajuda</h2>
    <p>
      O app fica na Vercel e os dados, na Neon. O Google confirma sua entrada,
      se você escolher. O Pusher avisa que a sala mudou, sem receber seu nome
      nem suas palavras. Não vendemos dados nem usamos rastreadores.
    </p>
    <h2>Por quanto tempo</h2>
    <ul>
      <li>
        O código do endereço vale por uma hora e é apagado nas visitas
        seguintes.
      </li>
      <li>
        Salas paradas há 7 dias são apagadas quando alguém cria uma sala nova.
      </li>
      <li>
        Contas só com nome, sem uso há 60 dias, são apagadas quando alguém cria
        uma conta nova.
      </li>
      <li>O restante fica até você excluir a conta.</li>
    </ul>
    <h2>Seus direitos</h2>
    <p>
      Na sua conta, você pode corrigir o nome, baixar tudo o que guardamos e
      apagar a conta. Para qualquer dúvida, fale com quem mantém o app e mandou
      o link para você.
    </p>
    <h2>No seu aparelho</h2>
    <p>
      Usamos um cookie para manter sua entrada e guardamos nele suas escolhas de
      tema e vibração.
    </p>
  </Texto>
);
