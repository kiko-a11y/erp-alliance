-- Migration: Multiplas datas e competencia para projetos
-- Permite que projetos tenham multiplas datas de evento (ex: festival com 8 semanas)
-- e campo de competencia para relatorios mensais.

-- 1. Adicionar campos ao projetos
ALTER TABLE public.projetos
  ADD COLUMN IF NOT EXISTS multiplas_datas BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS competencia TEXT; -- formato YYYY-MM (ex: 2025-06)

COMMENT ON COLUMN public.projetos.multiplas_datas IS 'Se true, projeto tem multiplas datas de evento';
COMMENT ON COLUMN public.projetos.competencia IS 'Mes/ano de competencia para relatorios (formato YYYY-MM)';

-- 2. Tabela de datas do projeto
CREATE TABLE IF NOT EXISTS public.projeto_datas (
  id         UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  projeto_id UUID    NOT NULL REFERENCES public.projetos(id) ON DELETE CASCADE,
  data       DATE    NOT NULL,
  ordem      INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

COMMENT ON TABLE public.projeto_datas IS 'Datas individuais de evento de um projeto (para projetos multi-data)';

-- Indice para busca por projeto
CREATE INDEX IF NOT EXISTS idx_projeto_datas_projeto_id ON public.projeto_datas(projeto_id);

-- RLS
ALTER TABLE public.projeto_datas ENABLE ROW LEVEL SECURITY;

-- Politica: mesma logica de projetos (acesso por BU do usuario)
CREATE POLICY "projeto_datas_select" ON public.projeto_datas
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.projetos p
      JOIN public.user_business_units ubu ON ubu.bu_id = p.bu_id
      WHERE p.id = projeto_datas.projeto_id
        AND ubu.user_id = auth.uid()
    )
  );

CREATE POLICY "projeto_datas_insert" ON public.projeto_datas
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.projetos p
      JOIN public.user_business_units ubu ON ubu.bu_id = p.bu_id
      WHERE p.id = projeto_datas.projeto_id
        AND ubu.user_id = auth.uid()
    )
  );

CREATE POLICY "projeto_datas_update" ON public.projeto_datas
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.projetos p
      JOIN public.user_business_units ubu ON ubu.bu_id = p.bu_id
      WHERE p.id = projeto_datas.projeto_id
        AND ubu.user_id = auth.uid()
    )
  );

CREATE POLICY "projeto_datas_delete" ON public.projeto_datas
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.projetos p
      JOIN public.user_business_units ubu ON ubu.bu_id = p.bu_id
      WHERE p.id = projeto_datas.projeto_id
        AND ubu.user_id = auth.uid()
    )
  );
