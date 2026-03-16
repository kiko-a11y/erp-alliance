-- =============================================
-- Migration: Contas Bancarias (Domicilios Bancarios)
-- Contas bancarias internas da empresa naSala
-- SEM bu_id - sao contas gerais compartilhadas
-- =============================================

-- ---------- 1. CREATE contas_bancarias ----------

CREATE TABLE IF NOT EXISTS public.contas_bancarias (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  nome          TEXT        NOT NULL,
  banco_codigo  TEXT        NOT NULL,
  banco_nome    TEXT        NOT NULL,
  agencia       TEXT        NOT NULL,
  conta         TEXT        NOT NULL,
  tipo_conta    TEXT        NOT NULL DEFAULT 'corrente'
                            CHECK (tipo_conta IN ('corrente', 'poupanca')),
  pix           TEXT,
  tipo_pix      TEXT        CHECK (tipo_pix IN ('cpf', 'cnpj', 'email', 'telefone', 'aleatoria')),
  ativa         BOOLEAN     DEFAULT true,
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);

COMMENT ON TABLE public.contas_bancarias IS 'Contas bancarias internas da empresa (domicilios bancarios)';
COMMENT ON COLUMN public.contas_bancarias.nome IS 'Apelido para identificacao rapida';
COMMENT ON COLUMN public.contas_bancarias.banco_codigo IS 'Codigo FEBRABAN do banco (ex: 033)';

-- ---------- 2. ALTER recebimentos ----------

ALTER TABLE public.recebimentos
  ADD COLUMN IF NOT EXISTS conta_bancaria_id UUID REFERENCES public.contas_bancarias(id);

COMMENT ON COLUMN public.recebimentos.conta_bancaria_id IS 'Conta bancaria onde caiu o recebimento';

-- ---------- 3. ALTER contas_pagar ----------

ALTER TABLE public.contas_pagar
  ADD COLUMN IF NOT EXISTS conta_bancaria_id UUID REFERENCES public.contas_bancarias(id);

COMMENT ON COLUMN public.contas_pagar.conta_bancaria_id IS 'Conta bancaria de origem do pagamento';

-- ---------- 4. Indexes ----------

CREATE INDEX IF NOT EXISTS idx_contas_bancarias_ativa ON public.contas_bancarias(ativa);
CREATE INDEX IF NOT EXISTS idx_recebimentos_conta_bancaria ON public.recebimentos(conta_bancaria_id);
CREATE INDEX IF NOT EXISTS idx_contas_pagar_conta_bancaria ON public.contas_pagar(conta_bancaria_id);

-- ---------- 5. Triggers ----------

CREATE TRIGGER trg_contas_bancarias_updated_at
  BEFORE UPDATE ON public.contas_bancarias
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER trg_audit_contas_bancarias
  AFTER INSERT OR UPDATE OR DELETE ON public.contas_bancarias
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_func();

-- ---------- 6. RLS ----------

ALTER TABLE public.contas_bancarias ENABLE ROW LEVEL SECURITY;

CREATE POLICY "cb_select_autenticados"
  ON public.contas_bancarias FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "cb_insert_financeiro_up"
  ON public.contas_bancarias FOR INSERT
  TO authenticated
  WITH CHECK (
    public.get_user_role() IN ('financeiro', 'gerente', 'diretoria')
  );

CREATE POLICY "cb_update_financeiro_up"
  ON public.contas_bancarias FOR UPDATE
  TO authenticated
  USING (
    public.get_user_role() IN ('financeiro', 'gerente', 'diretoria')
  )
  WITH CHECK (
    public.get_user_role() IN ('financeiro', 'gerente', 'diretoria')
  );

CREATE POLICY "cb_delete_diretoria"
  ON public.contas_bancarias FOR DELETE
  TO authenticated
  USING (public.get_user_role() = 'diretoria');
