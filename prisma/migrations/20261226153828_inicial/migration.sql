-- CreateEnum
CREATE TYPE "Documento" AS ENUM ('TERMOS', 'PRIVACIDADE');

-- CreateEnum
CREATE TYPE "Resultado" AS ENUM ('JOGANDO', 'GANHOU', 'PERDEU');

-- CreateEnum
CREATE TYPE "EstadoSala" AS ENUM ('ESPERA', 'JOGO', 'FIM');

-- CreateTable
CREATE TABLE "Pessoa" (
    "id" UUID NOT NULL,
    "nome" TEXT NOT NULL,
    "googleSub" TEXT,
    "criadaEm" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Pessoa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sessao" (
    "id" TEXT NOT NULL,
    "pessoaId" UUID NOT NULL,
    "criadaEm" TIMESTAMPTZ NOT NULL,
    "expiraEm" TIMESTAMPTZ NOT NULL,
    "ultimoUsoEm" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "Sessao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EntradaGoogle" (
    "estado" TEXT NOT NULL,
    "provedor" TEXT NOT NULL,
    "verificador" TEXT NOT NULL,
    "nonce" TEXT,
    "voltarPara" TEXT,
    "pessoaId" TEXT,
    "sessaoId" TEXT,
    "criadaEm" TIMESTAMPTZ NOT NULL,
    "expiraEm" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "EntradaGoogle_pkey" PRIMARY KEY ("estado")
);

-- CreateTable
CREATE TABLE "Aceite" (
    "pessoaId" UUID NOT NULL,
    "documento" "Documento" NOT NULL,
    "versao" TEXT NOT NULL,
    "aceitoEm" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Aceite_pkey" PRIMARY KEY ("pessoaId","documento","versao")
);

-- CreateTable
CREATE TABLE "Limite" (
    "chave" TEXT NOT NULL,
    "contagem" INTEGER NOT NULL,
    "expiraEm" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "Limite_pkey" PRIMARY KEY ("chave")
);

-- CreateTable
CREATE TABLE "Palavra" (
    "forma" TEXT NOT NULL,
    "exibicao" TEXT NOT NULL,
    "tamanho" INTEGER NOT NULL,
    "sorteavel" BOOLEAN NOT NULL,

    CONSTRAINT "Palavra_pkey" PRIMARY KEY ("forma")
);

-- CreateTable
CREATE TABLE "PartidaSolo" (
    "id" UUID NOT NULL,
    "pessoaId" UUID NOT NULL,
    "tamanho" INTEGER NOT NULL,
    "resposta" TEXT NOT NULL,
    "palpites" TEXT[],
    "reveladas" INTEGER[],
    "resultado" "Resultado" NOT NULL DEFAULT 'JOGANDO',
    "aberta" BOOLEAN DEFAULT true,
    "criadaEm" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "terminadaEm" TIMESTAMPTZ,

    CONSTRAINT "PartidaSolo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sala" (
    "id" UUID NOT NULL,
    "codigo" TEXT NOT NULL,
    "tamanho" INTEGER NOT NULL,
    "estado" "EstadoSala" NOT NULL DEFAULT 'ESPERA',
    "anfitriaoId" UUID,
    "criadaEm" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadaEm" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Sala_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Participante" (
    "id" UUID NOT NULL,
    "salaId" UUID NOT NULL,
    "pessoaId" UUID NOT NULL,
    "palavra" TEXT,
    "entrouEm" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "saiuEm" TIMESTAMPTZ,

    CONSTRAINT "Participante_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Rodada" (
    "id" UUID NOT NULL,
    "salaId" UUID NOT NULL,
    "ordem" INTEGER NOT NULL,
    "donoId" UUID,
    "resposta" TEXT NOT NULL,
    "comecaEm" TIMESTAMPTZ,
    "prazo" TIMESTAMPTZ,
    "encerradaEm" TIMESTAMPTZ,

    CONSTRAINT "Rodada_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Jogada" (
    "rodadaId" UUID NOT NULL,
    "participanteId" UUID NOT NULL,
    "palpites" TEXT[],
    "resultado" "Resultado" NOT NULL DEFAULT 'JOGANDO',
    "pontos" INTEGER NOT NULL DEFAULT 0,
    "terminadaEm" TIMESTAMPTZ,

    CONSTRAINT "Jogada_pkey" PRIMARY KEY ("rodadaId","participanteId")
);

-- CreateTable
CREATE TABLE "Dica" (
    "id" UUID NOT NULL,
    "rodadaId" UUID NOT NULL,
    "texto" TEXT NOT NULL,
    "criadaEm" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Dica_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Pessoa_googleSub_key" ON "Pessoa"("googleSub");

-- CreateIndex
CREATE INDEX "Sessao_pessoaId_idx" ON "Sessao"("pessoaId");

-- CreateIndex
CREATE INDEX "Sessao_expiraEm_idx" ON "Sessao"("expiraEm");

-- CreateIndex
CREATE INDEX "EntradaGoogle_expiraEm_idx" ON "EntradaGoogle"("expiraEm");

-- CreateIndex
CREATE INDEX "Limite_expiraEm_idx" ON "Limite"("expiraEm");

-- CreateIndex
CREATE INDEX "Palavra_tamanho_sorteavel_idx" ON "Palavra"("tamanho", "sorteavel");

-- CreateIndex
CREATE INDEX "PartidaSolo_pessoaId_terminadaEm_idx" ON "PartidaSolo"("pessoaId", "terminadaEm");

-- CreateIndex
CREATE UNIQUE INDEX "PartidaSolo_pessoaId_tamanho_aberta_key" ON "PartidaSolo"("pessoaId", "tamanho", "aberta");

-- CreateIndex
CREATE UNIQUE INDEX "Sala_codigo_key" ON "Sala"("codigo");

-- CreateIndex
CREATE INDEX "Sala_atualizadaEm_idx" ON "Sala"("atualizadaEm");

-- CreateIndex
CREATE INDEX "Participante_pessoaId_idx" ON "Participante"("pessoaId");

-- CreateIndex
CREATE UNIQUE INDEX "Participante_salaId_pessoaId_key" ON "Participante"("salaId", "pessoaId");

-- CreateIndex
CREATE UNIQUE INDEX "Rodada_salaId_ordem_key" ON "Rodada"("salaId", "ordem");

-- CreateIndex
CREATE INDEX "Dica_rodadaId_idx" ON "Dica"("rodadaId");

-- AddForeignKey
ALTER TABLE "Sessao" ADD CONSTRAINT "Sessao_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "Pessoa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Aceite" ADD CONSTRAINT "Aceite_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "Pessoa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PartidaSolo" ADD CONSTRAINT "PartidaSolo_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "Pessoa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Participante" ADD CONSTRAINT "Participante_salaId_fkey" FOREIGN KEY ("salaId") REFERENCES "Sala"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Participante" ADD CONSTRAINT "Participante_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "Pessoa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rodada" ADD CONSTRAINT "Rodada_salaId_fkey" FOREIGN KEY ("salaId") REFERENCES "Sala"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rodada" ADD CONSTRAINT "Rodada_donoId_fkey" FOREIGN KEY ("donoId") REFERENCES "Participante"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Jogada" ADD CONSTRAINT "Jogada_rodadaId_fkey" FOREIGN KEY ("rodadaId") REFERENCES "Rodada"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Jogada" ADD CONSTRAINT "Jogada_participanteId_fkey" FOREIGN KEY ("participanteId") REFERENCES "Participante"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Dica" ADD CONSTRAINT "Dica_rodadaId_fkey" FOREIGN KEY ("rodadaId") REFERENCES "Rodada"("id") ON DELETE CASCADE ON UPDATE CASCADE;
