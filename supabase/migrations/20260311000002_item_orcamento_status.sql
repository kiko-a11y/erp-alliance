-- Adiciona coluna status_item na tabela de itens de orcamento
ALTER TABLE public.projeto_itens_orcamento
  ADD COLUMN status_item TEXT NOT NULL DEFAULT 'orcando'
  CHECK (status_item IN ('orcando', 'fechado', 'cancelado'));
