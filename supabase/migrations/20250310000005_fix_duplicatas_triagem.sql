-- Migration: Corrigir duplicatas de templates + Adicionar triagem semanal
-- Kiko roda manualmente no SQL Editor do Supabase

-- ============================================================================
-- 1. LIMPAR DUPLICATAS DE SUBGRUPO TEMPLATES
-- Mantém apenas o registro mais antigo de cada (grupo_template_id, nome)
-- ============================================================================

DELETE FROM public.projeto_subgrupo_template
WHERE id NOT IN (
  SELECT DISTINCT ON (grupo_template_id, nome) id
  FROM public.projeto_subgrupo_template
  ORDER BY grupo_template_id, nome, id ASC
);

-- ============================================================================
-- 2. LIMPAR DUPLICATAS DE GRUPO TEMPLATES
-- Mantém apenas o registro mais antigo de cada (tipo_bu, numero)
-- ============================================================================

-- Primeiro, atualizar os subgrupo_template que referenciam grupos duplicados
-- para apontar para o grupo original (o mais antigo)
DO $$
DECLARE
  rec RECORD;
BEGIN
  FOR rec IN
    SELECT g_dup.id AS dup_id, g_orig.id AS orig_id
    FROM public.projeto_grupo_template g_dup
    JOIN (
      SELECT DISTINCT ON (tipo_bu, numero) id, tipo_bu, numero
      FROM public.projeto_grupo_template
      ORDER BY tipo_bu, numero, id ASC
    ) g_orig ON g_orig.tipo_bu = g_dup.tipo_bu AND g_orig.numero = g_dup.numero
    WHERE g_dup.id != g_orig.id
  LOOP
    UPDATE public.projeto_subgrupo_template
    SET grupo_template_id = rec.orig_id
    WHERE grupo_template_id = rec.dup_id;

    DELETE FROM public.projeto_grupo_template WHERE id = rec.dup_id;
  END LOOP;
END $$;

-- Agora remover subgrupo_template duplicados que possam ter surgido do merge
DELETE FROM public.projeto_subgrupo_template
WHERE id NOT IN (
  SELECT DISTINCT ON (grupo_template_id, nome) id
  FROM public.projeto_subgrupo_template
  ORDER BY grupo_template_id, nome, id ASC
);

-- ============================================================================
-- 3. LIMPAR DUPLICATAS NOS PROJETOS JA CRIADOS
-- Se projetos existentes tiverem grupos/subgrupos duplicados,
-- precisamos manter apenas um de cada.
-- ============================================================================

-- Subgrupos duplicados dentro do mesmo grupo
DELETE FROM public.projeto_subgrupos
WHERE id NOT IN (
  SELECT DISTINCT ON (grupo_id, nome) id
  FROM public.projeto_subgrupos
  ORDER BY grupo_id, nome, id ASC
);

-- Grupos duplicados dentro do mesmo projeto
-- Primeiro mover subgrupos orphans para o grupo original
DO $$
DECLARE
  rec RECORD;
BEGIN
  FOR rec IN
    SELECT g_dup.id AS dup_id, g_orig.id AS orig_id
    FROM public.projeto_grupos g_dup
    JOIN (
      SELECT DISTINCT ON (projeto_id, numero) id, projeto_id, numero
      FROM public.projeto_grupos
      ORDER BY projeto_id, numero, id ASC
    ) g_orig ON g_orig.projeto_id = g_dup.projeto_id AND g_orig.numero = g_dup.numero
    WHERE g_dup.id != g_orig.id
  LOOP
    -- Mover subgrupos que nao existem no grupo original
    UPDATE public.projeto_subgrupos
    SET grupo_id = rec.orig_id
    WHERE grupo_id = rec.dup_id
      AND nome NOT IN (
        SELECT nome FROM public.projeto_subgrupos WHERE grupo_id = rec.orig_id
      );

    -- Atualizar contas_pagar que referenciam subgrupos do grupo duplicado
    UPDATE public.contas_pagar cp
    SET projeto_subgrupo_id = (
      SELECT ps_orig.id
      FROM public.projeto_subgrupos ps_dup
      JOIN public.projeto_subgrupos ps_orig
        ON ps_orig.grupo_id = rec.orig_id AND ps_orig.nome = ps_dup.nome
      WHERE ps_dup.id = cp.projeto_subgrupo_id
        AND ps_dup.grupo_id = rec.dup_id
    )
    WHERE cp.projeto_subgrupo_id IN (
      SELECT id FROM public.projeto_subgrupos WHERE grupo_id = rec.dup_id
    );

    -- Deletar subgrupos restantes do grupo duplicado
    DELETE FROM public.projeto_subgrupos WHERE grupo_id = rec.dup_id;

    -- Deletar o grupo duplicado
    DELETE FROM public.projeto_grupos WHERE id = rec.dup_id;
  END LOOP;
END $$;

-- Limpar subgrupos duplicados que possam restar apos merge
DELETE FROM public.projeto_subgrupos
WHERE id NOT IN (
  SELECT DISTINCT ON (grupo_id, nome) id
  FROM public.projeto_subgrupos
  ORDER BY grupo_id, nome, id ASC
);

-- ============================================================================
-- 4. ADICIONAR UNIQUE CONSTRAINTS PARA PREVENIR DUPLICATAS FUTURAS
-- ============================================================================

ALTER TABLE public.projeto_grupo_template
ADD CONSTRAINT uq_grupo_template_tipo_numero UNIQUE (tipo_bu, numero);

ALTER TABLE public.projeto_subgrupo_template
ADD CONSTRAINT uq_subgrupo_template_grupo_nome UNIQUE (grupo_template_id, nome);

ALTER TABLE public.projeto_grupos
ADD CONSTRAINT uq_projeto_grupo_numero UNIQUE (projeto_id, numero);

ALTER TABLE public.projeto_subgrupos
ADD CONSTRAINT uq_projeto_subgrupo_nome UNIQUE (grupo_id, nome);

-- ============================================================================
-- 5. TRIAGEM SEMANAL — Financeiro marca pagamentos para aprovacao
-- ============================================================================

ALTER TABLE public.contas_pagar
ADD COLUMN triado BOOLEAN DEFAULT false,
ADD COLUMN triado_em TIMESTAMPTZ,
ADD COLUMN triado_por UUID REFERENCES public.users(id);

COMMENT ON COLUMN public.contas_pagar.triado IS 'Marcado pelo financeiro para aprovacao nesta semana';
COMMENT ON COLUMN public.contas_pagar.triado_em IS 'Data/hora em que foi marcado para triagem';
COMMENT ON COLUMN public.contas_pagar.triado_por IS 'Usuario que marcou para triagem';

-- Indice para filtrar rapidamente os triados pendentes
CREATE INDEX idx_contas_pagar_triado ON public.contas_pagar (triado)
WHERE triado = true AND status = 'pendente';
