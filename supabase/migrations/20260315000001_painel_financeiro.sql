-- ============================================================
-- Migration: Painel Financeiro
-- Campos adicionais para gestão de pagamentos pelo financeiro
-- ============================================================

-- ---------- Responsável pelo pagamento ----------
DO $$ BEGIN
  ALTER TABLE public.contas_pagar ADD COLUMN responsavel_id UUID REFERENCES public.users(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- ---------- Data real de pagamento (quando foi efetivamente pago) ----------
DO $$ BEGIN
  ALTER TABLE public.contas_pagar ADD COLUMN data_pagamento_real DATE;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- ---------- Lote de pagamento (agrupar pagamentos da semana) ----------
DO $$ BEGIN
  ALTER TABLE public.contas_pagar ADD COLUMN lote_pagamento TEXT;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- ---------- Parcela info (pra agrupar visualmente) ----------
DO $$ BEGIN
  ALTER TABLE public.contas_pagar ADD COLUMN parcela_numero INTEGER;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.contas_pagar ADD COLUMN parcela_total INTEGER;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- ---------- Índices ----------
CREATE INDEX IF NOT EXISTS idx_contas_pagar_responsavel ON public.contas_pagar(responsavel_id);
CREATE INDEX IF NOT EXISTS idx_contas_pagar_lote ON public.contas_pagar(lote_pagamento);
CREATE INDEX IF NOT EXISTS idx_contas_pagar_data_pgto_real ON public.contas_pagar(data_pagamento_real);
CREATE INDEX IF NOT EXISTS idx_contas_pagar_principal_parcela ON public.contas_pagar(conta_pagar_principal_id, parcela_numero);

-- ---------- Comentários ----------
COMMENT ON COLUMN public.contas_pagar.responsavel_id IS 'Membro do financeiro responsável por processar este pagamento';
COMMENT ON COLUMN public.contas_pagar.data_pagamento_real IS 'Data em que o pagamento foi efetivamente realizado';
COMMENT ON COLUMN public.contas_pagar.lote_pagamento IS 'Identificador do lote semanal (ex: LOTE-2026-S12)';
COMMENT ON COLUMN public.contas_pagar.parcela_numero IS 'Número da parcela (1, 2, 3...)';
COMMENT ON COLUMN public.contas_pagar.parcela_total IS 'Total de parcelas';
