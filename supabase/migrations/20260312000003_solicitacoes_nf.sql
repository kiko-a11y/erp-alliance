-- Solicitações de Emissão de NF
CREATE TABLE public.solicitacoes_nf (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id      UUID REFERENCES public.clientes(id),
  projeto_id      UUID REFERENCES public.projetos(id),
  bu_id           UUID NOT NULL REFERENCES public.business_units(id),
  empresa_id      UUID REFERENCES public.empresas(id),
  descricao       TEXT NOT NULL,
  valor_total     BIGINT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'pendente'
                  CHECK (status IN ('pendente','em_andamento','emitida','rejeitada','cancelada')),
  motivo_rejeicao TEXT,
  observacao      TEXT,
  created_by      UUID REFERENCES auth.users(id),
  processado_por  UUID REFERENCES auth.users(id),
  processado_em   TIMESTAMPTZ,
  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE public.solicitacoes_nf_parcelas (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  solicitacao_nf_id UUID NOT NULL REFERENCES public.solicitacoes_nf(id) ON DELETE CASCADE,
  numero            INT NOT NULL,
  valor             BIGINT NOT NULL,
  data_vencimento   DATE NOT NULL,
  observacao        TEXT,
  conta_receber_id  UUID REFERENCES public.contas_receber(id),
  created_at        TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_sol_nf_status ON public.solicitacoes_nf(status);
CREATE INDEX idx_sol_nf_created_by ON public.solicitacoes_nf(created_by);
CREATE INDEX idx_sol_nf_parcelas_sol ON public.solicitacoes_nf_parcelas(solicitacao_nf_id);

ALTER TABLE public.solicitacoes_nf ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.solicitacoes_nf_parcelas ENABLE ROW LEVEL SECURITY;

CREATE POLICY sel_sol_nf ON public.solicitacoes_nf FOR SELECT TO authenticated USING (true);
CREATE POLICY ins_sol_nf ON public.solicitacoes_nf FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY upd_sol_nf ON public.solicitacoes_nf FOR UPDATE TO authenticated
  USING ((SELECT role FROM public.users WHERE id = auth.uid()) IN ('financeiro','gerente','diretoria'));

CREATE POLICY sel_sol_nf_p ON public.solicitacoes_nf_parcelas FOR SELECT TO authenticated USING (true);
CREATE POLICY ins_sol_nf_p ON public.solicitacoes_nf_parcelas FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY upd_sol_nf_p ON public.solicitacoes_nf_parcelas FOR UPDATE TO authenticated
  USING ((SELECT role FROM public.users WHERE id = auth.uid()) IN ('financeiro','gerente','diretoria'));
