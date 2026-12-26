import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { api, ErroApi, type Sala } from './api';
import { useInicio } from './consultas';

const SEM_AVISOS_MS = 3_000;
const COM_AVISOS_MS = 30_000;

export interface SalaRecebida extends Sala {
  /** Quanto o relógio do servidor está à frente do relógio do aparelho. */
  adiantoMs: number;
}

/** A API recusou: insistir não adianta. Queda de conexão não conta. */
export const ehDefinitivo = (erro: unknown) =>
  erro instanceof ErroApi && erro.status >= 400 && erro.status < 500;

export const receber = (s: Sala): SalaRecebida => ({
  ...s,
  adiantoMs: Date.parse(s.agora) - Date.now(),
});

/**
 * A sala sempre atual: o aviso em tempo real só pede uma consulta nova. Sem
 * avisos, ou com a conexão caída, o app consulta a cada 3 segundos.
 */
export function useSala(codigo: string) {
  const cliente = useQueryClient();
  const { data: inicio } = useInicio();
  const [ouvindo, setOuvindo] = useState(false);
  const entrou = useRef(false);

  const consulta = useQuery({
    queryKey: ['sala', codigo],
    queryFn: async () => {
      // Só a primeira consulta entra na sala: quem foi removido não volta sozinho.
      const sala = entrou.current
        ? await api.verSala(codigo)
        : await api.entrarNaSala(codigo);
      entrou.current = true;
      return receber(sala);
    },
    refetchInterval: (q) =>
      ehDefinitivo(q.state.error)
        ? false
        : ouvindo
          ? COM_AVISOS_MS
          : SEM_AVISOS_MS,
    retry: (vezes, erro) => !ehDefinitivo(erro) && vezes < 3,
  });

  const canal = consulta.data?.canal;
  const tempoReal = inicio?.tempoReal;
  useEffect(() => {
    if (!canal || !tempoReal) return;
    let encerrar: (() => void) | undefined;
    let desistiu = false;
    void import('pusher-js').then(({ default: Pusher }) => {
      if (desistiu) return;
      const pusher = new Pusher(tempoReal.chave, {
        cluster: tempoReal.cluster,
        channelAuthorization: {
          transport: 'ajax',
          endpoint: '',
          customHandler: ({ socketId, channelName }, devolver) => {
            api
              .autorizarCanal(socketId, channelName)
              .then((r) => devolver(null, r))
              .catch((e: Error) => devolver(e, null));
          },
        },
      });
      const atualizar = () =>
        void cliente.invalidateQueries({ queryKey: ['sala', codigo] });
      const c = pusher.subscribe(canal);
      c.bind('pusher:subscription_succeeded', () => {
        setOuvindo(true);
        // Pode ter mudado algo enquanto a conexão estava caída.
        atualizar();
      });
      c.bind('mudou', atualizar);
      pusher.connection.bind(
        'state_change',
        ({ current }: { current: string }) => {
          if (current !== 'connected') setOuvindo(false);
        },
      );
      encerrar = () => pusher.disconnect();
    });
    return () => {
      desistiu = true;
      encerrar?.();
      setOuvindo(false);
    };
  }, [canal, tempoReal, codigo, cliente]);

  // O fim do intervalo e do prazo não têm aviso: a API só confere quando é chamada.
  const { rodada, adiantoMs = 0 } = consulta.data ?? {};
  const prazo = rodada?.prazo;
  useEffect(() => {
    if (!prazo) return;
    const falta = Date.parse(prazo) - (Date.now() + adiantoMs);
    if (falta <= 0) return;
    const t = setTimeout(
      () => void cliente.invalidateQueries({ queryKey: ['sala', codigo] }),
      falta + 300,
    );
    return () => clearTimeout(t);
  }, [prazo, adiantoMs, codigo, cliente]);

  return consulta;
}

/** Hora do servidor, atualizada a cada segundo. */
export function useAgora(adiantoMs: number) {
  const [agora, setAgora] = useState(() => Date.now() + adiantoMs);
  useEffect(() => {
    const atualizar = () => setAgora(Date.now() + adiantoMs);
    atualizar();
    const t = setInterval(atualizar, 500);
    return () => clearInterval(t);
  }, [adiantoMs]);
  return agora;
}
