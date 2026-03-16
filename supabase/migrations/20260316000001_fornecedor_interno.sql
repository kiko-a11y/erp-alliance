-- Fornecedor Interno + Link direto de conta_pagar com item de orçamento
-- Permite rastrear margem interna (valor cobrado ao cliente - custo real)

-- 1. Flag para marcar fornecedor como interno (equipe da naSala)
ALTER TABLE public.fornecedores
  ADD COLUMN IF NOT EXISTS is_interno BOOLEAN DEFAULT false;

COMMENT ON COLUMN public.fornecedores.is_interno IS
  'Quando true, indica que é fornecedor interno (equipe naSala). Itens com fornecedor interno geram margem de contribuição.';

-- 2. Link direto de contas_pagar com item específico do orçamento
-- Usado para rastrear custos reais de serviços internos (ex: freela contratado para suporte)
ALTER TABLE public.contas_pagar
  ADD COLUMN IF NOT EXISTS item_orcamento_id UUID REFERENCES public.projeto_itens_orcamento(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_contas_pagar_item_orcamento
  ON public.contas_pagar(item_orcamento_id)
  WHERE item_orcamento_id IS NOT NULL;

COMMENT ON COLUMN public.contas_pagar.item_orcamento_id IS
  'Link direto ao item do orçamento. Usado para custos reais de itens com fornecedor interno.';
