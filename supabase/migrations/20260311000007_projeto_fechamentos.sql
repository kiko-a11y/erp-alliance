-- Adiciona flags de fechamento operacional e financeiro aos projetos
-- Ambos devem ser true para o projeto poder ser finalizado

ALTER TABLE public.projetos
  ADD COLUMN fechamento_operacional BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN fechamento_financeiro  BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN public.projetos.fechamento_operacional IS 'Sinaliza que o time de contratações finalizou todos os lançamentos';
COMMENT ON COLUMN public.projetos.fechamento_financeiro IS 'Sinaliza que o time financeiro finalizou todas as conferências';
