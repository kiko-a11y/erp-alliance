-- Migration: Folha de Pagamento Completa
-- Benefícios, encargos, férias, rescisões, provisões

-- ========================================
-- 1. Novos campos em funcionarios
-- ========================================

-- Benefícios
ALTER TABLE funcionarios ADD COLUMN IF NOT EXISTS vale_alimentacao BIGINT DEFAULT 0;
ALTER TABLE funcionarios ADD COLUMN IF NOT EXISTS plano_saude BIGINT DEFAULT 0;
ALTER TABLE funcionarios ADD COLUMN IF NOT EXISTS plano_odontologico BIGINT DEFAULT 0;
ALTER TABLE funcionarios ADD COLUMN IF NOT EXISTS seguro_vida BIGINT DEFAULT 0;
ALTER TABLE funcionarios ADD COLUMN IF NOT EXISTS auxilio_home_office BIGINT DEFAULT 0;
ALTER TABLE funcionarios ADD COLUMN IF NOT EXISTS gympass BIGINT DEFAULT 0;
ALTER TABLE funcionarios ADD COLUMN IF NOT EXISTS outros_beneficios BIGINT DEFAULT 0;

-- Encargos config
ALTER TABLE funcionarios ADD COLUMN IF NOT EXISTS rat_percentual NUMERIC(5,2) DEFAULT 2.0;

-- ========================================
-- 2. Tabela funcionario_ferias
-- ========================================

CREATE TABLE IF NOT EXISTS funcionario_ferias (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  funcionario_id UUID NOT NULL REFERENCES funcionarios(id),
  data_inicio DATE NOT NULL,
  data_fim DATE NOT NULL,
  dias INT NOT NULL DEFAULT 30,
  abono_pecuniario BOOLEAN DEFAULT false,
  valor_ferias BIGINT NOT NULL,
  valor_terco BIGINT NOT NULL,
  valor_abono BIGINT DEFAULT 0,
  valor_total BIGINT NOT NULL,
  conta_pagar_id UUID,
  status TEXT DEFAULT 'agendada',
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE funcionario_ferias ENABLE ROW LEVEL SECURITY;
CREATE POLICY "funcionario_ferias_all" ON funcionario_ferias FOR ALL USING (true) WITH CHECK (true);

-- ========================================
-- 3. Tabela funcionario_rescisoes
-- ========================================

CREATE TABLE IF NOT EXISTS funcionario_rescisoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  funcionario_id UUID NOT NULL REFERENCES funcionarios(id),
  data_rescisao DATE NOT NULL,
  tipo TEXT NOT NULL,
  saldo_salario BIGINT DEFAULT 0,
  ferias_proporcionais BIGINT DEFAULT 0,
  ferias_vencidas BIGINT DEFAULT 0,
  terco_ferias BIGINT DEFAULT 0,
  decimo_terceiro_proporcional BIGINT DEFAULT 0,
  aviso_previo BIGINT DEFAULT 0,
  multa_fgts BIGINT DEFAULT 0,
  valor_total BIGINT DEFAULT 0,
  observacao TEXT,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE funcionario_rescisoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "funcionario_rescisoes_all" ON funcionario_rescisoes FOR ALL USING (true) WITH CHECK (true);

-- ========================================
-- 4. Provisões na folha_pagamento (folhas_pagamento)
-- ========================================

ALTER TABLE folhas_pagamento ADD COLUMN IF NOT EXISTS provisao_13 BIGINT DEFAULT 0;
ALTER TABLE folhas_pagamento ADD COLUMN IF NOT EXISTS provisao_ferias BIGINT DEFAULT 0;
ALTER TABLE folhas_pagamento ADD COLUMN IF NOT EXISTS provisao_fgts_13 BIGINT DEFAULT 0;
ALTER TABLE folhas_pagamento ADD COLUMN IF NOT EXISTS provisao_fgts_ferias BIGINT DEFAULT 0;
ALTER TABLE folhas_pagamento ADD COLUMN IF NOT EXISTS fgts BIGINT DEFAULT 0;
ALTER TABLE folhas_pagamento ADD COLUMN IF NOT EXISTS inss_patronal BIGINT DEFAULT 0;
ALTER TABLE folhas_pagamento ADD COLUMN IF NOT EXISTS rat BIGINT DEFAULT 0;
ALTER TABLE folhas_pagamento ADD COLUMN IF NOT EXISTS custo_total BIGINT DEFAULT 0;
