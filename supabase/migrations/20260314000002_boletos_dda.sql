-- ============================================================
-- Migration: Boletos DDA (via Qive)
-- Tabela para armazenar boletos puxados via DDA da Qive
-- ============================================================

-- ---------- Tipo status boleto ----------
DO $$ BEGIN
  CREATE TYPE public.status_boleto_dda AS ENUM (
    'aberto',
    'pago',
    'vencido',
    'cancelado'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ---------- Tabela boletos_dda ----------
CREATE TABLE IF NOT EXISTS public.boletos_dda (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Identificação
  numero_boleto TEXT,                           -- número/código de barras do boleto
  linha_digitavel TEXT,                         -- linha digitável

  -- Beneficiário (quem recebe / emissor)
  beneficiario_cnpj TEXT NOT NULL,
  beneficiario_razao TEXT,
  beneficiario_fantasia TEXT,

  -- Pagador (a empresa)
  pagador_cnpj TEXT NOT NULL,

  -- Valores (em centavos)
  valor_documento BIGINT NOT NULL DEFAULT 0,    -- valor original
  valor_desconto BIGINT NOT NULL DEFAULT 0,     -- descontos/abatimentos
  valor_mora_multa BIGINT NOT NULL DEFAULT 0,   -- mora + multa
  valor_total BIGINT NOT NULL DEFAULT 0,        -- total a pagar (documento - desconto + mora)

  -- Datas
  data_emissao DATE,
  data_vencimento DATE NOT NULL,

  -- Status
  status public.status_boleto_dda NOT NULL DEFAULT 'aberto',

  -- Associação com contas a pagar
  conta_pagar_id UUID REFERENCES public.contas_pagar(id) ON DELETE SET NULL,

  -- Associação com fornecedor
  fornecedor_id UUID REFERENCES public.fornecedores(id) ON DELETE SET NULL,

  -- Qive metadata
  qive_id TEXT UNIQUE,                          -- ID do boleto na Qive (dedup)
  origem TEXT NOT NULL DEFAULT 'qive',          -- 'qive' ou 'manual'

  -- Observações
  observacoes TEXT,

  -- Audit
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Trigger updated_at ----------
CREATE OR REPLACE FUNCTION public.handle_boletos_dda_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_boletos_dda_updated_at
  BEFORE UPDATE ON public.boletos_dda
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_boletos_dda_updated_at();

-- ---------- Índices ----------
CREATE INDEX IF NOT EXISTS idx_boletos_dda_status ON public.boletos_dda(status);
CREATE INDEX IF NOT EXISTS idx_boletos_dda_vencimento ON public.boletos_dda(data_vencimento);
CREATE INDEX IF NOT EXISTS idx_boletos_dda_beneficiario ON public.boletos_dda(beneficiario_cnpj);
CREATE INDEX IF NOT EXISTS idx_boletos_dda_pagador ON public.boletos_dda(pagador_cnpj);
CREATE INDEX IF NOT EXISTS idx_boletos_dda_qive_id ON public.boletos_dda(qive_id);
CREATE INDEX IF NOT EXISTS idx_boletos_dda_conta_pagar ON public.boletos_dda(conta_pagar_id);

-- ---------- Atualizar cursor na qive_config ----------
-- Adiciona campo para cursor de boletos se não existir
DO $$ BEGIN
  ALTER TABLE public.qive_config ADD COLUMN cursor_boletos TEXT NOT NULL DEFAULT '0';
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- ---------- RLS ----------
ALTER TABLE public.boletos_dda ENABLE ROW LEVEL SECURITY;

CREATE POLICY boletos_dda_select ON public.boletos_dda
  FOR SELECT TO authenticated
  USING (public.get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria'));

CREATE POLICY boletos_dda_insert ON public.boletos_dda
  FOR INSERT TO authenticated
  WITH CHECK (public.get_user_role() IN ('financeiro', 'gerente', 'diretoria'));

CREATE POLICY boletos_dda_update ON public.boletos_dda
  FOR UPDATE TO authenticated
  USING (public.get_user_role() IN ('financeiro', 'gerente', 'diretoria'));

CREATE POLICY boletos_dda_delete ON public.boletos_dda
  FOR DELETE TO authenticated
  USING (public.get_user_role() IN ('gerente', 'diretoria'));

-- ---------- Comentários ----------
COMMENT ON TABLE public.boletos_dda IS 'Boletos recebidos via DDA (Qive) ou cadastro manual';
COMMENT ON COLUMN public.boletos_dda.valor_documento IS 'Valor original do documento em centavos';
COMMENT ON COLUMN public.boletos_dda.valor_total IS 'Valor total a pagar (documento - desconto + mora) em centavos';
