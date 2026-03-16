-- ============================================================
-- Chat de Operacoes + Avatar de Usuario
-- ============================================================

-- 1. Avatar na tabela users
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS avatar_url TEXT;

-- 2. Tabela operacao_comentarios (chat)
CREATE TABLE IF NOT EXISTS public.operacao_comentarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  operacao_id UUID NOT NULL REFERENCES operacoes(id) ON DELETE CASCADE,
  autor_id UUID NOT NULL REFERENCES public.users(id),
  mensagem TEXT,
  arquivo_url TEXT,
  arquivo_nome TEXT,
  arquivo_tipo TEXT CHECK (arquivo_tipo IS NULL OR arquivo_tipo IN ('image', 'pdf')),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  -- Pelo menos mensagem ou arquivo
  CONSTRAINT comentario_conteudo_check CHECK (mensagem IS NOT NULL OR arquivo_url IS NOT NULL)
);

-- Indices
CREATE INDEX IF NOT EXISTS idx_op_comentarios_operacao ON operacao_comentarios(operacao_id);
CREATE INDEX IF NOT EXISTS idx_op_comentarios_autor ON operacao_comentarios(autor_id);
CREATE INDEX IF NOT EXISTS idx_op_comentarios_created ON operacao_comentarios(operacao_id, created_at);

-- 3. Triggers
CREATE TRIGGER update_operacao_comentarios_updated_at
  BEFORE UPDATE ON operacao_comentarios
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- 4. RLS
ALTER TABLE operacao_comentarios ENABLE ROW LEVEL SECURITY;

CREATE POLICY "op_comentarios_select" ON operacao_comentarios
  FOR SELECT USING (get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria'));

CREATE POLICY "op_comentarios_insert" ON operacao_comentarios
  FOR INSERT WITH CHECK (get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria'));

CREATE POLICY "op_comentarios_update" ON operacao_comentarios
  FOR UPDATE USING (autor_id = auth.uid());

CREATE POLICY "op_comentarios_delete" ON operacao_comentarios
  FOR DELETE USING (autor_id = auth.uid() OR get_user_role() IN ('gerente', 'diretoria'));

-- 5. Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE operacao_comentarios;

-- 6. Storage buckets

-- Chat attachments (privado)
INSERT INTO storage.buckets (id, name, public)
VALUES ('operacao-chat', 'operacao-chat', false)
ON CONFLICT DO NOTHING;

CREATE POLICY "chat_files_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'operacao-chat');

CREATE POLICY "chat_files_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'operacao-chat');

-- Avatares (publico)
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatares', 'avatares', true)
ON CONFLICT DO NOTHING;

CREATE POLICY "avatares_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'avatares');

CREATE POLICY "avatares_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'avatares');

CREATE POLICY "avatares_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'avatares');
