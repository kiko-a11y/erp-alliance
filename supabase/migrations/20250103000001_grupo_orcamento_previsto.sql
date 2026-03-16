-- Migration: Adicionar orcamento_previsto por grupo de custos
-- Permite alocar o budget total do projeto em cada grupo de despesas

ALTER TABLE public.projeto_grupos
ADD COLUMN orcamento_previsto BIGINT NOT NULL DEFAULT 0;

COMMENT ON COLUMN public.projeto_grupos.orcamento_previsto
IS 'Orcamento previsto do grupo em centavos';
