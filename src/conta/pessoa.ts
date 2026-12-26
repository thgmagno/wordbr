import type { Documento } from '../generated/prisma/client.js';

/** Mudar uma versão pede um novo aceite a todos. */
export const VERSOES: Record<Documento, string> = {
  TERMOS: '2026-12-26',
  PRIVACIDADE: '2026-12-26.2',
};

export const DOCUMENTOS = Object.keys(VERSOES) as Documento[];

export interface Pessoa {
  id: string;
  nome: string;
  convidado: boolean;
  aceitesPendentes: Documento[];
}

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: Pessoa;
    sessionExtra: { pessoa: Pessoa };
  }
}

export function paraPessoa(p: {
  id: string;
  nome: string;
  googleSub: string | null;
  aceites: { documento: Documento; versao: string }[];
}): Pessoa {
  return {
    id: p.id,
    nome: p.nome,
    convidado: p.googleSub === null,
    aceitesPendentes: DOCUMENTOS.filter(
      (d) =>
        !p.aceites.some((a) => a.documento === d && a.versao === VERSOES[d]),
    ),
  };
}

export const aceitesAtuais = () =>
  DOCUMENTOS.map((documento) => ({ documento, versao: VERSOES[documento] }));
