-- ============================================================
-- Migration: Captura Automática de NFs + ISS + Pagamento via NF
-- Expande notas_fiscais com campos de impostos e ISS
-- Expande contas_pagar com vínculo a NF e ISS retido
-- ============================================================

-- ============================================================
-- 1. Expandir notas_fiscais com campos de impostos
-- ============================================================

ALTER TABLE public.notas_fiscais
  ADD COLUMN IF NOT EXISTS tipo_nf TEXT DEFAULT 'produto',
  ADD COLUMN IF NOT EXISTS municipio_emitente TEXT,
  ADD COLUMN IF NOT EXISTS uf_emitente TEXT,
  ADD COLUMN IF NOT EXISTS iss_aliquota NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS iss_valor BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS iss_retido BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS icms_valor BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pis_valor BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cofins_valor BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS valor_liquido BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS descricao_servico TEXT,
  ADD COLUMN IF NOT EXISTS fornecedor_id UUID REFERENCES public.fornecedores(id),
  ADD COLUMN IF NOT EXISTS itens_json JSONB;

-- Constraint tipo_nf
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'notas_fiscais_tipo_nf_check'
  ) THEN
    ALTER TABLE public.notas_fiscais
      ADD CONSTRAINT notas_fiscais_tipo_nf_check
      CHECK (tipo_nf IN ('servico', 'produto', 'misto'));
  END IF;
END $$;

-- Adicionar 'programada' ao CHECK de status
-- Dropar constraint existente e recriar
ALTER TABLE public.notas_fiscais DROP CONSTRAINT IF EXISTS notas_fiscais_status_check;
ALTER TABLE public.notas_fiscais
  ADD CONSTRAINT notas_fiscais_status_check
  CHECK (status IN ('pendente', 'validada', 'rejeitada', 'programada'));

-- Índices
CREATE INDEX IF NOT EXISTS idx_notas_fiscais_fornecedor ON public.notas_fiscais(fornecedor_id);
CREATE INDEX IF NOT EXISTS idx_notas_fiscais_tipo_nf ON public.notas_fiscais(tipo_nf);

-- ============================================================
-- 2. Expandir contas_pagar com vínculo a NF e ISS
-- ============================================================

ALTER TABLE public.contas_pagar
  ADD COLUMN IF NOT EXISTS nf_recebida_id UUID REFERENCES public.notas_fiscais(id),
  ADD COLUMN IF NOT EXISTS iss_retido BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS iss_valor BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_iss_municipio BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS conta_pagar_principal_id UUID REFERENCES public.contas_pagar(id);

-- Índices
CREATE INDEX IF NOT EXISTS idx_contas_pagar_nf_recebida ON public.contas_pagar(nf_recebida_id);
CREATE INDEX IF NOT EXISTS idx_contas_pagar_principal ON public.contas_pagar(conta_pagar_principal_id);

-- ============================================================
-- 3. Trigger: Auto-match fornecedor por CNPJ no INSERT
-- ============================================================

CREATE OR REPLACE FUNCTION public.match_fornecedor_by_cnpj()
RETURNS TRIGGER AS $$
BEGIN
  -- Se tem emitente_cnpj mas não tem fornecedor_id, tenta fazer match
  IF NEW.emitente_cnpj IS NOT NULL AND NEW.fornecedor_id IS NULL THEN
    SELECT id INTO NEW.fornecedor_id
    FROM public.fornecedores
    WHERE cnpj = NEW.emitente_cnpj
      AND ativo = true
    LIMIT 1;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger no INSERT e UPDATE (caso atualize emitente_cnpj)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_match_fornecedor_cnpj'
  ) THEN
    CREATE TRIGGER trg_match_fornecedor_cnpj
      BEFORE INSERT OR UPDATE OF emitente_cnpj ON public.notas_fiscais
      FOR EACH ROW EXECUTE FUNCTION public.match_fornecedor_by_cnpj();
  END IF;
END $$;

-- ============================================================
-- 4. RLS: permitir operacional programar pagamento via NF
-- (update na notas_fiscais para mudar status para 'programada')
-- ============================================================

-- Política de UPDATE para incluir operacional (programar pagamento)
-- A tabela notas_fiscais já tem RLS da migration original.
-- Precisamos garantir que operacional pode fazer UPDATE de status.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'notas_fiscais' AND policyname = 'nf_recebida_update_status'
  ) THEN
    CREATE POLICY "nf_recebida_update_status"
      ON public.notas_fiscais FOR UPDATE
      TO authenticated USING (
        (SELECT role FROM public.users WHERE id = auth.uid())
        IN ('operacional', 'financeiro', 'gerente', 'diretoria')
      );
  END IF;
END $$;

-- Política de INSERT para incluir operacional (bulk import)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'notas_fiscais' AND policyname = 'nf_recebida_insert_all'
  ) THEN
    CREATE POLICY "nf_recebida_insert_all"
      ON public.notas_fiscais FOR INSERT
      TO authenticated WITH CHECK (
        (SELECT role FROM public.users WHERE id = auth.uid())
        IN ('operacional', 'financeiro', 'gerente', 'diretoria')
      );
  END IF;
END $$;
