import { randomInt } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DicionarioService } from '../dicionario/dicionario.service.js';
import type { Prisma, Resultado } from '../generated/prisma/client.js';
import { MAX_PALPITES, pontuar } from '../jogo/avaliar.js';
import { normalizar } from '../jogo/normalizar.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AvisosService } from '../tempo-real/avisos.service.js';
import {
  jogadoresDa,
  mostrarSala,
  rodadaAtual,
  salaCompleta,
  type ParticipanteDaSala,
  type RodadaCompleta,
  type SalaCompleta,
} from './vista.js';

export const DURACAO_MS = 5 * 60_000;
export const INTERVALO_MS = 8_000;
const MAX_PESSOAS = 10;
const MAX_DICAS = 10;
const GUARDAR_MS = 7 * 86_400_000;
/** Sem 0/O, 1/I/L e vogais, para não confundir nem formar palavras. */
const LETRAS_CODIGO = 'BCDFGHJKMNPQRSTVWXZ23456789';

type Tx = Prisma.TransactionClient;
interface Contexto {
  tx: Tx;
  sala: SalaCompleta;
  eu: ParticipanteDaSala;
  agora: Date;
}

const NAO_ENCONTRADA = 'Sala não encontrada.';

@Injectable()
export class SalasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dicionario: DicionarioService,
    private readonly avisos: AvisosService,
  ) {}

  async criar(pessoaId: string, tamanho: number) {
    await this.prisma.sala.deleteMany({
      where: { atualizadaEm: { lt: new Date(Date.now() - GUARDAR_MS) } },
    });
    await this.sairDeTodas(pessoaId);
    const codigo = Array.from(
      { length: 5 },
      () => LETRAS_CODIGO[randomInt(LETRAS_CODIGO.length)],
    ).join('');
    await this.prisma.$transaction(async (tx) => {
      const sala = await tx.sala.create({
        data: { codigo, tamanho, participantes: { create: { pessoaId } } },
        include: { participantes: true },
      });
      await tx.sala.update({
        where: { id: sala.id },
        data: { anfitriaoId: sala.participantes[0].id },
      });
    });
    return this.ver(pessoaId, codigo);
  }

  async entrar(pessoaId: string, codigo: string) {
    const sala = await this.prisma.sala.findUnique({
      where: { codigo },
      select: { id: true },
    });
    if (!sala) throw new NotFoundException(NAO_ENCONTRADA);
    const entrou = await this.prisma.$transaction(async (tx) => {
      const s = await this.travar(tx, codigo);
      const antes = s.participantes.find((p) => p.pessoaId === pessoaId);
      if (antes && !antes.saiuEm) return false;
      if (!antes && s.estado === 'JOGO')
        throw new ConflictException(
          'A partida já começou. Espere ela acabar para entrar.',
        );
      if (s.participantes.filter((p) => !p.saiuEm).length >= MAX_PESSOAS)
        throw new ConflictException('A sala está cheia.');
      if (antes)
        await tx.participante.update({
          where: { id: antes.id },
          data: { saiuEm: null },
        });
      else await tx.participante.create({ data: { salaId: s.id, pessoaId } });
      await this.tocar(tx, s.id);
      return true;
    });
    if (entrou) {
      await this.sairDeTodas(pessoaId, codigo);
      await this.avisos.mudou(sala.id);
    }
    return this.ver(pessoaId, codigo);
  }

  /** Sala aberta em que a pessoa está, para voltar depois de fechar o app. */
  async atual(pessoaId: string) {
    const p = await this.prisma.participante.findFirst({
      where: { pessoaId, saiuEm: null },
      orderBy: { sala: { atualizadaEm: 'desc' } },
      select: { sala: { select: { codigo: true } } },
    });
    return { codigo: p?.sala.codigo ?? null };
  }

  async ver(pessoaId: string, codigo: string) {
    const agora = new Date();
    let sala = await this.prisma.sala.findUnique({
      where: { codigo },
      include: salaCompleta,
    });
    if (!sala) throw new NotFoundException(NAO_ENCONTRADA);
    participanteAtivo(sala, pessoaId);
    // Sem relógio na API: quem olha a sala depois do prazo encerra a rodada.
    const prazo = rodadaAtual(sala)?.prazo;
    if (prazo && prazo <= agora) {
      await this.alterar(pessoaId, codigo, async () => {});
      sala = await this.prisma.sala.findUniqueOrThrow({
        where: { codigo },
        include: salaCompleta,
      });
    }
    const eu = participanteAtivo(sala, pessoaId);
    return mostrarSala(sala, eu.id, this.avisos.canal(sala.id), new Date());
  }

  async entregarPalavra(pessoaId: string, codigo: string, texto: string) {
    const { tamanho } = await this.ver(pessoaId, codigo);
    const palavra = await this.dicionario.exigir(texto, tamanho);
    return this.mudar(pessoaId, codigo, async ({ tx, sala, eu }) => {
      if (sala.estado !== 'ESPERA')
        throw new ConflictException('A partida já começou.');
      await tx.participante.update({
        where: { id: eu.id },
        data: { palavra },
      });
    });
  }

  async sugerir(pessoaId: string, codigo: string) {
    const { tamanho } = await this.ver(pessoaId, codigo);
    return { palavra: await this.dicionario.sortear(tamanho) };
  }

  iniciar(pessoaId: string, codigo: string) {
    return this.mudar(pessoaId, codigo, async ({ tx, sala, eu, agora }) => {
      exigirAnfitriao(sala, eu);
      if (sala.estado === 'JOGO') return;
      if (sala.estado !== 'ESPERA')
        throw new ConflictException('Esta partida já acabou.');
      const ativos = sala.participantes.filter((p) => !p.saiuEm);
      if (ativos.length < 2)
        throw new ConflictException('Chame pelo menos mais uma pessoa.');
      const prontos = ativos.flatMap((p) =>
        p.palavra ? [{ donoId: p.id, resposta: p.palavra }] : [],
      );
      if (prontos.length < ativos.length)
        throw new ConflictException('Ainda faltam palavras.');
      for (let i = prontos.length - 1; i > 0; i--) {
        const j = randomInt(i + 1);
        [prontos[i], prontos[j]] = [prontos[j], prontos[i]];
      }
      await tx.rodada.createMany({
        data: prontos.map((r, i) => ({
          ...r,
          salaId: sala.id,
          ordem: i + 1,
          ...(i === 0 && horario(agora)),
        })),
      });
      await tx.sala.update({
        where: { id: sala.id },
        data: { estado: 'JOGO' },
      });
    });
  }

  async palpitar(
    pessoaId: string,
    codigo: string,
    ordem: number,
    numero: number,
    texto: string,
  ) {
    const { tamanho } = await this.ver(pessoaId, codigo);
    const palavra = await this.dicionario.exigir(texto, tamanho);
    return this.mudar(pessoaId, codigo, async ({ tx, sala, eu, agora }) => {
      const mudou = new ConflictException('A rodada mudou.');
      const pedida = sala.rodadas.find((r) => r.ordem === ordem);
      const jogada = pedida?.jogadas.find((j) => j.participanteId === eu.id);
      // Envio repetido: o palpite já está contado.
      if (jogada?.palpites[numero] === palavra) return;
      const r = rodadaAtual(sala);
      if (!r || r !== pedida || !r.comecaEm || r.comecaEm > agora) throw mudou;
      if (r.donoId === eu.id)
        throw new ForbiddenException('A palavra é sua: nesta você assiste.');
      const antes = jogada?.palpites ?? [];
      if (numero !== antes.length || (jogada && jogada.resultado !== 'JOGANDO'))
        throw mudou;
      const palpites = [...antes, palavra];
      const resultado: Resultado =
        normalizar(palavra) === normalizar(r.resposta)
          ? 'GANHOU'
          : palpites.length === MAX_PALPITES
            ? 'PERDEU'
            : 'JOGANDO';
      const dados = {
        palpites,
        resultado,
        pontos: resultado === 'GANHOU' ? pontuar(palpites.length) : 0,
        terminadaEm: resultado === 'JOGANDO' ? null : agora,
      };
      const chave = { rodadaId: r.id, participanteId: eu.id };
      await tx.jogada.upsert({
        where: { rodadaId_participanteId: chave },
        create: { ...chave, ...dados },
        update: dados,
      });
    });
  }

  darDica(pessoaId: string, codigo: string, ordem: number, texto: string) {
    return this.mudar(pessoaId, codigo, async ({ tx, sala, eu, agora }) => {
      const r = rodadaAtual(sala);
      if (!r || r.ordem !== ordem || !r.comecaEm || r.comecaEm > agora)
        throw new ConflictException('A rodada mudou.');
      if (r.donoId !== eu.id)
        throw new ForbiddenException('Só quem escolheu a palavra dá dicas.');
      const letras = normalizar(texto).replace(/[^a-z]/g, '');
      if (letras.includes(normalizar(r.resposta)))
        throw new BadRequestException('A dica não pode conter a palavra.');
      if (r.dicas.some((d) => d.texto === texto)) return;
      if (r.dicas.length >= MAX_DICAS)
        throw new BadRequestException('Você já mandou 10 dicas nesta rodada.');
      await tx.dica.create({ data: { rodadaId: r.id, texto } });
    });
  }

  /** Volta para a espera, com as mesmas pessoas e palavras novas. */
  deNovo(pessoaId: string, codigo: string) {
    return this.mudar(pessoaId, codigo, async ({ tx, sala }) => {
      if (sala.estado !== 'FIM') return;
      await tx.rodada.deleteMany({ where: { salaId: sala.id } });
      await tx.participante.deleteMany({
        where: { salaId: sala.id, saiuEm: { not: null } },
      });
      await tx.participante.updateMany({
        where: { salaId: sala.id },
        data: { palavra: null },
      });
      await tx.sala.update({
        where: { id: sala.id },
        data: { estado: 'ESPERA' },
      });
    });
  }

  remover(pessoaId: string, codigo: string, participanteId: string) {
    return this.mudar(pessoaId, codigo, async ({ tx, sala, eu }) => {
      exigirAnfitriao(sala, eu);
      if (participanteId === eu.id)
        throw new BadRequestException('Para sair, use o botão de sair.');
      const alvo = sala.participantes.find((p) => p.id === participanteId);
      if (alvo && !alvo.saiuEm) await this.tirar(tx, sala, alvo);
    });
  }

  async sair(pessoaId: string, codigo: string) {
    try {
      await this.alterar(pessoaId, codigo, ({ tx, sala, eu }) =>
        this.tirar(tx, sala, eu),
      );
    } catch (erro) {
      // Já tinha saído, ou a sala não existe mais.
      if (!(erro instanceof NotFoundException)) throw erro;
    }
  }

  async sairDeTodas(pessoaId: string, menos?: string) {
    const salas = await this.prisma.sala.findMany({
      where: {
        codigo: { not: menos },
        participantes: { some: { pessoaId, saiuEm: null } },
      },
      select: { codigo: true },
    });
    for (const { codigo } of salas) await this.sair(pessoaId, codigo);
  }

  /** Confere se a pessoa está na sala daquele canal. */
  async podeOuvir(pessoaId: string, canal: string): Promise<boolean> {
    const presencas = await this.prisma.participante.findMany({
      where: { pessoaId, saiuEm: null },
      select: { salaId: true },
    });
    return presencas.some((p) => this.avisos.canal(p.salaId) === canal);
  }

  private async mudar(
    pessoaId: string,
    codigo: string,
    acao: (c: Contexto) => Promise<void>,
  ) {
    await this.alterar(pessoaId, codigo, acao);
    return this.ver(pessoaId, codigo);
  }

  /**
   * Toda mudança passa por aqui: a sala fica travada, então duas chamadas ao
   * mesmo tempo acontecem uma depois da outra. O prazo é conferido antes e
   * depois da ação.
   */
  private async alterar(
    pessoaId: string,
    codigo: string,
    acao: (c: Contexto) => Promise<void>,
  ) {
    // O prazo vencido vale mesmo quando a ação é recusada logo depois.
    let recusa: unknown;
    const id = await this.prisma.$transaction(async (tx) => {
      let sala = await this.travar(tx, codigo);
      // Depois da trava: a espera por ela pode ter passado do prazo.
      const agora = new Date();
      participanteAtivo(sala, pessoaId);
      if (await this.avancar(tx, sala, agora))
        sala = await this.ler(tx, sala.id);
      const eu = participanteAtivo(sala, pessoaId);
      try {
        await acao({ tx, sala, eu, agora });
      } catch (erro) {
        if (!ehRecusa(erro)) throw erro;
        recusa = erro;
        return sala.id;
      }
      const existe = await tx.sala.findUnique({ where: { id: sala.id } });
      if (existe) {
        await this.avancar(tx, await this.ler(tx, sala.id), agora);
        await this.tocar(tx, sala.id);
      }
      return sala.id;
    });
    await this.avisos.mudou(id);
    if (recusa) throw recusa;
  }

  private async travar(tx: Tx, codigo: string): Promise<SalaCompleta> {
    const [linha] = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Sala" WHERE codigo = ${codigo} FOR UPDATE`;
    if (!linha) throw new NotFoundException(NAO_ENCONTRADA);
    return this.ler(tx, linha.id);
  }

  private ler(tx: Tx, id: string) {
    return tx.sala.findUniqueOrThrow({
      where: { id },
      include: salaCompleta,
    });
  }

  private async tocar(tx: Tx, id: string) {
    await tx.sala.update({
      where: { id },
      data: { atualizadaEm: new Date() },
    });
  }

  /** Encerra a rodada que acabou e prepara a próxima. Devolve se algo mudou. */
  private async avancar(
    tx: Tx,
    sala: SalaCompleta,
    agora: Date,
  ): Promise<boolean> {
    const r = rodadaAtual(sala);
    if (!r) return false;
    const poucos = sala.participantes.filter((p) => !p.saiuEm).length < 2;
    if (!poucos && !acabou(sala, r, agora)) return false;

    const encerradaEm = r.prazo && r.prazo < agora ? r.prazo : agora;
    await tx.jogada.updateMany({
      where: { rodadaId: r.id, resultado: 'JOGANDO' },
      data: { resultado: 'PERDEU', terminadaEm: encerradaEm },
    });
    await tx.rodada.update({ where: { id: r.id }, data: { encerradaEm } });

    const proxima = sala.rodadas.find((x) => x.ordem === r.ordem + 1);
    if (proxima && !poucos) {
      // Conta a partir de agora: se todos sumirem, a partida espera por eles.
      const comeca = new Date(agora.getTime() + INTERVALO_MS);
      await tx.rodada.update({
        where: { id: proxima.id },
        data: horario(comeca),
      });
    } else {
      // Palavras que não chegaram a ser jogadas não aparecem no placar.
      await tx.rodada.deleteMany({
        where: { salaId: sala.id, encerradaEm: null },
      });
      await tx.sala.update({ where: { id: sala.id }, data: { estado: 'FIM' } });
    }
    return true;
  }

  private async tirar(tx: Tx, sala: SalaCompleta, quem: ParticipanteDaSala) {
    const ficam = sala.participantes.filter(
      (p) => !p.saiuEm && p.id !== quem.id,
    );
    if (ficam.length === 0) {
      await tx.sala.delete({ where: { id: sala.id } });
      return;
    }
    if (sala.estado === 'ESPERA')
      await tx.participante.delete({ where: { id: quem.id } });
    else
      await tx.participante.update({
        where: { id: quem.id },
        data: { saiuEm: new Date() },
      });
    if (sala.anfitriaoId === quem.id)
      await tx.sala.update({
        where: { id: sala.id },
        data: { anfitriaoId: ficam[0].id },
      });
  }
}

