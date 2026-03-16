-- ============================================================
-- Migration: Modulo Fiscal / NF-e
-- ALTER notas_fiscais (NFs recebidas)
-- CREATE notas_fiscais_emitidas (NFs emitidas pela naSala)
-- ============================================================

-- ============================================================
-- 1. Expandir tabela notas_fiscais (NFs Recebidas)
-- ============================================================

ALTER TABLE public.notas_fiscais
  ADD COLUMN IF NOT EXISTS numero_nf TEXT,
  ADD COLUMN IF NOT EXISTS serie TEXT,
  ADD COLUMN IF NOT EXISTS competencia TEXT,
  ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pendente',
  ADD COLUMN IF NOT EXISTS pdf_url TEXT,
  ADD COLUMN IF NOT EXISTS bu_id UUID REFERENCES public.business_units(id),
  ADD COLUMN IF NOT EXISTS projeto_id UUID REFERENCES public.projetos(id),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

-- Constraint de status (se nao existir)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'notas_fiscais_status_check'
  ) THEN
    ALTER TABLE public.notas_fiscais
      ADD CONSTRAINT notas_fiscais_status_check
      CHECK (status IN ('pendente', 'validada', 'rejeitada'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_notas_fiscais_competencia ON public.notas_fiscais(competencia);
CREATE INDEX IF NOT EXISTS idx_notas_fiscais_status ON public.notas_fiscais(status);
CREATE INDEX IF NOT EXISTS idx_notas_fiscais_bu ON public.notas_fiscais(bu_id);
CREATE INDEX IF NOT EXISTS idx_notas_fiscais_projeto ON public.notas_fiscais(projeto_id);

-- Trigger updated_at (se nao existir)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_notas_fiscais_updated_at'
  ) THEN
    CREATE TRIGGER trg_notas_fiscais_updated_at
      BEFORE UPDATE ON public.notas_fiscais
      FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
  END IF;
END $$;

-- ============================================================
-- 2. Criar tabela notas_fiscais_emitidas (NFs emitidas)
-- ============================================================

CREATE TABLE public.notas_fiscais_emitidas (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  numero_nf        TEXT        NOT NULL,
  serie            TEXT        DEFAULT '1',
  tipo             TEXT        NOT NULL DEFAULT 'NFS-e'
                   CHECK (tipo IN ('NFS-e', 'NF-e')),
  valor            BIGINT      NOT NULL DEFAULT 0,
  data_emissao     DATE        NOT NULL,
  competencia      TEXT        NOT NULL,
  cliente_id       UUID        REFERENCES public.clientes(id),
  projeto_id       UUID        REFERENCES public.projetos(id),
  bu_id            UUID        NOT NULL REFERENCES public.business_units(id),
  conta_receber_id UUID        REFERENCES public.contas_receber(id),
  status           TEXT        NOT NULL DEFAULT 'emitida'
                   CHECK (status IN ('emitida', 'cancelada')),
  pdf_url          TEXT,
  xml_url          TEXT,
  observacao       TEXT,
  created_by       UUID        REFERENCES auth.users(id),
  created_at       TIMESTAMPTZ DEFAULT now(),
  updated_at       TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_nfe_emitidas_competencia ON public.notas_fiscais_emitidas(competencia);
CREATE INDEX idx_nfe_emitidas_cliente ON public.notas_fiscais_emitidas(cliente_id);
CREATE INDEX idx_nfe_emitidas_bu ON public.notas_fiscais_emitidas(bu_id);
CREATE INDEX idx_nfe_emitidas_conta_receber ON public.notas_fiscais_emitidas(conta_receber_id);
CREATE INDEX idx_nfe_emitidas_status ON public.notas_fiscais_emitidas(status);
CREATE INDEX idx_nfe_emitidas_projeto ON public.notas_fiscais_emitidas(projeto_id);

CREATE TRIGGER trg_nfe_emitidas_updated_at
  BEFORE UPDATE ON public.notas_fiscais_emitidas
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- ============================================================
-- 3. RLS para notas_fiscais_emitidas
-- ============================================================

ALTER TABLE public.notas_fiscais_emitidas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "nfe_emitidas_select"
  ON public.notas_fiscais_emitidas FOR SELECT
  TO authenticated USING (true);

CREATE POLICY "nfe_emitidas_insert"
  ON public.notas_fiscais_emitidas FOR INSERT
  TO authenticated WITH CHECK (
    (SELECT role FROM public.users WHERE id = auth.uid())
    IN ('financeiro', 'gerente', 'diretoria')
  );

CREATE POLICY "nfe_emitidas_update"
  ON public.notas_fiscais_emitidas FOR UPDATE
  TO authenticated USING (
    (SELECT role FROM public.users WHERE id = auth.uid())
    IN ('financeiro', 'gerente', 'diretoria')
  );

CREATE POLICY "nfe_emitidas_delete"
  ON public.notas_fiscais_emitidas FOR DELETE
  TO authenticated USING (
    (SELECT role FROM public.users WHERE id = auth.uid())
    IN ('financeiro', 'gerente', 'diretoria')
  );

-- ============================================================
-- 4. Trigger: sync NF emitida → contas_receber.nf_emitida
-- ============================================================

CREATE OR REPLACE FUNCTION public.sync_nf_emitida_to_conta_receber()
RETURNS TRIGGER AS $$
BEGIN
  -- Quando vincula NF emitida a conta_receber, marca como emitida
  IF NEW.conta_receber_id IS NOT NULL THEN
    UPDATE public.contas_receber
    SET nf_emitida = true,
        numero_nf = NEW.numero_nf
    WHERE id = NEW.conta_receber_id;
  END IF;

  -- Se desvincular (UPDATE mudando conta_receber_id), reverte o antigo
  IF TG_OP = 'UPDATE'
     AND OLD.conta_receber_id IS NOT NULL
     AND OLD.conta_receber_id IS DISTINCT FROM NEW.conta_receber_id
  THEN
    UPDATE public.contas_receber
    SET nf_emitida = false,
        numero_nf = NULL
    WHERE id = OLD.conta_receber_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_sync_nf_emitida
  AFTER INSERT OR UPDATE ON public.notas_fiscais_emitidas
  FOR EACH ROW EXECUTE FUNCTION public.sync_nf_emitida_to_conta_receber();
