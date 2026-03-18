-- Tabela para feedback dos usuários via assistente IA
CREATE TABLE IF NOT EXISTS ai_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo TEXT NOT NULL CHECK (tipo IN ('bug', 'melhoria', 'duvida')),
  descricao TEXT NOT NULL,
  pagina TEXT,  -- em qual página o usuário estava
  usuario_nome TEXT,
  usuario_id UUID REFERENCES users(id),
  status TEXT DEFAULT 'novo' CHECK (status IN ('novo', 'em_analise', 'resolvido', 'descartado')),
  resposta TEXT,  -- resposta do admin
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE ai_feedback ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ai_feedback_select" ON ai_feedback FOR SELECT USING (true);
CREATE POLICY "ai_feedback_insert" ON ai_feedback FOR INSERT WITH CHECK (true);
CREATE POLICY "ai_feedback_update" ON ai_feedback FOR UPDATE USING (true);
