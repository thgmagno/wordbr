import nomeClaro from '@/marca/nome-claro.svg';
import nomeEscuro from '@/marca/nome-escuro.svg';
import simboloClaro from '@/marca/simbolo-claro.svg';
import simboloEscuro from '@/marca/simbolo-escuro.svg';

const versoes = (claro: string, escuro: string, alt: string, largura: number) =>
  [
    [claro, 'dark:hidden'],
    [escuro, 'hidden dark:block'],
  ].map(([src, classe]) => (
    <img key={src} src={src} alt={alt} width={largura} className={classe} />
  ));

export const Simbolo = ({ largura }: { largura: number }) =>
  versoes(simboloClaro, simboloEscuro, '', largura);

export const Nome = ({ largura }: { largura: number }) =>
  versoes(nomeClaro, nomeEscuro, 'WordBR', largura);
