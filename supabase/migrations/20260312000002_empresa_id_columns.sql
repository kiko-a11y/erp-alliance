-- Adiciona empresa_id (opcional) nas tabelas financeiras
-- Permite vincular transações a um CNPJ específico do grupo

-- Contas a Pagar
ALTER TABLE public.contas_pagar
  ADD COLUMN IF NOT EXISTS empresa_id UUID REFERENCES public.empresas(id);
CREATE INDEX IF NOT EXISTS idx_cp_empresa ON public.contas_pagar(empresa_id);

-- Contas a Receber
ALTER TABLE public.contas_receber
  ADD COLUMN IF NOT EXISTS empresa_id UUID REFERENCES public.empresas(id);
CREATE INDEX IF NOT EXISTS idx_cr_empresa ON public.contas_receber(empresa_id);

-- Notas Fiscais Recebidas
ALTER TABLE public.notas_fiscais
  ADD COLUMN IF NOT EXISTS empresa_id UUID REFERENCES public.empresas(id);
CREATE INDEX IF NOT EXISTS idx_nf_empresa ON public.notas_fiscais(empresa_id);

-- Notas Fiscais Emitidas
ALTER TABLE public.notas_fiscais_emitidas
  ADD COLUMN IF NOT EXISTS empresa_id UUID REFERENCES public.empresas(id);
CREATE INDEX IF NOT EXISTS idx_nfe_empresa ON public.notas_fiscais_emitidas(empresa_id);

-- Contas Bancárias (opcional — conta pode ser compartilhada entre empresas)
ALTER TABLE public.contas_bancarias
  ADD COLUMN IF NOT EXISTS empresa_id UUID REFERENCES public.empresas(id);

-- Transferências Bancárias
ALTER TABLE public.transferencias_bancarias
  ADD COLUMN IF NOT EXISTS empresa_id UUID REFERENCES public.empresas(id);
