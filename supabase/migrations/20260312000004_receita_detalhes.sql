-- Adiciona coluna detalhes JSONB para armazenar
-- pessoas/TM (público) ou lista de patrocinadores
ALTER TABLE public.projeto_receitas
  ADD COLUMN IF NOT EXISTS detalhes JSONB;
