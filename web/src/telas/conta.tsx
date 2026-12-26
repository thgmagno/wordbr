import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTheme } from 'next-themes';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Confirmar } from '@/componentes/confirmar';
import { Conteudo, Tela, Topo } from '@/componentes/tela';
import { api, type Eu } from '@/lib/api';
import { useInicio, useTrocarConta } from '@/lib/consultas';

import {
  ligarVibracao,
  podeVibrar,
  vibracaoLigada,
  vibrar,
} from '@/lib/vibrar';

const TEMAS = [
  ['system', 'Do aparelho'],
  ['light', 'Claro'],
  ['dark', 'Escuro'],
] as const;

export function Conta({ eu }: { eu: Eu }) {
  const [nome, setNome] = useState(eu.nome);
  const { theme, setTheme } = useTheme();
  const [vibra, setVibra] = useState(vibracaoLigada);
  const { data: inicio } = useInicio();
  const cliente = useQueryClient();
  const navegar = useNavigate();
  const trocarConta = useTrocarConta();
  const renomear = useMutation({
    mutationFn: () => api.renomear(nome),
    onSuccess: () => {
      toast.success('Nome salvo.');
      return cliente.invalidateQueries({ queryKey: ['eu'] });
    },
    onError: (e) => toast.error(e.message),
  });
  const encerrar = (acao: () => Promise<void>) => () =>
    void acao()
      .then(async () => {
        await navegar('/');
        await trocarConta();
      })
      .catch((e: Error) => toast.error(e.message));

  return (
    <Tela>
      <Topo titulo="Sua conta" />
      <Conteudo className="gap-7">
        <form
          className="grid gap-2.5"
          onSubmit={(e) => {
            e.preventDefault();
            renomear.mutate();
          }}
        >
          <label htmlFor="nome" className="font-heading text-xl">
            Nome no jogo
          </label>
          <div className="flex gap-2.5">
            <Input
              id="nome"
              required
              minLength={2}
              maxLength={20}
              value={nome}
              onChange={(e) => setNome(e.target.value)}
            />
            <Button
              type="submit"
              variant="outline"
              disabled={renomear.isPending || nome.trim() === eu.nome}
            >
              Salvar
            </Button>
          </div>
        </form>
        {eu.convidado && (
          <section className="grid gap-2.5">
            <h2>Você entrou só com o nome</h2>
            <p className="text-muted-foreground">
              Seu histórico está preso a este aparelho.
              {inicio?.google &&
                ' Ligue uma conta Google para não perdê-lo e jogar em outros.'}
            </p>
            {inicio?.google && (
              <Button asChild>
                <a href={api.enderecoDoGoogle('/conta', true)}>
                  Ligar conta Google
                </a>
              </Button>
            )}
          </section>
        )}
        <section className="grid gap-2.5">
          <h2>Tema</h2>
          <ToggleGroup
            type="single"
            value={theme}
            onValueChange={(v) => v && setTheme(v)}
            spacing={0}
            aria-label="Tema"
            className="grid w-full grid-cols-3 rounded-[14px] bg-tecla p-1"
          >
            {TEMAS.map(([valor, rotulo]) => (
              <ToggleGroupItem
                key={valor}
                value={valor}
                className="h-11 rounded-[11px]! px-1! font-heading text-base text-muted-foreground data-[state=on]:bg-card data-[state=on]:text-foreground"
              >
                {rotulo}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </section>
        <section className="flex items-center gap-4">
          <div className="flex-1">
            <h2>
              <label htmlFor="vibrar">Vibrar ao jogar</label>
            </h2>
            <p id="vibrar-ajuda" className="text-muted-foreground">
              {podeVibrar
                ? 'Ao tocar nas teclas, acertar ou ter um palpite recusado.'
                : 'O navegador deste aparelho não permite vibrar.'}
            </p>
          </div>
          <Switch
            id="vibrar"
            aria-describedby="vibrar-ajuda"
            disabled={!podeVibrar}
            checked={podeVibrar && vibra}
            onCheckedChange={(ligada) => {
              setVibra(ligada);
              ligarVibracao(ligada);
              // Uma amostra, para sentir como é.
              vibrar('recusa');
            }}
          />
        </section>
        <section className="grid gap-2.5">
          <h2>Seus dados</h2>
          <Button variant="outline" asChild>
            <a href={api.enderecoDosDados} download>
              Baixar meus dados
            </a>
          </Button>
          <p className="flex gap-5">
            <Link className="py-2 underline" to="/termos">
              Termos
            </Link>
            <Link className="py-2 underline" to="/privacidade">
              Privacidade
            </Link>
          </p>
        </section>
        <div className="mt-auto grid gap-2.5">
          {/* Para o convidado, sair já apaga tudo: uma opção só. */}
          {!eu.convidado && (
            <Button variant="outline" onClick={encerrar(api.sair)}>
              Sair
            </Button>
          )}
          <Confirmar
            titulo={eu.convidado ? 'Sair e apagar tudo?' : 'Excluir a conta?'}
            texto={
              eu.convidado
                ? 'Sem conta Google, não há como voltar depois. Seu nome, suas partidas e suas estatísticas serão apagados.'
                : 'Seu nome, suas partidas e suas estatísticas serão apagados. Não dá para desfazer.'
            }
            acao={eu.convidado ? 'Sair e apagar' : 'Excluir'}
            aoConfirmar={encerrar(api.excluirConta)}
          >
            <Button variant="ghost" className="text-destructive">
              {eu.convidado ? 'Sair e apagar meus dados' : 'Excluir conta'}
            </Button>
          </Confirmar>
        </div>
      </Conteudo>
    </Tela>
  );
}
