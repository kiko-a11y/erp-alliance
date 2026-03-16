-- Migration: Despesas Administrativas + Folha de Pagamento
-- Cria tabelas para despesas recorrentes, funcionarios e folha de pagamento

-- ============================================================
-- 1. Coluna origem em contas_pagar
-- ============================================================

ALTER TABLE contas_pagar ADD COLUMN IF NOT EXISTS origem TEXT
  CHECK (origem IN ('manual', 'recorrente', 'folha'));

-- ============================================================
-- 2. Despesas Recorrentes (templates)
-- ============================================================

CREATE TABLE IF NOT EXISTS despesas_recorrentes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('fixa', 'fixa_variavel', 'variavel')),
  plano_contas_admin_id UUID NOT NULL REFERENCES plano_contas_admin(id),
  bu_id UUID NOT NULL REFERENCES business_units(id),
  fornecedor_id UUID REFERENCES fornecedores(id),
  empresa_id UUID REFERENCES empresas(id),
  valor_base BIGINT DEFAULT 0,
  dia_vencimento INTEGER CHECK (dia_vencimento >= 1 AND dia_vencimento <= 31),
  forma_pagamento TEXT NOT NULL CHECK (forma_pagamento IN ('boleto', 'ted', 'pix', 'gps', 'darf', 'concessionaria')),
  frequencia TEXT NOT NULL DEFAULT 'mensal' CHECK (frequencia IN ('mensal', 'bimestral', 'trimestral', 'semestral', 'anual')),
  ativa BOOLEAN DEFAULT true,
  observacoes TEXT,
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_desp_recorr_bu ON despesas_recorrentes(bu_id);
CREATE INDEX idx_desp_recorr_plano ON despesas_recorrentes(plano_contas_admin_id);
CREATE INDEX idx_desp_recorr_ativa ON despesas_recorrentes(ativa);

CREATE TRIGGER update_despesas_recorrentes_updated_at
  BEFORE UPDATE ON despesas_recorrentes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 3. Geracao Mensal (controle de duplicatas)
-- ============================================================

CREATE TABLE IF NOT EXISTS geracao_mensal (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  competencia TEXT NOT NULL UNIQUE,
  gerado_por UUID NOT NULL REFERENCES auth.users(id),
  total_lancamentos INTEGER DEFAULT 0,
  valor_total BIGINT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 4. Geracao Mensal Itens (link entre geracao e contas geradas)
-- ============================================================

CREATE TABLE IF NOT EXISTS geracao_mensal_itens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  geracao_id UUID NOT NULL REFERENCES geracao_mensal(id) ON DELETE CASCADE,
  despesa_recorrente_id UUID NOT NULL REFERENCES despesas_recorrentes(id),
  conta_pagar_id UUID NOT NULL REFERENCES contas_pagar(id),
  valor_original BIGINT NOT NULL,
  valor_ajustado BIGINT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_geracao_itens_geracao ON geracao_mensal_itens(geracao_id);

-- ============================================================
-- 5. Funcionarios
-- ============================================================

CREATE TABLE IF NOT EXISTS funcionarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL,
  cpf TEXT UNIQUE,
  cargo TEXT,
  departamento TEXT,
  bu_id UUID NOT NULL REFERENCES business_units(id),
  salario_bruto BIGINT NOT NULL DEFAULT 0,
  data_admissao DATE NOT NULL,
  data_demissao DATE,
  tipo_contrato TEXT NOT NULL CHECK (tipo_contrato IN ('clt', 'pj', 'estagiario')),
  dados_bancarios JSONB DEFAULT '{}',
  ativo BOOLEAN DEFAULT true,
  observacoes TEXT,
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_func_bu ON funcionarios(bu_id);
CREATE INDEX idx_func_ativo ON funcionarios(ativo);
CREATE INDEX idx_func_cpf ON funcionarios(cpf);

CREATE TRIGGER update_funcionarios_updated_at
  BEFORE UPDATE ON funcionarios
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 6. Folhas de Pagamento (header mensal)
-- ============================================================

CREATE TABLE IF NOT EXISTS folhas_pagamento (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  competencia TEXT NOT NULL,
  bu_id UUID NOT NULL REFERENCES business_units(id),
  status TEXT NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho', 'conferido', 'aprovado', 'pago')),
  total_bruto BIGINT DEFAULT 0,
  total_liquido BIGINT DEFAULT 0,
  total_encargos BIGINT DEFAULT 0,
  total_beneficios BIGINT DEFAULT 0,
  observacoes TEXT,
  created_by UUID NOT NULL REFERENCES auth.users(id),
  aprovado_por UUID REFERENCES auth.users(id),
  aprovado_em TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(competencia, bu_id)
);

CREATE INDEX idx_folha_competencia ON folhas_pagamento(competencia);
CREATE INDEX idx_folha_bu ON folhas_pagamento(bu_id);
CREATE INDEX idx_folha_status ON folhas_pagamento(status);

CREATE TRIGGER update_folhas_pagamento_updated_at
  BEFORE UPDATE ON folhas_pagamento
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 7. Folha Itens (por funcionario)
-- ============================================================

CREATE TABLE IF NOT EXISTS folha_itens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  folha_id UUID NOT NULL REFERENCES folhas_pagamento(id) ON DELETE CASCADE,
  funcionario_id UUID NOT NULL REFERENCES funcionarios(id),
  salario_bruto BIGINT NOT NULL DEFAULT 0,
  inss_desconto BIGINT DEFAULT 0,
  irrf_desconto BIGINT DEFAULT 0,
  vt_desconto BIGINT DEFAULT 0,
  outros_descontos BIGINT DEFAULT 0,
  outros_descontos_desc TEXT,
  salario_liquido BIGINT DEFAULT 0,
  fgts_empresa BIGINT DEFAULT 0,
  inss_patronal BIGINT DEFAULT 0,
  vale_refeicao BIGINT DEFAULT 0,
  vale_transporte BIGINT DEFAULT 0,
  plano_saude BIGINT DEFAULT 0,
  outros_beneficios BIGINT DEFAULT 0,
  outros_beneficios_desc TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(folha_id, funcionario_id)
);

