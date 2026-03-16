-- Coluna tipo_item: produto ou servico (para fins fiscais)
ALTER TABLE public.contas_pagar
ADD COLUMN tipo_item TEXT DEFAULT 'servico'
CHECK (tipo_item IN ('produto', 'servico'));
