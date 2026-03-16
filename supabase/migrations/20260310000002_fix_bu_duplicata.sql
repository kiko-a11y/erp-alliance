-- ============================================================================
-- Migration: Fix naSala duplicado + UNIQUE constraint em business_units.nome
-- ============================================================================

-- 1. Remover linhas duplicadas de business_units mantendo a mais antiga (menor id)
DELETE FROM public.business_units a
USING public.business_units b
WHERE a.nome = b.nome
  AND a.created_at > b.created_at;

-- 2. Adicionar constraint UNIQUE no nome para evitar duplicatas futuras
ALTER TABLE public.business_units
  ADD CONSTRAINT business_units_nome_key UNIQUE (nome);
