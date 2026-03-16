-- Migration: Numero de programacao + ajustes UX
-- Kiko roda manualmente no SQL Editor do Supabase

-- 1. Sequence para numero de programacao
CREATE SEQUENCE IF NOT EXISTS public.conta_pagar_seq START 1;

-- 2. Coluna numero_programacao
ALTER TABLE public.contas_pagar
ADD COLUMN numero_programacao TEXT;

-- 3. Trigger para gerar automaticamente CP-00001, CP-00002, etc
CREATE OR REPLACE FUNCTION public.gerar_numero_programacao()
RETURNS TRIGGER AS $$
BEGIN
  NEW.numero_programacao := 'CP-' || LPAD(nextval('public.conta_pagar_seq')::TEXT, 5, '0');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_numero_programacao
  BEFORE INSERT ON public.contas_pagar
  FOR EACH ROW
  EXECUTE FUNCTION public.gerar_numero_programacao();

-- 4. Remover NOT NULL de data_vencimento (campo removido do form)
ALTER TABLE public.contas_pagar
ALTER COLUMN data_vencimento DROP NOT NULL;
