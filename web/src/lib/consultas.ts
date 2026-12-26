import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';

export const useInicio = () =>
  useQuery({ queryKey: ['inicio'], queryFn: api.inicio, staleTime: Infinity });

export const useEu = () => useQuery({ queryKey: ['eu'], queryFn: api.eu });

/** Depois de entrar ou sair, nada do que estava na tela vale mais. */
export function useTrocarConta() {
  const cliente = useQueryClient();
  return async () => {
    cliente.removeQueries({
      predicate: (q) => q.queryKey[0] !== 'inicio' && q.queryKey[0] !== 'eu',
    });
    await cliente.invalidateQueries({ queryKey: ['eu'] });
  };
}
