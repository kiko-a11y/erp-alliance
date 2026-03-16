-- =============================================
-- Migration: Adiciona tipo_bu 'administrativo' e BU naSala
-- Para receitas administrativas nao atreladas a projetos
-- =============================================

-- 1. Alterar CHECK constraint da coluna tipo_bu em business_units
ALTER TABLE public.business_units
  DROP CONSTRAINT IF EXISTS business_units_tipo_bu_check;

ALTER TABLE public.business_units
  ADD CONSTRAINT business_units_tipo_bu_check
  CHECK (tipo_bu IN ('nsco', 'eventos_cidade', 'complex', 'administrativo'));

-- 2. Inserir BU naSala
INSERT INTO public.business_units (nome, tipo_bu, cidade)
VALUES ('naSala', 'administrativo', 'Belo Horizonte')
ON CONFLICT DO NOTHING;
