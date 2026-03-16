-- Migration: Reestruturar quadros → fluxos por BU + tabela projeto_membros
--
-- 1. Adicionar coluna fluxo em business_units
-- 2. Migrar operacoes.quadro de 'atendimento'/'geral' para fluxos
-- 3. Criar tabela projeto_membros
-- 4. Unificar status das operacoes

-- ============================================================
-- 1. Coluna fluxo em business_units
-- ============================================================

ALTER TABLE public.business_units
  ADD COLUMN IF NOT EXISTS fluxo TEXT;

COMMENT ON COLUMN public.business_units.fluxo IS 'Fluxo (board) vinculado: fluxo_nsco, fluxo_ns_eventos, fluxo_cidade. NULL = sem board.';

-- Preencher fluxo baseado no nome da BU
UPDATE public.business_units SET fluxo = 'fluxo_nsco' WHERE nome ILIKE '%nsco%' OR nome ILIKE '%nSco%';
UPDATE public.business_units SET fluxo = 'fluxo_ns_eventos' WHERE nome ILIKE '%nS Eventos%' OR nome ILIKE '%ns eventos%';
UPDATE public.business_units SET fluxo = 'fluxo_cidade' WHERE nome ILIKE '%cidade%' AND fluxo IS NULL;
-- Complex e Administrativo ficam sem fluxo (NULL)

-- ============================================================
-- 2. Migrar operacoes.quadro para novos valores
-- ============================================================

-- 2a. Migrar status do quadro atendimento para os status unificados
UPDATE public.operacoes SET status = 'validacao' WHERE status = 'novo_briefing';
UPDATE public.operacoes SET status = 'proximo_evento' WHERE status = 'em_andamento';
UPDATE public.operacoes SET status = 'entregue' WHERE status IN ('concluido', 'administrativo');

-- 2b. Migrar quadro baseado na bu_id
UPDATE public.operacoes o
SET quadro = bu.fluxo
FROM public.business_units bu
WHERE o.bu_id = bu.id AND bu.fluxo IS NOT NULL;

-- 2c. Operacoes sem bu_id ou com BU sem fluxo → default fluxo_nsco
UPDATE public.operacoes SET quadro = 'fluxo_nsco'
WHERE quadro NOT IN ('fluxo_nsco', 'fluxo_ns_eventos', 'fluxo_cidade');

-- ============================================================
-- 3. Tabela projeto_membros
-- ============================================================

CREATE TABLE IF NOT EXISTS public.projeto_membros (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  projeto_id UUID NOT NULL REFERENCES public.projetos(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN (
    'responsavel_geral', 'planejamento', 'criacao', 'arquitetura', 'producao', 'squad'
  )),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(projeto_id, user_id, role)
);

CREATE INDEX IF NOT EXISTS idx_projeto_membros_projeto ON public.projeto_membros(projeto_id);
CREATE INDEX IF NOT EXISTS idx_projeto_membros_user ON public.projeto_membros(user_id);
CREATE INDEX IF NOT EXISTS idx_projeto_membros_role ON public.projeto_membros(role);

COMMENT ON TABLE public.projeto_membros IS 'Membros do squad de cada projeto com seus papéis';

-- RLS
ALTER TABLE public.projeto_membros ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read projeto_membros"
  ON public.projeto_membros FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert projeto_membros"
  ON public.projeto_membros FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update projeto_membros"
  ON public.projeto_membros FOR UPDATE
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can delete projeto_membros"
  ON public.projeto_membros FOR DELETE
  TO authenticated
  USING (true);

-- ============================================================
-- 4. Indices adicionais
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_operacoes_quadro ON public.operacoes(quadro);
