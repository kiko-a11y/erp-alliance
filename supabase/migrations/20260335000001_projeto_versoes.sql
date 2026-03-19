-- Versões de orçamento para projetos (V1, V2, V3...)
CREATE TABLE IF NOT EXISTS projeto_versoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  projeto_id UUID NOT NULL REFERENCES projetos(id) ON DELETE CASCADE,
  numero INTEGER NOT NULL,
  nome TEXT,
  status TEXT NOT NULL DEFAULT 'em_edicao',  -- em_edicao | aprovada
  data_aprovacao TIMESTAMPTZ,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_projeto_versoes_projeto ON projeto_versoes(projeto_id);

ALTER TABLE projeto_versoes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "projeto_versoes_select" ON projeto_versoes FOR SELECT USING (true);
CREATE POLICY "projeto_versoes_insert" ON projeto_versoes FOR INSERT WITH CHECK (true);
CREATE POLICY "projeto_versoes_update" ON projeto_versoes FOR UPDATE USING (true);
CREATE POLICY "projeto_versoes_delete" ON projeto_versoes FOR DELETE USING (true);

-- Adicionar coluna versao_id nos itens de orçamento
ALTER TABLE projeto_itens_orcamento
  ADD COLUMN IF NOT EXISTS versao_id UUID REFERENCES projeto_versoes(id);

CREATE INDEX IF NOT EXISTS idx_pio_versao_id ON projeto_itens_orcamento(versao_id);
