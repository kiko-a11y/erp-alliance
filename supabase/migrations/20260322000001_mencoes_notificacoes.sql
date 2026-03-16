-- ============================================================
-- @Mencoes no Chat + Notificacoes
-- ============================================================

-- 1. Coluna mencionados na tabela de comentarios
ALTER TABLE operacao_comentarios ADD COLUMN IF NOT EXISTS mencionados UUID[] DEFAULT '{}';

-- 2. Tabela notificacoes
CREATE TABLE IF NOT EXISTS public.notificacoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL DEFAULT 'mencao_chat',
  titulo TEXT NOT NULL,
  descricao TEXT,
  referencia_id UUID,
  operacao_id UUID REFERENCES operacoes(id) ON DELETE CASCADE,
  lido BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Indices
CREATE INDEX IF NOT EXISTS idx_notificacoes_usuario_lido ON notificacoes(usuario_id, lido);
CREATE INDEX IF NOT EXISTS idx_notificacoes_usuario_created ON notificacoes(usuario_id, created_at DESC);

-- 3. RLS
ALTER TABLE notificacoes ENABLE ROW LEVEL SECURITY;

-- Qualquer autenticado pode criar (quem envia a mencao cria a notificacao)
CREATE POLICY "notificacoes_insert" ON notificacoes
  FOR INSERT TO authenticated
  WITH CHECK (true);

-- So o proprio usuario pode ver suas notificacoes
CREATE POLICY "notificacoes_select" ON notificacoes
  FOR SELECT USING (usuario_id = auth.uid());

-- So o proprio usuario pode marcar como lida
CREATE POLICY "notificacoes_update" ON notificacoes
  FOR UPDATE USING (usuario_id = auth.uid());

-- 4. Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE notificacoes;
