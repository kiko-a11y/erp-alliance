-- ============================================================================
-- Migration: Sincronizar receita_tipo_template com TIPOS_RECEITA_PADRAO
-- Garante que os nomes dos templates sejam identicos ao frontend.
-- ============================================================================

-- 1. Limpar templates antigos de eventos_cidade (nomes diferentes do padrao)
DELETE FROM public.receita_tipo_template WHERE tipo_bu = 'eventos_cidade';

-- 2. Inserir todos os tipos padrao para eventos_cidade
INSERT INTO public.receita_tipo_template (tipo_bu, nome, ordem) VALUES
  ('eventos_cidade', 'Pagamento cliente',       1),
  ('eventos_cidade', 'Bilheteria',              2),
  ('eventos_cidade', 'Venda Bar',               3),
  ('eventos_cidade', 'Venda Food',              4),
  ('eventos_cidade', 'Camarotes',               5),
  ('eventos_cidade', 'Patrocinio Verba Direta', 6),
  ('eventos_cidade', 'Patrocinio Lei ICMS',     7),
  ('eventos_cidade', 'Patrocinio Lei IR',       8),
  ('eventos_cidade', 'Bonificacao',             9),
  ('eventos_cidade', 'Rebate',                 10),
  ('eventos_cidade', 'Estacionamento',         11),
  ('eventos_cidade', 'Baleiro',                12),
  ('eventos_cidade', 'Lojinha',                13),
  ('eventos_cidade', 'Brincadeiras',           14),
  ('eventos_cidade', 'Outras receitas',        15);

-- 3. Atualizar template nsco (renomear 'Cliente' para 'Pagamento cliente')
UPDATE public.receita_tipo_template
SET nome = 'Pagamento cliente'
WHERE tipo_bu = 'nsco' AND nome = 'Cliente';
