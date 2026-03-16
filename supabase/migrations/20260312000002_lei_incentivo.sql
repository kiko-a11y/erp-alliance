-- ============================================================
-- Migration: Lei de Incentivo a Cultura
-- Tabelas: proponentes, projetos_lei, patrocinadores, alocacoes_incentivo
-- ============================================================

-- ============================================================
-- 1. Proponentes (entidades proponentes de projetos de lei)
-- ============================================================

CREATE TABLE public.proponentes (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  nome       TEXT        NOT NULL,
  cnpj       TEXT,
  contato    JSONB       DEFAULT '{}'::jsonb,
  ativo      BOOLEAN     DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_proponentes_cnpj ON public.proponentes(cnpj);

CREATE TRIGGER trg_proponentes_updated_at
  BEFORE UPDATE ON public.proponentes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

ALTER TABLE public.proponentes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "proponentes_select"
  ON public.proponentes FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "proponentes_insert"
  ON public.proponentes FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT role FROM public.users WHERE id = auth.uid())
    IN ('operacional','financeiro','gerente','diretoria')
  );

CREATE POLICY "proponentes_update"
  ON public.proponentes FOR UPDATE TO authenticated
  USING (
    (SELECT role FROM public.users WHERE id = auth.uid())
    IN ('operacional','financeiro','gerente','diretoria')
  );

CREATE POLICY "proponentes_delete"
  ON public.proponentes FOR DELETE TO authenticated
  USING (
    (SELECT role FROM public.users WHERE id = auth.uid())
    IN ('operacional','financeiro','gerente','diretoria')
  );

-- ============================================================
-- 2. Projetos de Lei (projetos culturais inscritos em leis)
-- ============================================================

CREATE TABLE public.projetos_lei (
  id                    UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  proponente_id         UUID        NOT NULL REFERENCES public.proponentes(id),
  projeto_id            UUID        NOT NULL REFERENCES public.projetos(id) ON DELETE CASCADE,
  bu_id                 UUID        NOT NULL REFERENCES public.business_units(id),
  numero_ca             TEXT,
  nome                  TEXT        NOT NULL,
  modalidade            TEXT        NOT NULL CHECK (modalidade IN ('IR','ICMS')),
  status                TEXT        NOT NULL DEFAULT 'inscrito'
                        CHECK (status IN ('inscrito','aprovado','prestacao_contas','finalizado')),
  valor_inscrito        BIGINT      NOT NULL DEFAULT 0,
  valor_captado         BIGINT      NOT NULL DEFAULT 0,
  arquivo_planilha_url  TEXT,
  arquivo_pdf_url       TEXT,
  arquivo_prestacao_url TEXT,
  created_at            TIMESTAMPTZ DEFAULT now(),
  updated_at            TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_projetos_lei_projeto ON public.projetos_lei(projeto_id);
CREATE INDEX idx_projetos_lei_proponente ON public.projetos_lei(proponente_id);
CREATE INDEX idx_projetos_lei_bu ON public.projetos_lei(bu_id);

CREATE TRIGGER trg_projetos_lei_updated_at
  BEFORE UPDATE ON public.projetos_lei
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

ALTER TABLE public.projetos_lei ENABLE ROW LEVEL SECURITY;

CREATE POLICY "projetos_lei_select"
  ON public.projetos_lei FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "projetos_lei_insert"
  ON public.projetos_lei FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT role FROM public.users WHERE id = auth.uid())
    IN ('operacional','financeiro','gerente','diretoria')
  );

CREATE POLICY "projetos_lei_update"
  ON public.projetos_lei FOR UPDATE TO authenticated
  USING (
    (SELECT role FROM public.users WHERE id = auth.uid())
    IN ('operacional','financeiro','gerente','diretoria')
  );

CREATE POLICY "projetos_lei_delete"
  ON public.projetos_lei FOR DELETE TO authenticated
  USING (
    (SELECT role FROM public.users WHERE id = auth.uid())
    IN ('operacional','financeiro','gerente','diretoria')
  );

-- ============================================================
-- 3. Patrocinadores (sponsors, com link opcional a clientes)
-- ============================================================

CREATE TABLE public.patrocinadores (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  cnpj          TEXT,
  razao_social  TEXT        NOT NULL,
  contato       JSONB       DEFAULT '{}'::jsonb,
  cliente_id    UUID        REFERENCES public.clientes(id),
  ativo         BOOLEAN     DEFAULT true,
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_patrocinadores_cnpj ON public.patrocinadores(cnpj);
CREATE INDEX idx_patrocinadores_cliente ON public.patrocinadores(cliente_id);

CREATE TRIGGER trg_patrocinadores_updated_at
  BEFORE UPDATE ON public.patrocinadores
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

ALTER TABLE public.patrocinadores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "patrocinadores_select"
  ON public.patrocinadores FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "patrocinadores_insert"
  ON public.patrocinadores FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT role FROM public.users WHERE id = auth.uid())
    IN ('operacional','financeiro','gerente','diretoria')
  );

