-- Migration: Substituir BV por Saving nos itens de orçamento
-- BV (Bonificação de Veiculação) → Saving
-- Novos campos: tem_saving, saving_valor, saving_fornecedor_recebe

-- 1. Adicionar novos campos de saving
ALTER TABLE public.projeto_itens_orcamento
  ADD COLUMN IF NOT EXISTS tem_saving BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS saving_valor BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS saving_fornecedor_recebe BOOLEAN DEFAULT FALSE;

-- 2. Migrar dados existentes de BV para saving (se houver)
UPDATE public.projeto_itens_orcamento
SET
  tem_saving = TRUE,
  saving_valor = COALESCE(bv_valor, 0)
WHERE bv_valor IS NOT NULL AND bv_valor > 0;

UPDATE public.projeto_itens_orcamento
SET
  tem_saving = TRUE,
  saving_valor = ROUND(
    (qtd_orcado * dias_orcado * valor_unitario_orcado) * (bv_percentual / 100.0)
  )
WHERE bv_percentual IS NOT NULL AND bv_percentual > 0
  AND (bv_valor IS NULL OR bv_valor = 0);

-- 3. Remover colunas antigas de BV
ALTER TABLE public.projeto_itens_orcamento
  DROP COLUMN IF EXISTS bv_percentual,
  DROP COLUMN IF EXISTS bv_valor;

-- 4. Comentários
COMMENT ON COLUMN public.projeto_itens_orcamento.tem_saving IS 'Indica se o pagamento tem saving';
COMMENT ON COLUMN public.projeto_itens_orcamento.saving_valor IS 'Valor do saving em centavos';
COMMENT ON COLUMN public.projeto_itens_orcamento.saving_fornecedor_recebe IS 'Se true, fornecedor recebe direto do cliente e fica com crédito para a naSala';
