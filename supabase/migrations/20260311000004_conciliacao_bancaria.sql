-- Migration: Conciliacao Bancaria
-- Cria tabelas para importacao de extratos e conciliacao

-- Extrato bancario importado
CREATE TABLE IF NOT EXISTS extratos_bancarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conta_bancaria_id UUID NOT NULL REFERENCES contas_bancarias(id),
  periodo_inicio DATE NOT NULL,
  periodo_fim DATE NOT NULL,
  saldo_inicial BIGINT DEFAULT 0,
  saldo_final BIGINT DEFAULT 0,
  arquivo_nome TEXT,
  total_lancamentos INTEGER DEFAULT 0,
  importado_por UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Lancamentos individuais do extrato
CREATE TABLE IF NOT EXISTS extrato_lancamentos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  extrato_id UUID NOT NULL REFERENCES extratos_bancarios(id) ON DELETE CASCADE,
  data DATE NOT NULL,
  descricao TEXT NOT NULL,
  valor BIGINT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('credito', 'debito')),
  identificador TEXT,
  -- conciliacao
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'conciliado', 'ignorado')),
  conta_pagar_id UUID REFERENCES contas_pagar(id),
  conta_receber_id UUID REFERENCES contas_receber(id),
  conciliado_por UUID REFERENCES auth.users(id),
  conciliado_em TIMESTAMPTZ,
  observacao TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Indices
CREATE INDEX idx_extrato_lanc_extrato ON extrato_lancamentos(extrato_id);
CREATE INDEX idx_extrato_lanc_status ON extrato_lancamentos(status);
CREATE INDEX idx_extrato_lanc_conta_pagar ON extrato_lancamentos(conta_pagar_id);
CREATE INDEX idx_extrato_lanc_conta_receber ON extrato_lancamentos(conta_receber_id);
CREATE INDEX idx_extratos_conta ON extratos_bancarios(conta_bancaria_id);
CREATE INDEX idx_extrato_lanc_data ON extrato_lancamentos(data);
CREATE INDEX idx_extrato_lanc_identificador ON extrato_lancamentos(identificador);

-- RLS
ALTER TABLE extratos_bancarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE extrato_lancamentos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "extratos_financeiro" ON extratos_bancarios
  FOR ALL USING (get_user_role() IN ('financeiro', 'gerente', 'diretoria'));

CREATE POLICY "extrato_lanc_financeiro" ON extrato_lancamentos
  FOR ALL USING (get_user_role() IN ('financeiro', 'gerente', 'diretoria'));
