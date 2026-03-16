-- Migration: Novos campos para funcionarios
-- area, nivel, rateio por BU, 13o, VT, VR, regime tributário

ALTER TABLE public.funcionarios
  ADD COLUMN IF NOT EXISTS area TEXT,
  ADD COLUMN IF NOT EXISTS nivel TEXT DEFAULT '-',
  ADD COLUMN IF NOT EXISTS rateio_bus JSONB DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS tem_decimo_terceiro BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS vale_transporte BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS vale_refeicao BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS regime_tributario TEXT DEFAULT 'simples';

COMMENT ON COLUMN public.funcionarios.area IS 'Área padronizada (Adm / Financeiro, Arquitetura, etc.)';
COMMENT ON COLUMN public.funcionarios.nivel IS 'Nível (-, 1, 2, 3)';
COMMENT ON COLUMN public.funcionarios.rateio_bus IS 'Rateio % por BU quando alocado na naSala. Ex: {"bu_id_1": 30, "bu_id_2": 70}';
COMMENT ON COLUMN public.funcionarios.tem_decimo_terceiro IS 'Se o funcionário tem direito a 13o salário';
COMMENT ON COLUMN public.funcionarios.vale_transporte IS 'Valor mensal de VT em centavos';
COMMENT ON COLUMN public.funcionarios.vale_refeicao IS 'Valor mensal de VR em centavos';
COMMENT ON COLUMN public.funcionarios.regime_tributario IS 'Regime tributário: simples, presumido ou real';