const horario = (comecaEm: Date) => ({
  comecaEm,
  prazo: new Date(comecaEm.getTime() + DURACAO_MS),
});

function acabou(sala: SalaCompleta, r: RodadaCompleta, agora: Date): boolean {
  if (!r.prazo || r.prazo <= agora) return true;
  return jogadoresDa(sala, r).every((p) =>
    r.jogadas.some(
      (j) => j.participanteId === p.id && j.resultado !== 'JOGANDO',
    ),
  );
}

function participanteAtivo(sala: SalaCompleta, pessoaId: string) {
  const eu = sala.participantes.find(
    (p) => p.pessoaId === pessoaId && !p.saiuEm,
  );
  // Mesma resposta de sala inexistente: não confirma a existência a quem é de fora.
  if (!eu) throw new NotFoundException(NAO_ENCONTRADA);
  return eu;
}

function exigirAnfitriao(sala: SalaCompleta, eu: ParticipanteDaSala) {
  if (sala.anfitriaoId !== eu.id)
    throw new ForbiddenException('Só quem criou a sala pode fazer isso.');
}

/** Recusas acontecem antes de qualquer gravação da ação. */
const ehRecusa = (erro: unknown) =>
  erro instanceof BadRequestException ||
  erro instanceof ConflictException ||
  erro instanceof ForbiddenException;
