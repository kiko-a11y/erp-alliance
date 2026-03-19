-- Módulo: Cartões Corporativos
-- Gestão de cartões de crédito corporativos com importação de faturas

-- 1. Tabela de cartões
CREATE TABLE IF NOT EXISTS cartoes_corporativos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL,
  ultimos_digitos TEXT,
  bandeira TEXT DEFAULT 'mastercard',
  responsavel_id UUID REFERENCES users(id),
  empresa_id UUID,
  limite BIGINT DEFAULT 0,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE cartoes_corporativos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cartoes_corporativos_all" ON cartoes_corporativos FOR ALL USING (true) WITH CHECK (true);

-- 2. Tabela de faturas
CREATE TABLE IF NOT EXISTS cartao_faturas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cartao_id UUID NOT NULL REFERENCES cartoes_corporativos(id) ON DELETE CASCADE,
  mes_referencia TEXT NOT NULL,
  data_vencimento DATE,
  valor_total BIGINT DEFAULT 0,
  arquivo_nome TEXT,
  arquivo_url TEXT,
  total_lancamentos INT DEFAULT 0,
  lancamentos_classificados INT DEFAULT 0,
  status TEXT DEFAULT 'pendente',
  conta_pagar_id UUID,
  importado_por UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE cartao_faturas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cartao_faturas_all" ON cartao_faturas FOR ALL USING (true) WITH CHECK (true);

-- 3. Tabela de lançamentos do cartão
CREATE TABLE IF NOT EXISTS cartao_lancamentos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fatura_id UUID NOT NULL REFERENCES cartao_faturas(id) ON DELETE CASCADE,
  data DATE NOT NULL,
  descricao TEXT NOT NULL,
  valor BIGINT NOT NULL,
  categoria_auto TEXT,
  tipo_despesa TEXT,
  projeto_id UUID,
  subgrupo_id UUID,
  plano_contas_admin_id UUID,
  bu_id UUID,
  classificado_por UUID REFERENCES users(id),
  classificado_em TIMESTAMPTZ,
  observacao TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cartao_lancamentos_fatura ON cartao_lancamentos(fatura_id);

ALTER TABLE cartao_lancamentos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cartao_lancamentos_all" ON cartao_lancamentos FOR ALL USING (true) WITH CHECK (true);

-- Trigger para atualizar contadores na fatura
CREATE OR REPLACE FUNCTION update_fatura_contadores()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE cartao_faturas SET
    total_lancamentos = (SELECT COUNT(*) FROM cartao_lancamentos WHERE fatura_id = COALESCE(NEW.fatura_id, OLD.fatura_id)),
    lancamentos_classificados = (SELECT COUNT(*) FROM cartao_lancamentos WHERE fatura_id = COALESCE(NEW.fatura_id, OLD.fatura_id) AND tipo_despesa IS NOT NULL),
    valor_total = (SELECT COALESCE(SUM(valor), 0) FROM cartao_lancamentos WHERE fatura_id = COALESCE(NEW.fatura_id, OLD.fatura_id))
  WHERE id = COALESCE(NEW.fatura_id, OLD.fatura_id);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_fatura_contadores
AFTER INSERT OR UPDATE OR DELETE ON cartao_lancamentos
FOR EACH ROW EXECUTE FUNCTION update_fatura_contadores();
