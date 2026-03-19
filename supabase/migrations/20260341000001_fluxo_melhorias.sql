-- Melhorias no módulo Fluxo (Operações)

-- 1. Novos campos na operacoes
ALTER TABLE operacoes ADD COLUMN IF NOT EXISTS link_drive TEXT;
ALTER TABLE operacoes ADD COLUMN IF NOT EXISTS briefing TEXT;
ALTER TABLE operacoes ADD COLUMN IF NOT EXISTS briefing_arquivos JSONB DEFAULT '[]';

-- 2. Grupo nas tarefas
ALTER TABLE operacao_tarefas ADD COLUMN IF NOT EXISTS grupo TEXT DEFAULT 'geral';

-- 3. Link do Drive nos projetos também
ALTER TABLE projetos ADD COLUMN IF NOT EXISTS link_drive TEXT;
