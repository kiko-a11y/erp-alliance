-- ============================================================
-- Migration: Modelo de Faturamento nSco/nSco SP
-- Adiciona fee%, imposto%, forma de faturamento e BV
-- ============================================================

-- 1. Projeto: percentuais de fee e imposto (só para BUs nsco)
ALTER TABLE public.projetos
  ADD COLUMN IF NOT EXISTS fee_percentual NUMERIC(6,2) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS imposto_percentual NUMERIC(6,2) DEFAULT NULL;

COMMENT ON COLUMN public.projetos.fee_percentual IS 'Percentual de honorários/fee do projeto (ex: 15.00 = 15%). Usado apenas por BUs tipo nsco.';
COMMENT ON COLUMN public.projetos.imposto_percentual IS 'Percentual de encargos/impostos (ex: 16.33 = 16.33%). Usado apenas por BUs tipo nsco.';

-- 2. Itens de orçamento: forma de faturamento e BV
ALTER TABLE public.projeto_itens_orcamento
  ADD COLUMN IF NOT EXISTS forma_faturamento TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS bv_percentual NUMERIC(6,2) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS bv_valor BIGINT DEFAULT NULL;

-- Constraint para valores válidos de forma_faturamento
ALTER TABLE public.projeto_itens_orcamento
  ADD CONSTRAINT chk_forma_faturamento
  CHECK (forma_faturamento IS NULL OR forma_faturamento IN (
    'pagamento_direto',
    'pagamento_via_agencia',
    'custo_agencia',
    'despesa_comprovar'
  ));

COMMENT ON COLUMN public.projeto_itens_orcamento.forma_faturamento IS 'Tipo de faturamento: pagamento_direto, pagamento_via_agencia, custo_agencia, despesa_comprovar';
COMMENT ON COLUMN public.projeto_itens_orcamento.bv_percentual IS 'Bonificação de Veiculação em percentual (ex: 10.00 = 10%)';
COMMENT ON COLUMN public.projeto_itens_orcamento.bv_valor IS 'Bonificação de Veiculação em centavos (valor absoluto)';

-- 3. Índice parcial para itens com forma_faturamento definida
CREATE INDEX IF NOT EXISTS idx_pio_forma_faturamento
  ON public.projeto_itens_orcamento (forma_faturamento)
  WHERE forma_faturamento IS NOT NULL;
