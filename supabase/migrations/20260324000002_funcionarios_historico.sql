-- Migration: Histórico de alterações de funcionários
-- Registra reajustes, mudanças de cargo e desligamentos

ALTER TABLE public.funcionarios
  ADD COLUMN IF NOT EXISTS historico JSONB DEFAULT '[]';

COMMENT ON COLUMN public.funcionarios.historico IS 'Array de eventos: [{tipo, data, de, para, ...}]';
