-- Rateio de despesas recorrentes por BU
-- Mesmo padrão do rateio_bus de funcionários
-- Formato JSONB: { "bu_id_1": 60, "bu_id_2": 30, "bu_id_3": 10 }
-- Soma dos percentuais deve ser 100
ALTER TABLE public.despesas_recorrentes
  ADD COLUMN IF NOT EXISTS rateio_bus JSONB;

COMMENT ON COLUMN public.despesas_recorrentes.rateio_bus IS 'Rateio percentual por BU. Se preenchido, a despesa é distribuída entre as BUs na geração mensal. Formato: {"bu_id": percentual}. Soma deve ser 100%.';