CREATE INDEX idx_folha_itens_folha ON folha_itens(folha_id);
CREATE INDEX idx_folha_itens_func ON folha_itens(funcionario_id);

CREATE TRIGGER update_folha_itens_updated_at
  BEFORE UPDATE ON folha_itens
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Trigger para calcular salario_liquido automaticamente
CREATE OR REPLACE FUNCTION calcular_salario_liquido()
RETURNS TRIGGER AS $$
BEGIN
  NEW.salario_liquido := NEW.salario_bruto - COALESCE(NEW.inss_desconto, 0)
    - COALESCE(NEW.irrf_desconto, 0) - COALESCE(NEW.vt_desconto, 0)
    - COALESCE(NEW.outros_descontos, 0);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_calcular_salario_liquido
  BEFORE INSERT OR UPDATE ON folha_itens
  FOR EACH ROW EXECUTE FUNCTION calcular_salario_liquido();

-- ============================================================
-- 8. Folha Contas Pagar (link folha -> contas geradas)
-- ============================================================

CREATE TABLE IF NOT EXISTS folha_contas_pagar (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  folha_id UUID NOT NULL REFERENCES folhas_pagamento(id),
  conta_pagar_id UUID NOT NULL REFERENCES contas_pagar(id),
  tipo TEXT NOT NULL CHECK (tipo IN ('salario', 'fgts', 'inss_patronal', 'vr', 'vt', 'plano_saude', 'outros')),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_folha_cp_folha ON folha_contas_pagar(folha_id);
CREATE INDEX idx_folha_cp_conta ON folha_contas_pagar(conta_pagar_id);

-- ============================================================
-- RLS Policies
-- ============================================================

ALTER TABLE despesas_recorrentes ENABLE ROW LEVEL SECURITY;
ALTER TABLE geracao_mensal ENABLE ROW LEVEL SECURITY;
ALTER TABLE geracao_mensal_itens ENABLE ROW LEVEL SECURITY;
ALTER TABLE funcionarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE folhas_pagamento ENABLE ROW LEVEL SECURITY;
ALTER TABLE folha_itens ENABLE ROW LEVEL SECURITY;
ALTER TABLE folha_contas_pagar ENABLE ROW LEVEL SECURITY;

-- Despesas recorrentes: financeiro+
CREATE POLICY "desp_recorr_all" ON despesas_recorrentes
  FOR ALL USING (get_user_role() IN ('financeiro', 'gerente', 'diretoria'));

-- Geracao mensal: financeiro+
CREATE POLICY "geracao_mensal_all" ON geracao_mensal
  FOR ALL USING (get_user_role() IN ('financeiro', 'gerente', 'diretoria'));

CREATE POLICY "geracao_mensal_itens_all" ON geracao_mensal_itens
  FOR ALL USING (get_user_role() IN ('financeiro', 'gerente', 'diretoria'));

-- Funcionarios: somente gerente+
CREATE POLICY "funcionarios_all" ON funcionarios
  FOR ALL USING (get_user_role() IN ('gerente', 'diretoria'));

-- Folha: somente gerente+
CREATE POLICY "folhas_all" ON folhas_pagamento
  FOR ALL USING (get_user_role() IN ('gerente', 'diretoria'));

CREATE POLICY "folha_itens_all" ON folha_itens
  FOR ALL USING (get_user_role() IN ('gerente', 'diretoria'));

CREATE POLICY "folha_cp_all" ON folha_contas_pagar
  FOR ALL USING (get_user_role() IN ('gerente', 'diretoria'));
