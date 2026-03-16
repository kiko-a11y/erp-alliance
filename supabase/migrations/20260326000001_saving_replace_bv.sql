-- Migration: Adicionar campos de Saving nos itens de orçamento
-- Novos campos: tem_saving, saving_valor, saving_fornecedor_recebe

-- 1. Adicionar novos campos de saving
ALTER TABLE public.projeto_itens_orcamento
  ADD COLUMN IF NOT EXISTS tem_saving BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS saving_valor BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS saving_fornecedor_recebe BOOLEAN DEFAULT FALSE;

-- 2. Comentários
COMMENT ON COLUMN public.projeto_itens_orcamento.tem_saving IS 'Indica se o pagamento tem saving';
COMMENT ON COLUMN public.projeto_itens_orcamento.saving_valor IS 'Valor do saving em centavos';
COMMENT ON COLUMN public.projeto_itens_orcamento.saving_fornecedor_recebe IS 'Se true, fornecedor recebe direto do cliente e fica com crédito para a naSala';