CREATE POLICY "patrocinadores_update"
  ON public.patrocinadores FOR UPDATE TO authenticated
  USING (
    (SELECT role FROM public.users WHERE id = auth.uid())
    IN ('operacional','financeiro','gerente','diretoria')
  );

CREATE POLICY "patrocinadores_delete"
  ON public.patrocinadores FOR DELETE TO authenticated
  USING (
    (SELECT role FROM public.users WHERE id = auth.uid())
    IN ('operacional','financeiro','gerente','diretoria')
  );

-- ============================================================
-- 4. Alocacoes de Incentivo (patrocinador → projeto de lei)
-- ============================================================

CREATE TABLE public.alocacoes_incentivo (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  patrocinador_id   UUID        NOT NULL REFERENCES public.patrocinadores(id),
  projeto_lei_id    UUID        NOT NULL REFERENCES public.projetos_lei(id) ON DELETE CASCADE,
  valor             BIGINT      NOT NULL DEFAULT 0,
  observacao        TEXT,
  created_at        TIMESTAMPTZ DEFAULT now(),
  updated_at        TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_alocacoes_patrocinador ON public.alocacoes_incentivo(patrocinador_id);
CREATE INDEX idx_alocacoes_projeto_lei ON public.alocacoes_incentivo(projeto_lei_id);

CREATE TRIGGER trg_alocacoes_incentivo_updated_at
  BEFORE UPDATE ON public.alocacoes_incentivo
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

ALTER TABLE public.alocacoes_incentivo ENABLE ROW LEVEL SECURITY;

CREATE POLICY "alocacoes_incentivo_select"
  ON public.alocacoes_incentivo FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "alocacoes_incentivo_insert"
  ON public.alocacoes_incentivo FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT role FROM public.users WHERE id = auth.uid())
    IN ('operacional','financeiro','gerente','diretoria')
  );

CREATE POLICY "alocacoes_incentivo_update"
  ON public.alocacoes_incentivo FOR UPDATE TO authenticated
  USING (
    (SELECT role FROM public.users WHERE id = auth.uid())
    IN ('operacional','financeiro','gerente','diretoria')
  );

CREATE POLICY "alocacoes_incentivo_delete"
  ON public.alocacoes_incentivo FOR DELETE TO authenticated
  USING (
    (SELECT role FROM public.users WHERE id = auth.uid())
    IN ('operacional','financeiro','gerente','diretoria')
  );

-- ============================================================
-- 5. Trigger: atualizar valor_captado no projeto_lei
-- ============================================================

CREATE OR REPLACE FUNCTION public.update_projeto_lei_captado()
RETURNS TRIGGER AS $$
DECLARE
  target_id UUID;
BEGIN
  -- Determina qual projeto_lei recalcular
  IF TG_OP = 'DELETE' THEN
    target_id := OLD.projeto_lei_id;
  ELSE
    target_id := NEW.projeto_lei_id;
  END IF;

  UPDATE public.projetos_lei
  SET valor_captado = COALESCE(
    (SELECT SUM(valor) FROM public.alocacoes_incentivo WHERE projeto_lei_id = target_id),
    0
  )
  WHERE id = target_id;

  -- Se houve UPDATE e mudou de projeto_lei, recalcula o antigo tambem
  IF TG_OP = 'UPDATE' AND OLD.projeto_lei_id IS DISTINCT FROM NEW.projeto_lei_id THEN
    UPDATE public.projetos_lei
    SET valor_captado = COALESCE(
      (SELECT SUM(valor) FROM public.alocacoes_incentivo WHERE projeto_lei_id = OLD.projeto_lei_id),
      0
    )
    WHERE id = OLD.projeto_lei_id;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_alocacoes_update_captado
  AFTER INSERT OR UPDATE OR DELETE ON public.alocacoes_incentivo
  FOR EACH ROW EXECUTE FUNCTION public.update_projeto_lei_captado();

-- ============================================================
-- 6. Coluna FK em projeto_itens_orcamento
-- ============================================================

ALTER TABLE public.projeto_itens_orcamento
  ADD COLUMN projeto_lei_id UUID REFERENCES public.projetos_lei(id);
