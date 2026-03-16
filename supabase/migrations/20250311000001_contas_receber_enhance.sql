-- =============================================
-- Migration: Contas a Receber - Enhancement
-- Adiciona campos faltantes, cria tabela recebimentos,
-- vincula notas_fiscais, triggers de auto-calculo
-- =============================================

-- ---------- 0. Tornar projeto_id opcional (recebimentos nao atrelados a projetos) ----------

ALTER TABLE public.contas_receber ALTER COLUMN projeto_id DROP NOT NULL;

-- ---------- 1. ALTER contas_receber ----------

ALTER TABLE public.contas_receber
  ADD COLUMN IF NOT EXISTS valor_recebido BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS parcela_numero INT,
  ADD COLUMN IF NOT EXISTS parcela_total INT,
  ADD COLUMN IF NOT EXISTS forma_recebimento TEXT CHECK (forma_recebimento IN ('boleto','ted','pix','cartao','deposito','outro')),
  ADD COLUMN IF NOT EXISTS data_recebimento DATE,
  ADD COLUMN IF NOT EXISTS observacao TEXT,
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id);

COMMENT ON COLUMN public.contas_receber.valor_recebido IS 'Total recebido em centavos (soma dos recebimentos)';
COMMENT ON COLUMN public.contas_receber.parcela_numero IS 'Numero da parcela (1, 2, 3...)';
COMMENT ON COLUMN public.contas_receber.parcela_total IS 'Total de parcelas';

-- ---------- 2. CREATE recebimentos ----------

CREATE TABLE IF NOT EXISTS public.recebimentos (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  conta_receber_id UUID        NOT NULL REFERENCES public.contas_receber(id) ON DELETE CASCADE,
  valor            BIGINT      NOT NULL,
  data_recebimento DATE        NOT NULL,
  forma            TEXT        NOT NULL CHECK (forma IN ('boleto','ted','pix','cartao','deposito','outro')),
  comprovante_url  TEXT,
  observacao       TEXT,
  created_by       UUID        REFERENCES auth.users(id),
  created_at       TIMESTAMPTZ DEFAULT now()
);

COMMENT ON TABLE public.recebimentos IS 'Registros individuais de recebimento (pagamentos parciais/totais)';
COMMENT ON COLUMN public.recebimentos.valor IS 'Valor em centavos';

-- ---------- 3. ALTER notas_fiscais ----------

ALTER TABLE public.notas_fiscais
  ADD COLUMN IF NOT EXISTS conta_receber_id UUID REFERENCES public.contas_receber(id);

-- ---------- 4. Indexes ----------

CREATE INDEX IF NOT EXISTS idx_recebimentos_conta ON public.recebimentos(conta_receber_id);
CREATE INDEX IF NOT EXISTS idx_contas_receber_projeto ON public.contas_receber(projeto_id);
CREATE INDEX IF NOT EXISTS idx_contas_receber_cliente ON public.contas_receber(cliente_id);
CREATE INDEX IF NOT EXISTS idx_contas_receber_status ON public.contas_receber(status);
CREATE INDEX IF NOT EXISTS idx_notas_fiscais_conta_receber ON public.notas_fiscais(conta_receber_id);

-- ---------- 5. RLS recebimentos ----------

ALTER TABLE public.recebimentos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "recebimentos_select"
  ON public.recebimentos FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.contas_receber cr WHERE cr.id = conta_receber_id
    )
  );

CREATE POLICY "recebimentos_insert"
  ON public.recebimentos FOR INSERT
  TO authenticated
  WITH CHECK (
    public.get_user_role() IN ('financeiro', 'gerente', 'diretoria')
  );

CREATE POLICY "recebimentos_update"
  ON public.recebimentos FOR UPDATE
  TO authenticated
  USING (
    public.get_user_role() IN ('financeiro', 'gerente', 'diretoria')
  )
  WITH CHECK (
    public.get_user_role() IN ('financeiro', 'gerente', 'diretoria')
  );

-- ---------- 6. Trigger: auto-update valor_recebido e status ----------

CREATE OR REPLACE FUNCTION public.update_conta_receber_on_recebimento()
RETURNS TRIGGER AS $$
DECLARE
  v_total BIGINT;
  v_valor BIGINT;
  v_conta_id UUID;
BEGIN
  v_conta_id := COALESCE(NEW.conta_receber_id, OLD.conta_receber_id);

  SELECT COALESCE(SUM(valor), 0) INTO v_total
  FROM public.recebimentos
  WHERE conta_receber_id = v_conta_id;

  SELECT valor INTO v_valor
  FROM public.contas_receber
  WHERE id = v_conta_id;

  UPDATE public.contas_receber
  SET valor_recebido = v_total,
      status = CASE
        WHEN v_total >= v_valor THEN 'recebido'
        WHEN v_total > 0 THEN 'a_receber'
        ELSE status
      END,
      data_recebimento = CASE
        WHEN v_total >= v_valor THEN CURRENT_DATE
        ELSE data_recebimento
      END
  WHERE id = v_conta_id;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_recebimento_update_conta
  AFTER INSERT OR UPDATE OR DELETE ON public.recebimentos
  FOR EACH ROW EXECUTE FUNCTION public.update_conta_receber_on_recebimento();

-- ---------- 7. Trigger: auto-update projeto_receitas.valor_realizado ----------

CREATE OR REPLACE FUNCTION public.update_projeto_receita_on_recebimento()
RETURNS TRIGGER AS $$
DECLARE
  v_projeto_id UUID;
  v_tipo_receita TEXT;
  v_total BIGINT;
  v_conta_id UUID;
BEGIN
  v_conta_id := COALESCE(NEW.conta_receber_id, OLD.conta_receber_id);

  SELECT projeto_id, tipo_receita INTO v_projeto_id, v_tipo_receita
  FROM public.contas_receber
  WHERE id = v_conta_id;

  IF v_projeto_id IS NOT NULL AND v_tipo_receita IS NOT NULL THEN
    SELECT COALESCE(SUM(r.valor), 0) INTO v_total
    FROM public.recebimentos r
    JOIN public.contas_receber cr ON cr.id = r.conta_receber_id
    WHERE cr.projeto_id = v_projeto_id AND cr.tipo_receita = v_tipo_receita;

    UPDATE public.projeto_receitas
    SET valor_realizado = v_total
    WHERE projeto_id = v_projeto_id AND tipo_receita = v_tipo_receita;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_recebimento_update_projeto_receita
  AFTER INSERT OR UPDATE OR DELETE ON public.recebimentos
  FOR EACH ROW EXECUTE FUNCTION public.update_projeto_receita_on_recebimento();

-- ---------- 8. Audit trigger ----------

CREATE TRIGGER trg_audit_recebimentos
  AFTER INSERT OR UPDATE OR DELETE ON public.recebimentos
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_func();
