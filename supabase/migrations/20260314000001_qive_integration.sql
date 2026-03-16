-- ============================================================
-- Migration: Integracão Qive (captura automática de NFs)
-- Tabela de configuração + logs de sync + campos de origem
-- ============================================================

-- ============================================================
-- 1. Tabela de configuração da integração Qive
-- ============================================================

CREATE TABLE IF NOT EXISTS public.qive_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  api_id TEXT NOT NULL,
  api_secret TEXT NOT NULL,
  -- Cursors para paginação (salva último cursor processado)
  cursor_nfe TEXT DEFAULT '0',
  cursor_nfse TEXT DEFAULT '0',
  -- Configurações
  sync_enabled BOOLEAN DEFAULT true,
  sync_interval_minutes INTEGER DEFAULT 360, -- 6 horas
  cnpj_empresa TEXT NOT NULL, -- CNPJ da naSala que recebe as NFs
  base_url TEXT DEFAULT 'https://sandbox-api.arquivei.com.br', -- sandbox ou produção
  -- Metadados
  last_sync_at TIMESTAMPTZ,
  last_sync_status TEXT DEFAULT 'never', -- 'success', 'error', 'never'
  last_sync_error TEXT,
  last_sync_nfs_found INTEGER DEFAULT 0,
  last_sync_nfs_imported INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  created_by UUID REFERENCES auth.users(id)
);

-- RLS
ALTER TABLE public.qive_config ENABLE ROW LEVEL SECURITY;

-- Somente diretoria pode ver/editar config (tem credenciais API)
DROP POLICY IF EXISTS "qive_config_select" ON public.qive_config;
CREATE POLICY "qive_config_select" ON public.qive_config
  FOR SELECT TO authenticated
  USING (
    (SELECT role FROM public.users WHERE id = auth.uid())
    IN ('diretoria', 'gerente', 'financeiro')
  );

DROP POLICY IF EXISTS "qive_config_insert" ON public.qive_config;
CREATE POLICY "qive_config_insert" ON public.qive_config
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT role FROM public.users WHERE id = auth.uid()) = 'diretoria'
  );

DROP POLICY IF EXISTS "qive_config_update" ON public.qive_config;
CREATE POLICY "qive_config_update" ON public.qive_config
  FOR UPDATE TO authenticated
  USING (
    (SELECT role FROM public.users WHERE id = auth.uid()) IN ('diretoria', 'gerente')
  );

-- ============================================================
-- 2. Tabela de logs de sincronização
-- ============================================================

CREATE TABLE IF NOT EXISTS public.qive_sync_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  started_at TIMESTAMPTZ DEFAULT now(),
  finished_at TIMESTAMPTZ,
  status TEXT DEFAULT 'running', -- 'running', 'success', 'error'
  tipo TEXT NOT NULL, -- 'nfe', 'nfse', 'manual', 'all'
  nfs_found INTEGER DEFAULT 0,
  nfs_imported INTEGER DEFAULT 0,
  nfs_duplicated INTEGER DEFAULT 0,
  nfs_errors INTEGER DEFAULT 0,
  error_message TEXT,
  details JSONB DEFAULT '[]'::jsonb,
  triggered_by UUID REFERENCES auth.users(id)
);

ALTER TABLE public.qive_sync_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "qive_logs_select" ON public.qive_sync_logs;
CREATE POLICY "qive_logs_select" ON public.qive_sync_logs
  FOR SELECT TO authenticated
  USING (
    (SELECT role FROM public.users WHERE id = auth.uid())
    IN ('operacional', 'financeiro', 'gerente', 'diretoria')
  );

DROP POLICY IF EXISTS "qive_logs_insert" ON public.qive_sync_logs;
CREATE POLICY "qive_logs_insert" ON public.qive_sync_logs
  FOR INSERT TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "qive_logs_update" ON public.qive_sync_logs;
CREATE POLICY "qive_logs_update" ON public.qive_sync_logs
  FOR UPDATE TO authenticated
  USING (true);

-- 2b. Garantir coluna base_url (caso tabela já exista sem ela)
ALTER TABLE public.qive_config
  ADD COLUMN IF NOT EXISTS base_url TEXT DEFAULT 'https://sandbox-api.arquivei.com.br';

-- ============================================================
-- 3. Adicionar campo de origem na notas_fiscais
-- ============================================================

ALTER TABLE public.notas_fiscais
  ADD COLUMN IF NOT EXISTS origem TEXT DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS qive_id TEXT,
  ADD COLUMN IF NOT EXISTS qive_cursor TEXT;

-- Constraint origem
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'notas_fiscais_origem_check'
  ) THEN
    ALTER TABLE public.notas_fiscais
      ADD CONSTRAINT notas_fiscais_origem_check
      CHECK (origem IN ('manual', 'qive', 'xml_import'));
  END IF;
END $$;

-- Índice para dedup por qive_id
CREATE UNIQUE INDEX IF NOT EXISTS idx_notas_fiscais_qive_id
  ON public.notas_fiscais(qive_id) WHERE qive_id IS NOT NULL;

-- ============================================================
-- 4. Trigger updated_at
-- ============================================================

CREATE OR REPLACE FUNCTION public.update_qive_config_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_qive_config_updated_at'
  ) THEN
    CREATE TRIGGER trg_qive_config_updated_at
      BEFORE UPDATE ON public.qive_config
      FOR EACH ROW EXECUTE FUNCTION public.update_qive_config_timestamp();
  END IF;
END $$;
