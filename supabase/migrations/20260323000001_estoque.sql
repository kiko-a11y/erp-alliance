-- ============================================================
-- Estoque Central + CMV por Projeto
-- ============================================================

-- Unidade de medida
CREATE TYPE public.unidade_medida AS ENUM (
  'un', 'cx', 'pc', 'kg', 'g', 'lt', 'ml', 'mt', 'mt2', 'par', 'kit', 'rl', 'fl', 'pct'
);

-- Tipo de movimentacao
CREATE TYPE public.tipo_movimentacao_estoque AS ENUM ('entrada', 'saida', 'ajuste');

-- ---------- Categorias de produto ----------
CREATE TABLE IF NOT EXISTS public.produto_categorias (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Produtos ----------
CREATE TABLE IF NOT EXISTS public.produtos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL,
  descricao TEXT,
  codigo TEXT,
  categoria_id UUID REFERENCES public.produto_categorias(id),
  unidade unidade_medida NOT NULL DEFAULT 'un',
  estoque_minimo NUMERIC(12,4) DEFAULT 0,
  ativo BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES public.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_produtos_nome ON public.produtos(nome);
CREATE INDEX idx_produtos_codigo ON public.produtos(codigo);
CREATE INDEX idx_produtos_categoria ON public.produtos(categoria_id);
CREATE INDEX idx_produtos_ativo ON public.produtos(ativo);

-- ---------- Movimentacoes de estoque ----------
CREATE TABLE IF NOT EXISTS public.estoque_movimentacoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  produto_id UUID NOT NULL REFERENCES public.produtos(id) ON DELETE RESTRICT,
  tipo tipo_movimentacao_estoque NOT NULL,
  quantidade NUMERIC(12,4) NOT NULL,
  custo_unitario BIGINT NOT NULL DEFAULT 0,
  custo_total BIGINT NOT NULL DEFAULT 0,
  -- Referencia (NF de compra, projeto, etc.)
  nota_fiscal TEXT,
  fornecedor_id UUID REFERENCES public.fornecedores(id),
  projeto_id UUID REFERENCES public.projetos(id),
  observacao TEXT,
  created_by UUID REFERENCES public.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_estoque_mov_produto ON public.estoque_movimentacoes(produto_id);
CREATE INDEX idx_estoque_mov_tipo ON public.estoque_movimentacoes(tipo);
CREATE INDEX idx_estoque_mov_projeto ON public.estoque_movimentacoes(projeto_id);
CREATE INDEX idx_estoque_mov_created ON public.estoque_movimentacoes(created_at DESC);

-- ---------- View: Saldo atual por produto (custo medio ponderado) ----------
CREATE OR REPLACE VIEW public.estoque_saldos AS
WITH entradas AS (
  SELECT
    produto_id,
    SUM(CASE WHEN tipo = 'entrada' THEN quantidade WHEN tipo = 'saida' THEN -quantidade ELSE 0 END) AS saldo_quantidade,
    SUM(CASE WHEN tipo = 'entrada' THEN custo_total ELSE 0 END) AS total_entradas_valor,
    SUM(CASE WHEN tipo = 'entrada' THEN quantidade ELSE 0 END) AS total_entradas_qtd,
    SUM(CASE WHEN tipo = 'saida' THEN custo_total ELSE 0 END) AS total_saidas_valor,
    SUM(CASE WHEN tipo = 'saida' THEN quantidade ELSE 0 END) AS total_saidas_qtd
  FROM public.estoque_movimentacoes
  GROUP BY produto_id
)
SELECT
  p.id AS produto_id,
  p.nome AS produto_nome,
  p.codigo AS produto_codigo,
  p.unidade,
  pc.nome AS categoria_nome,
  COALESCE(e.saldo_quantidade, 0) AS saldo_quantidade,
  CASE
    WHEN COALESCE(e.total_entradas_qtd, 0) > 0
    THEN (e.total_entradas_valor / e.total_entradas_qtd)::BIGINT
    ELSE 0
  END AS custo_medio,
  COALESCE(e.total_entradas_valor, 0) AS total_entradas_valor,
  COALESCE(e.total_saidas_valor, 0) AS total_saidas_valor,
  p.estoque_minimo,
  COALESCE(e.saldo_quantidade, 0) <= p.estoque_minimo AS abaixo_minimo
FROM public.produtos p
LEFT JOIN entradas e ON e.produto_id = p.id
LEFT JOIN public.produto_categorias pc ON pc.id = p.categoria_id
WHERE p.ativo = true;

-- ---------- View: CMV por projeto ----------
CREATE OR REPLACE VIEW public.cmv_por_projeto AS
SELECT
  m.projeto_id,
  pr.nome AS projeto_nome,
  SUM(m.custo_total) AS cmv_total,
  COUNT(DISTINCT m.produto_id) AS qtd_produtos,
  COUNT(*) AS qtd_movimentacoes,
  MIN(m.created_at) AS primeira_saida,
  MAX(m.created_at) AS ultima_saida
FROM public.estoque_movimentacoes m
JOIN public.projetos pr ON pr.id = m.projeto_id
WHERE m.tipo = 'saida' AND m.projeto_id IS NOT NULL
GROUP BY m.projeto_id, pr.nome;

-- ---------- Trigger updated_at para produtos ----------
CREATE OR REPLACE FUNCTION public.handle_produtos_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_produtos_updated_at
  BEFORE UPDATE ON public.produtos
  FOR EACH ROW EXECUTE FUNCTION public.handle_produtos_updated_at();

-- ---------- RLS ----------
ALTER TABLE public.produto_categorias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.produtos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.estoque_movimentacoes ENABLE ROW LEVEL SECURITY;

-- Categorias
CREATE POLICY "categorias_select" ON public.produto_categorias
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "categorias_insert" ON public.produto_categorias
  FOR INSERT TO authenticated WITH CHECK (get_user_role() != 'convidado');
CREATE POLICY "categorias_update" ON public.produto_categorias
  FOR UPDATE TO authenticated USING (get_user_role() != 'convidado');
CREATE POLICY "categorias_delete" ON public.produto_categorias
  FOR DELETE TO authenticated USING (get_user_role() IN ('gerente', 'diretoria'));

-- Produtos
CREATE POLICY "produtos_select" ON public.produtos
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "produtos_insert" ON public.produtos
  FOR INSERT TO authenticated WITH CHECK (get_user_role() != 'convidado');
CREATE POLICY "produtos_update" ON public.produtos
  FOR UPDATE TO authenticated USING (get_user_role() != 'convidado');
CREATE POLICY "produtos_delete" ON public.produtos
  FOR DELETE TO authenticated USING (get_user_role() IN ('gerente', 'diretoria'));

-- Movimentacoes
CREATE POLICY "movimentacoes_select" ON public.estoque_movimentacoes
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "movimentacoes_insert" ON public.estoque_movimentacoes
  FOR INSERT TO authenticated WITH CHECK (get_user_role() != 'convidado');
