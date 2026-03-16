-- Comprovante de pagamento para contas a pagar
-- comprovante_url: upload manual do comprovante bancário oficial
-- comprovante_auto_url: PDF gerado automaticamente pelo ERP (aviso de pagamento)

ALTER TABLE public.contas_pagar
  ADD COLUMN IF NOT EXISTS comprovante_url TEXT,
  ADD COLUMN IF NOT EXISTS comprovante_auto_url TEXT;

COMMENT ON COLUMN public.contas_pagar.comprovante_url IS 'Path no storage do comprovante bancário (upload manual)';
COMMENT ON COLUMN public.contas_pagar.comprovante_auto_url IS 'Path no storage do aviso de pagamento gerado pelo ERP';
