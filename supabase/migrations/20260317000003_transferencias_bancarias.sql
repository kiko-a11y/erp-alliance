-- Transferências entre contas bancárias
-- Registra movimentações internas (ex: Santander → Bradesco)

CREATE TABLE public.transferencias_bancarias (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conta_origem_id   UUID NOT NULL REFERENCES public.contas_bancarias(id),
  conta_destino_id  UUID NOT NULL REFERENCES public.contas_bancarias(id),
  valor             BIGINT NOT NULL CHECK (valor > 0),
  data_transferencia DATE NOT NULL,
  descricao         TEXT,
  status            TEXT DEFAULT 'pendente' CHECK (status IN ('pendente', 'realizada', 'cancelada')),
  created_by        UUID REFERENCES auth.users(id),
  created_at        TIMESTAMPTZ DEFAULT now(),
  updated_at        TIMESTAMPTZ DEFAULT now(),
  CONSTRAINT chk_contas_diferentes CHECK (conta_origem_id <> conta_destino_id)
);

-- RLS
ALTER TABLE public.transferencias_bancarias ENABLE ROW LEVEL SECURITY;

CREATE POLICY sel_transferencias ON public.transferencias_bancarias
  FOR SELECT TO authenticated USING (true);

CREATE POLICY ins_transferencias ON public.transferencias_bancarias
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT role FROM public.users WHERE id = auth.uid()) IN ('financeiro', 'gerente', 'diretoria'));

CREATE POLICY upd_transferencias ON public.transferencias_bancarias
  FOR UPDATE TO authenticated
  USING ((SELECT role FROM public.users WHERE id = auth.uid()) IN ('financeiro', 'gerente', 'diretoria'));

-- Indexes
CREATE INDEX idx_transf_origem ON public.transferencias_bancarias(conta_origem_id);
CREATE INDEX idx_transf_destino ON public.transferencias_bancarias(conta_destino_id);
CREATE INDEX idx_transf_data ON public.transferencias_bancarias(data_transferencia);

-- Audit updated_at
CREATE TRIGGER trg_updated_at_transferencias
  BEFORE UPDATE ON public.transferencias_bancarias
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
