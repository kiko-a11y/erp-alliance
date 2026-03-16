-- Migration: Integração Sympla API + CRM de Público
-- Cria tabelas para config Sympla, eventos, importações, público (CRM) e ingressos

-- ============================================================
-- 1. Sympla Config (tokens da API por BU)
-- ============================================================

CREATE TABLE IF NOT EXISTS sympla_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bu_id UUID NOT NULL REFERENCES business_units(id),
  s_token TEXT NOT NULL,
  label TEXT,
  last_sync_at TIMESTAMPTZ,
  ativo BOOLEAN DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(bu_id, s_token)
);

CREATE INDEX idx_sympla_config_bu ON sympla_config(bu_id);

CREATE TRIGGER update_sympla_config_updated_at
  BEFORE UPDATE ON sympla_config
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 2. Sympla Eventos (cache de eventos da API)
-- ============================================================

CREATE TABLE IF NOT EXISTS sympla_eventos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sympla_event_id TEXT NOT NULL UNIQUE,
  bu_id UUID NOT NULL REFERENCES business_units(id),
  config_id UUID NOT NULL REFERENCES sympla_config(id),
  nome TEXT NOT NULL,
  start_date TIMESTAMPTZ,
  end_date TIMESTAMPTZ,
  location TEXT,
  url TEXT,
  image TEXT,
  status TEXT,
  total_participantes INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_sympla_eventos_bu ON sympla_eventos(bu_id);
CREATE INDEX idx_sympla_eventos_config ON sympla_eventos(config_id);
CREATE INDEX idx_sympla_eventos_start ON sympla_eventos(start_date DESC);

CREATE TRIGGER update_sympla_eventos_updated_at
  BEFORE UPDATE ON sympla_eventos
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 3. Sympla Importações (log de importações)
-- ============================================================

CREATE TABLE IF NOT EXISTS sympla_importacoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sympla_evento_id UUID NOT NULL REFERENCES sympla_eventos(id),
  started_at TIMESTAMPTZ DEFAULT now(),
  finished_at TIMESTAMPTZ,
  total_participantes INTEGER DEFAULT 0,
  total_novos INTEGER DEFAULT 0,
  total_atualizados INTEGER DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'em_andamento'
    CHECK (status IN ('em_andamento', 'concluido', 'erro')),
  erro_mensagem TEXT,
  importado_por UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_sympla_import_evento ON sympla_importacoes(sympla_evento_id);

-- ============================================================
-- 4. Público (CRM unificado, CPF como chave)
-- ============================================================

CREATE TABLE IF NOT EXISTS publico (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cpf TEXT NOT NULL UNIQUE,
  nome TEXT NOT NULL,
  email TEXT,
  telefone TEXT,
  data_nascimento DATE,
  sexo TEXT CHECK (sexo IN ('M', 'F', 'NI')),
  cidade TEXT,
  estado TEXT,
  total_ingressos INTEGER DEFAULT 0,
  total_gasto BIGINT DEFAULT 0,
  primeiro_evento_data TIMESTAMPTZ,
  ultimo_evento_data TIMESTAMPTZ,
  tags JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_publico_email ON publico(email);
CREATE INDEX idx_publico_nome ON publico(nome);
CREATE INDEX idx_publico_tags ON publico USING GIN(tags);

CREATE TRIGGER update_publico_updated_at
  BEFORE UPDATE ON publico
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 5. Público Ingressos (cada ingresso comprado)
-- ============================================================

CREATE TABLE IF NOT EXISTS publico_ingressos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  publico_id UUID NOT NULL REFERENCES publico(id),
  sympla_evento_id UUID NOT NULL REFERENCES sympla_eventos(id),
  sympla_participant_id TEXT NOT NULL UNIQUE,
  ticket_name TEXT,
  ticket_price BIGINT DEFAULT 0,
  order_status TEXT,
  order_date TIMESTAMPTZ,
  checkin BOOLEAN DEFAULT false,
  checkin_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_pub_ingr_publico ON publico_ingressos(publico_id);
CREATE INDEX idx_pub_ingr_evento ON publico_ingressos(sympla_evento_id);
CREATE INDEX idx_pub_ingr_order_date ON publico_ingressos(order_date);

-- ============================================================
-- 6. Trigger: atualizar agregados do público
-- ============================================================

CREATE OR REPLACE FUNCTION update_publico_agregados()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE publico SET
    total_ingressos = (
      SELECT COUNT(*) FROM publico_ingressos WHERE publico_id = NEW.publico_id
    ),
    total_gasto = COALESCE((
      SELECT SUM(ticket_price) FROM publico_ingressos
      WHERE publico_id = NEW.publico_id AND order_status = 'APPROVED'
    ), 0),
    primeiro_evento_data = (
      SELECT MIN(order_date) FROM publico_ingressos WHERE publico_id = NEW.publico_id
    ),
    ultimo_evento_data = (
      SELECT MAX(order_date) FROM publico_ingressos WHERE publico_id = NEW.publico_id
    ),
    updated_at = now()
  WHERE id = NEW.publico_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_publico_ingressos_agregados
  AFTER INSERT OR UPDATE ON publico_ingressos
  FOR EACH ROW EXECUTE FUNCTION update_publico_agregados();

-- ============================================================
-- RLS Policies
-- ============================================================

ALTER TABLE sympla_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE sympla_eventos ENABLE ROW LEVEL SECURITY;
ALTER TABLE sympla_importacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE publico ENABLE ROW LEVEL SECURITY;
ALTER TABLE publico_ingressos ENABLE ROW LEVEL SECURITY;

-- sympla_config: gerente+
CREATE POLICY "sympla_config_all" ON sympla_config
  FOR ALL USING (get_user_role() IN ('gerente', 'diretoria'));

-- sympla_eventos: financeiro+
CREATE POLICY "sympla_eventos_all" ON sympla_eventos
  FOR ALL USING (get_user_role() IN ('financeiro', 'gerente', 'diretoria'));

-- sympla_importacoes: gerente+
CREATE POLICY "sympla_importacoes_all" ON sympla_importacoes
  FOR ALL USING (get_user_role() IN ('gerente', 'diretoria'));

-- publico: financeiro+
CREATE POLICY "publico_all" ON publico
  FOR ALL USING (get_user_role() IN ('financeiro', 'gerente', 'diretoria'));

-- publico_ingressos: financeiro+
CREATE POLICY "publico_ingressos_all" ON publico_ingressos
  FOR ALL USING (get_user_role() IN ('financeiro', 'gerente', 'diretoria'));
