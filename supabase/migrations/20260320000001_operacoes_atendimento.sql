-- Modulo Operacoes / Atendimento
-- Replica o board "ATENDIMENTO 2025" do Monday.com

-- 1. Tabela principal: operacoes (items do board)
CREATE TABLE IF NOT EXISTS operacoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL,
  cliente_id UUID REFERENCES clientes(id),
  bu_id UUID REFERENCES business_units(id),
  responsavel_id UUID REFERENCES auth.users(id),
  projeto_id UUID REFERENCES projetos(id),
  escritorio TEXT,
  cliente_nome TEXT,
  projeto_nome TEXT,
  descricao_extra TEXT,
  status TEXT NOT NULL DEFAULT 'novo_briefing'
    CHECK (status IN (
      'novo_briefing',
      'em_andamento',
      'standby',
      'concluido',
      'administrativo',
      'cancelado'
    )),
  grupo TEXT,
  data_deadline DATE,
  data_evento DATE,
  observacao TEXT,
  ordem INTEGER DEFAULT 0,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_operacoes_responsavel ON operacoes(responsavel_id);
CREATE INDEX idx_operacoes_status ON operacoes(status);
CREATE INDEX idx_operacoes_cliente ON operacoes(cliente_id);
CREATE INDEX idx_operacoes_bu ON operacoes(bu_id);
CREATE INDEX idx_operacoes_grupo ON operacoes(grupo);
CREATE INDEX idx_operacoes_deadline ON operacoes(data_deadline);

CREATE TRIGGER update_operacoes_updated_at
  BEFORE UPDATE ON operacoes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- 2. Tabela de tarefas: operacao_tarefas (subitems do board)
CREATE TABLE IF NOT EXISTS operacao_tarefas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  operacao_id UUID NOT NULL REFERENCES operacoes(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  responsavel_id UUID REFERENCES auth.users(id),
  status TEXT NOT NULL DEFAULT 'a_fazer'
    CHECK (status IN (
      'a_fazer',
      'em_andamento',
      'feito',
      'aguardando_cliente',
      'aguardando_internamente',
      'aguardando_fornecedor',
      'cancelado'
    )),
  data_prazo DATE,
  observacao TEXT,
  ordem INTEGER DEFAULT 0,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_op_tarefas_operacao ON operacao_tarefas(operacao_id);
CREATE INDEX idx_op_tarefas_responsavel ON operacao_tarefas(responsavel_id);
CREATE INDEX idx_op_tarefas_status ON operacao_tarefas(status);

CREATE TRIGGER update_operacao_tarefas_updated_at
  BEFORE UPDATE ON operacao_tarefas
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- 3. RLS
ALTER TABLE operacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE operacao_tarefas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "operacoes_select" ON operacoes
  FOR SELECT USING (get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria'));

CREATE POLICY "operacoes_insert" ON operacoes
  FOR INSERT WITH CHECK (get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria'));

CREATE POLICY "operacoes_update" ON operacoes
  FOR UPDATE USING (get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria'));

CREATE POLICY "operacoes_delete" ON operacoes
  FOR DELETE USING (get_user_role() IN ('gerente', 'diretoria'));

CREATE POLICY "op_tarefas_select" ON operacao_tarefas
  FOR SELECT USING (get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria'));

CREATE POLICY "op_tarefas_insert" ON operacao_tarefas
  FOR INSERT WITH CHECK (get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria'));

CREATE POLICY "op_tarefas_update" ON operacao_tarefas
  FOR UPDATE USING (get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria'));

CREATE POLICY "op_tarefas_delete" ON operacao_tarefas
  FOR DELETE USING (get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria'));

-- 4. Audit triggers
CREATE TRIGGER audit_operacoes
  AFTER INSERT OR UPDATE OR DELETE ON operacoes
  FOR EACH ROW EXECUTE FUNCTION audit_trigger();

CREATE TRIGGER audit_operacao_tarefas
  AFTER INSERT OR UPDATE OR DELETE ON operacao_tarefas
  FOR EACH ROW EXECUTE FUNCTION audit_trigger();
