-- Baixa direta (pagamento direto pelo cliente ao fornecedor)
ALTER TABLE public.projeto_itens_orcamento
  ADD COLUMN IF NOT EXISTS baixa_direta BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS baixa_direta_em TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS baixa_direta_por UUID REFERENCES public.users(id);

-- Imposto real do projeto (percentual efetivo de impostos pagos pela nSala ao emitir NFs)
-- Default 12% = 1200 (armazenado como centésimos de percentual para precisão)
ALTER TABLE public.projetos
  ADD COLUMN IF NOT EXISTS imposto_real_percentual NUMERIC(5,2) DEFAULT 12.00;

COMMENT ON COLUMN public.projeto_itens_orcamento.baixa_direta IS 'Indica que o cliente pagou diretamente ao fornecedor (sem passar pelo caixa da nSala)';
COMMENT ON COLUMN public.projetos.imposto_real_percentual IS 'Percentual de imposto real pago pela nSala ao emitir NFs para o cliente (default 12%)';
