-- =============================================
-- Discriminação de Impostos: ISS, IRRF, PIS, COFINS, CSLL
-- =============================================

-- 1. Contas a Pagar: adicionar impostos federais (ISS já existe)
ALTER TABLE contas_pagar
  ADD COLUMN IF NOT EXISTS irrf_retido BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS irrf_valor BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pis_retido BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS pis_valor BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cofins_retido BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS cofins_valor BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS csll_retido BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS csll_valor BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tipo_retencao TEXT;  -- 'iss_municipio','irrf','pis','cofins','csll'

-- 2. Contas a Receber: adicionar todos os impostos
ALTER TABLE contas_receber
  ADD COLUMN IF NOT EXISTS iss_retido BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS iss_valor BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS irrf_retido BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS irrf_valor BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pis_retido BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS pis_valor BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cofins_retido BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS cofins_valor BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS csll_retido BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS csll_valor BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS valor_retencoes BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS valor_liquido BIGINT DEFAULT 0;

-- 3. NFs Emitidas: adicionar campos fiscais
ALTER TABLE notas_fiscais_emitidas
  ADD COLUMN IF NOT EXISTS iss_aliquota NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS iss_valor BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pis_valor BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cofins_valor BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS irrf_valor BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS csll_valor BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS valor_liquido BIGINT DEFAULT 0;

-- 4. NFs Recebidas: adicionar IRRF e CSLL (ISS, PIS, COFINS já existem)
ALTER TABLE notas_fiscais
  ADD COLUMN IF NOT EXISTS irrf_valor BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS csll_valor BIGINT DEFAULT 0;

-- 5. Trigger: auto-calcular valor_retencoes e valor_liquido em contas_receber
CREATE OR REPLACE FUNCTION fn_conta_receber_calc_retencoes()
RETURNS TRIGGER AS $$
BEGIN
  NEW.valor_retencoes := 0;
  IF NEW.iss_retido THEN NEW.valor_retencoes := NEW.valor_retencoes + COALESCE(NEW.iss_valor, 0); END IF;
  IF NEW.irrf_retido THEN NEW.valor_retencoes := NEW.valor_retencoes + COALESCE(NEW.irrf_valor, 0); END IF;
  IF NEW.pis_retido THEN NEW.valor_retencoes := NEW.valor_retencoes + COALESCE(NEW.pis_valor, 0); END IF;
  IF NEW.cofins_retido THEN NEW.valor_retencoes := NEW.valor_retencoes + COALESCE(NEW.cofins_valor, 0); END IF;
  IF NEW.csll_retido THEN NEW.valor_retencoes := NEW.valor_retencoes + COALESCE(NEW.csll_valor, 0); END IF;
  NEW.valor_liquido := COALESCE(NEW.valor, 0) - NEW.valor_retencoes;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_conta_receber_retencoes ON contas_receber;
CREATE TRIGGER trg_conta_receber_retencoes
  BEFORE INSERT OR UPDATE ON contas_receber
  FOR EACH ROW
  EXECUTE FUNCTION fn_conta_receber_calc_retencoes();
