-- ============================================================
-- Migration: Sócios Externos (External Partners)
-- ============================================================

-- 1. Coluna em projetos para indicar se tem sócios
ALTER TABLE public.projetos ADD COLUMN tem_socios_externos BOOLEAN DEFAULT false;

-- 2. Flag em fornecedores para identificar naSala79
ALTER TABLE public.fornecedores ADD COLUMN is_nasala79 BOOLEAN DEFAULT false;

-- 3. Tabela de sócios do projeto
CREATE TABLE public.projeto_socios (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  projeto_id  UUID        NOT NULL REFERENCES public.projetos(id) ON DELETE CASCADE,
  nome        TEXT        NOT NULL,
  tipo        TEXT        NOT NULL CHECK (tipo IN ('interno','externo')),
  percentual  INTEGER     NOT NULL CHECK (percentual >= 0 AND percentual <= 10000),
  -- percentual em basis points: 6000 = 60.00%
  ordem       INTEGER     DEFAULT 0,
  created_at  TIMESTAMPTZ DEFAULT now(),
  updated_at  TIMESTAMPTZ DEFAULT now()
);

-- Trigger para updated_at
CREATE TRIGGER trg_projeto_socios_updated_at
  BEFORE UPDATE ON public.projeto_socios
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- 4. RLS
ALTER TABLE public.projeto_socios ENABLE ROW LEVEL SECURITY;

CREATE POLICY "projeto_socios_select"
  ON public.projeto_socios FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "projeto_socios_insert"
  ON public.projeto_socios FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT role FROM public.users WHERE id = auth.uid())
    IN ('operacional','financeiro','gerente','diretoria')
  );

CREATE POLICY "projeto_socios_update"
  ON public.projeto_socios FOR UPDATE TO authenticated
  USING (
    (SELECT role FROM public.users WHERE id = auth.uid())
    IN ('operacional','financeiro','gerente','diretoria')
  );

CREATE POLICY "projeto_socios_delete"
  ON public.projeto_socios FOR DELETE TO authenticated
  USING (
    (SELECT role FROM public.users WHERE id = auth.uid())
    IN ('operacional','financeiro','gerente','diretoria')
  );
