-- Tabela para armazenar arquivos/documentos de projetos
CREATE TABLE IF NOT EXISTS projeto_arquivos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  projeto_id UUID NOT NULL REFERENCES projetos(id) ON DELETE CASCADE,
  pasta TEXT DEFAULT '' NOT NULL,  -- ex: 'producao', 'marketing', '' (raiz)
  nome TEXT NOT NULL,
  url TEXT NOT NULL,
  tamanho BIGINT DEFAULT 0,
  tipo TEXT,  -- mime type
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Index
CREATE INDEX IF NOT EXISTS idx_projeto_arquivos_projeto ON projeto_arquivos(projeto_id);

-- RLS
ALTER TABLE projeto_arquivos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "projeto_arquivos_select" ON projeto_arquivos FOR SELECT USING (true);
CREATE POLICY "projeto_arquivos_insert" ON projeto_arquivos FOR INSERT WITH CHECK (true);
CREATE POLICY "projeto_arquivos_update" ON projeto_arquivos FOR UPDATE USING (true);
CREATE POLICY "projeto_arquivos_delete" ON projeto_arquivos FOR DELETE USING (true);
