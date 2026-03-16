-- Migration: Campos extras para contas_pagar + tabela de faixas de preco
-- Adiciona numero_nf, quantidade e valor_unitario a contas_pagar
-- Cria tabela subgrupo_faixas_preco para alertas de preco manuais
-- Cria bucket de storage para upload de notas fiscais

-- 1. Novas colunas em contas_pagar
ALTER TABLE public.contas_pagar
ADD COLUMN numero_nf TEXT,
ADD COLUMN quantidade NUMERIC(10,2) DEFAULT 1,
ADD COLUMN valor_unitario BIGINT DEFAULT 0;

COMMENT ON COLUMN public.contas_pagar.numero_nf IS 'Numero da nota fiscal';
COMMENT ON COLUMN public.contas_pagar.quantidade IS 'Quantidade de itens/servicos';
COMMENT ON COLUMN public.contas_pagar.valor_unitario IS 'Valor unitario em centavos';

-- 2. Tabela de faixas de preco por subgrupo (para alertas manuais)
CREATE TABLE public.subgrupo_faixas_preco (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subgrupo_id     UUID NOT NULL REFERENCES public.projeto_subgrupos(id) ON DELETE CASCADE,
  valor_minimo    BIGINT NOT NULL DEFAULT 0,
  valor_maximo    BIGINT NOT NULL DEFAULT 0,
  descricao       TEXT,
  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now(),
  UNIQUE(subgrupo_id)
);

ALTER TABLE public.subgrupo_faixas_preco ENABLE ROW LEVEL SECURITY;

CREATE POLICY "faixas_select" ON public.subgrupo_faixas_preco
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "faixas_manage" ON public.subgrupo_faixas_preco
  FOR ALL TO authenticated
  USING (public.get_user_role() IN ('gerente', 'diretoria', 'financeiro'))
  WITH CHECK (public.get_user_role() IN ('gerente', 'diretoria', 'financeiro'));

-- 3. Bucket de storage para notas fiscais
INSERT INTO storage.buckets (id, name, public)
VALUES ('notas-fiscais', 'notas-fiscais', false)
ON CONFLICT DO NOTHING;

CREATE POLICY "nf_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'notas-fiscais');

CREATE POLICY "nf_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'notas-fiscais');
