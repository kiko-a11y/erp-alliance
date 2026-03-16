-- ============================================================================
-- Migration: Planilha de Orcamento do Projeto (Monday-style)
-- Cria tabela de templates e tabela de itens por projeto.
-- ============================================================================

-- 1. Tabela de template (linhas guia configuradas por tipo_bu)
-- ============================================================================

CREATE TABLE public.projeto_item_orcamento_template (
  id                    UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo_bu               TEXT        NOT NULL,
  grupo_template_id     UUID        NOT NULL REFERENCES public.projeto_grupo_template(id) ON DELETE CASCADE,
  subgrupo_template_id  UUID        NOT NULL REFERENCES public.projeto_subgrupo_template(id) ON DELETE CASCADE,
  descricao             TEXT        DEFAULT '',
  ordem                 INTEGER     NOT NULL DEFAULT 0,
  created_at            TIMESTAMPTZ DEFAULT now(),
  updated_at            TIMESTAMPTZ DEFAULT now()
);

COMMENT ON TABLE public.projeto_item_orcamento_template IS 'Template de linhas de orcamento por tipo de BU';

CREATE INDEX idx_piot_tipo_bu ON public.projeto_item_orcamento_template (tipo_bu);

CREATE TRIGGER trg_piot_updated_at
  BEFORE UPDATE ON public.projeto_item_orcamento_template
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER trg_audit_piot
  AFTER INSERT OR UPDATE OR DELETE ON public.projeto_item_orcamento_template
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_func();

ALTER TABLE public.projeto_item_orcamento_template ENABLE ROW LEVEL SECURITY;

CREATE POLICY "piot_select"
  ON public.projeto_item_orcamento_template FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "piot_modify"
  ON public.projeto_item_orcamento_template FOR ALL
  TO authenticated
  USING (public.get_user_role() IN ('gerente', 'diretoria'))
  WITH CHECK (public.get_user_role() IN ('gerente', 'diretoria'));


-- 2. Tabela de itens do orcamento (por projeto)
-- ============================================================================

CREATE TABLE public.projeto_itens_orcamento (
  id                         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  projeto_id                 UUID        NOT NULL REFERENCES public.projetos(id) ON DELETE CASCADE,
  grupo_id                   UUID        NOT NULL REFERENCES public.projeto_grupos(id) ON DELETE CASCADE,
  subgrupo_id                UUID        NOT NULL REFERENCES public.projeto_subgrupos(id) ON DELETE CASCADE,
  responsavel_id             UUID        REFERENCES public.users(id),
  fornecedor_id              UUID        REFERENCES public.fornecedores(id),
  descricao                  TEXT        DEFAULT '',
  -- Orcado (previsto)
  qtd_orcado                 NUMERIC(10,2) NOT NULL DEFAULT 1,
  dias_orcado                NUMERIC(10,2) NOT NULL DEFAULT 1,
  valor_unitario_orcado      BIGINT      NOT NULL DEFAULT 0,
  -- Realizado (contratado)
  qtd_realizado              NUMERIC(10,2) NOT NULL DEFAULT 0,
  dias_realizado             NUMERIC(10,2) NOT NULL DEFAULT 0,
  valor_unitario_realizado   BIGINT      NOT NULL DEFAULT 0,
  -- Lei de incentivo (placeholder futuro)
  valor_lei_incentivo        BIGINT      NOT NULL DEFAULT 0,
  projeto_lei                TEXT        DEFAULT '',
  -- Meta
  observacao                 TEXT        DEFAULT '',
  ordem                      INTEGER     NOT NULL DEFAULT 0,
  is_template_row            BOOLEAN     NOT NULL DEFAULT false,
  created_by                 UUID        NOT NULL REFERENCES public.users(id),
  created_at                 TIMESTAMPTZ DEFAULT now(),
  updated_at                 TIMESTAMPTZ DEFAULT now()
);

COMMENT ON TABLE public.projeto_itens_orcamento IS 'Itens individuais do orcamento do projeto (planilha Monday-style)';
COMMENT ON COLUMN public.projeto_itens_orcamento.valor_unitario_orcado IS 'Valor unitario orcado em centavos';
COMMENT ON COLUMN public.projeto_itens_orcamento.valor_unitario_realizado IS 'Valor unitario realizado em centavos';
COMMENT ON COLUMN public.projeto_itens_orcamento.is_template_row IS 'Linha originada do template — nao pode ser excluida pelo usuario';

CREATE INDEX idx_pio_projeto_id ON public.projeto_itens_orcamento (projeto_id);
CREATE INDEX idx_pio_grupo_id ON public.projeto_itens_orcamento (grupo_id);
CREATE INDEX idx_pio_subgrupo_id ON public.projeto_itens_orcamento (subgrupo_id);

CREATE TRIGGER trg_pio_updated_at
  BEFORE UPDATE ON public.projeto_itens_orcamento
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER trg_audit_pio
  AFTER INSERT OR UPDATE OR DELETE ON public.projeto_itens_orcamento
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_func();

ALTER TABLE public.projeto_itens_orcamento ENABLE ROW LEVEL SECURITY;

-- SELECT: herda visibilidade do projeto
CREATE POLICY "pio_select"
  ON public.projeto_itens_orcamento FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projetos p
      WHERE p.id = projeto_id
        AND (
          public.get_user_role() IN ('gerente', 'diretoria')
          OR p.bu_id IN (SELECT public.get_user_bus())
        )
    )
  );

-- INSERT: operacional+
CREATE POLICY "pio_insert"
  ON public.projeto_itens_orcamento FOR INSERT
  TO authenticated
  WITH CHECK (
    public.get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria')
  );

-- UPDATE: operacional+
CREATE POLICY "pio_update"
  ON public.projeto_itens_orcamento FOR UPDATE
  TO authenticated
  USING (
    public.get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria')
  )
  WITH CHECK (
    public.get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria')
  );

-- DELETE: operacional+ (frontend impede exclusao de template_rows)
CREATE POLICY "pio_delete"
  ON public.projeto_itens_orcamento FOR DELETE
  TO authenticated
  USING (
    public.get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria')
  );
