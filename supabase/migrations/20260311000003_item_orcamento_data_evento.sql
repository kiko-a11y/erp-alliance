-- Migration: Adiciona campo de data do evento aos itens de orcamento
-- Permite vincular cada item a uma data especifica do projeto (multi-data)
-- NULL = "Custo Fixo" (para projetos multi-data) ou data implicita do projeto (single-data)

ALTER TABLE public.projeto_itens_orcamento
  ADD COLUMN IF NOT EXISTS projeto_data_id UUID REFERENCES public.projeto_datas(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.projeto_itens_orcamento.projeto_data_id
  IS 'Referencia a data do evento (projeto_datas). NULL = custo fixo ou data unica do projeto.';

CREATE INDEX IF NOT EXISTS idx_pio_projeto_data_id
  ON public.projeto_itens_orcamento(projeto_data_id);
