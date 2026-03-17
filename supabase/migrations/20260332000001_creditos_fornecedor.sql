-- Créditos com Fornecedores (savings de baixa direta)
-- Quando o cliente paga direto ao fornecedor e há saving, a naSala fica com um crédito a receber

CREATE TABLE IF NOT EXISTS creditos_fornecedor (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fornecedor_id UUID NOT NULL REFERENCES fornecedores(id),
  projeto_id UUID NOT NULL REFERENCES projetos(id),
  item_orcamento_id UUID REFERENCES projeto_itens_orcamento(id),
  bu_id UUID REFERENCES business_units(id),
  valor BIGINT NOT NULL DEFAULT 0,          -- valor total do crédito em centavos
  valor_utilizado BIGINT NOT NULL DEFAULT 0, -- quanto já foi baixado
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'parcial', 'quitado')),
  origem TEXT NOT NULL DEFAULT 'saving_baixa_direta',
  observacao TEXT,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS credito_fornecedor_movimentos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  credito_id UUID NOT NULL REFERENCES creditos_fornecedor(id) ON DELETE CASCADE,
  valor BIGINT NOT NULL DEFAULT 0,           -- valor da movimentação em centavos
  tipo TEXT NOT NULL CHECK (tipo IN ('recebimento_caixa', 'desconto_pagamento')),
  conta_pagar_id UUID REFERENCES contas_pagar(id),       -- se descontou de um pagamento
  conta_bancaria_id UUID REFERENCES contas_bancarias(id), -- se recebeu em conta
  data DATE NOT NULL DEFAULT CURRENT_DATE,
  observacao TEXT,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Trigger para atualizar valor_utilizado e status automaticamente
CREATE OR REPLACE FUNCTION update_credito_fornecedor_saldo()
RETURNS TRIGGER AS $$
DECLARE
  total_usado BIGINT;
  total_credito BIGINT;
BEGIN
  SELECT COALESCE(SUM(valor), 0) INTO total_usado
  FROM credito_fornecedor_movimentos
  WHERE credito_id = COALESCE(NEW.credito_id, OLD.credito_id);

  SELECT valor INTO total_credito
  FROM creditos_fornecedor
  WHERE id = COALESCE(NEW.credito_id, OLD.credito_id);

  UPDATE creditos_fornecedor
  SET
    valor_utilizado = total_usado,
    status = CASE
      WHEN total_usado >= total_credito THEN 'quitado'
      WHEN total_usado > 0 THEN 'parcial'
      ELSE 'pendente'
    END
  WHERE id = COALESCE(NEW.credito_id, OLD.credito_id);

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_credito_mov_saldo
AFTER INSERT OR UPDATE OR DELETE ON credito_fornecedor_movimentos
FOR EACH ROW EXECUTE FUNCTION update_credito_fornecedor_saldo();

-- Indices
CREATE INDEX IF NOT EXISTS idx_creditos_fornecedor_fornecedor ON creditos_fornecedor(fornecedor_id);
CREATE INDEX IF NOT EXISTS idx_creditos_fornecedor_projeto ON creditos_fornecedor(projeto_id);
CREATE INDEX IF NOT EXISTS idx_creditos_fornecedor_status ON creditos_fornecedor(status);
CREATE INDEX IF NOT EXISTS idx_credito_mov_credito ON credito_fornecedor_movimentos(credito_id);

-- RLS
ALTER TABLE creditos_fornecedor ENABLE ROW LEVEL SECURITY;
ALTER TABLE credito_fornecedor_movimentos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "creditos_fornecedor_all" ON creditos_fornecedor FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "credito_mov_all" ON credito_fornecedor_movimentos FOR ALL USING (true) WITH CHECK (true);

COMMENT ON TABLE creditos_fornecedor IS 'Créditos (savings) que fornecedores devem à naSala, originados de baixa direta';
COMMENT ON TABLE credito_fornecedor_movimentos IS 'Movimentações de baixa dos créditos (recebimento em caixa ou desconto em pagamento)';
