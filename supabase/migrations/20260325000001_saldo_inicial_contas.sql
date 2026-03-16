-- Migration: Saldo inicial das contas bancarias + categoria Capital Social
-- Permite registrar o saldo que a conta ja tinha antes de comecar a usar o ERP

-- 1. Adicionar campo saldo_inicial na tabela contas_bancarias
ALTER TABLE public.contas_bancarias
  ADD COLUMN IF NOT EXISTS saldo_inicial BIGINT DEFAULT 0;

COMMENT ON COLUMN public.contas_bancarias.saldo_inicial
  IS 'Saldo inicial da conta em centavos, antes de comecar a usar o sistema';

-- 2. Adicionar campo data_saldo_inicial para referencia
ALTER TABLE public.contas_bancarias
  ADD COLUMN IF NOT EXISTS data_saldo_inicial DATE;

COMMENT ON COLUMN public.contas_bancarias.data_saldo_inicial
  IS 'Data de referencia do saldo inicial';

-- 3. Adicionar categorias de aporte/capital social no plano de contas admin
INSERT INTO public.plano_contas_admin (codigo, nome, tipo, grupo, ativo, ordem)
VALUES
  ('REC-003', 'Aporte de Socios / Capital Social', 'receita', 'Capital', true, 103),
  ('REC-004', 'Emprestimo Bancario', 'receita', 'Capital', true, 104)
ON CONFLICT (codigo) DO NOTHING;
