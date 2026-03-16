-- ============================================================================
-- ERP naSala - Seed (Dados Iniciais)
-- Todos os dados em Português (Brasil)
-- Arquivo idempotente: pode ser executado múltiplas vezes sem duplicar dados
-- ============================================================================

-- ============================================================================
-- 1. UNIDADES DE NEGÓCIO (Business Units)
-- ============================================================================

INSERT INTO public.business_units (nome, tipo_bu, cidade) VALUES
  ('nSco BH',     'nsco',            'Belo Horizonte'),
  ('nSco SP',     'nsco',            'São Paulo'),
  ('nS Eventos',  'eventos_cidade',  'Belo Horizonte'),
  ('Cidade',      'eventos_cidade',  'Belo Horizonte'),
  ('Complex',     'complex',         'Belo Horizonte'),
  ('naSala',      'administrativo',  'Belo Horizonte')
ON CONFLICT DO NOTHING;


-- ============================================================================
-- 2. TEMPLATES DE GRUPOS E SUBGRUPOS DE CUSTOS — tipo 'nsco'
-- ============================================================================
-- Usa DO $$ para capturar os IDs dos grupos e inserir os subgrupos vinculados.
-- Cada grupo recebe um número sequencial e ordem equivalente.
-- Os subgrupos recebem ordem sequencial dentro do grupo.
-- ============================================================================

DO $$
DECLARE
  v_grupo_id UUID;
BEGIN

  -- -------------------------------------------------------
  -- Grupo 1 — Artístico (nsco)
  -- -------------------------------------------------------
  INSERT INTO public.projeto_grupo_template (tipo_bu, numero, nome, ordem)
  VALUES ('nsco', 1, 'Artístico', 1)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_grupo_id;

  -- Se já existia, buscar o id
  IF v_grupo_id IS NULL THEN
    SELECT id INTO v_grupo_id
    FROM public.projeto_grupo_template
    WHERE tipo_bu = 'nsco' AND numero = 1;
  END IF;

  INSERT INTO public.projeto_subgrupo_template (grupo_template_id, nome, requer_descricao, ordem) VALUES
    (v_grupo_id, 'Cachê',               false, 1),
    (v_grupo_id, 'Passagem aérea',      false, 2),
    (v_grupo_id, 'Logística',           false, 3),
    (v_grupo_id, 'Alimentação',         false, 4),
    (v_grupo_id, 'Hospedagem',          false, 5),
    (v_grupo_id, 'Despesa de camarim',  false, 6),
    (v_grupo_id, 'Catering',            false, 7),
    (v_grupo_id, 'Outros',              true,  8)
  ON CONFLICT DO NOTHING;

  -- -------------------------------------------------------
  -- Grupo 2 — Produção / Cenografia (nsco)
  -- -------------------------------------------------------
  INSERT INTO public.projeto_grupo_template (tipo_bu, numero, nome, ordem)
  VALUES ('nsco', 2, 'Produção / Cenografia', 2)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_grupo_id;

  IF v_grupo_id IS NULL THEN
    SELECT id INTO v_grupo_id
    FROM public.projeto_grupo_template
    WHERE tipo_bu = 'nsco' AND numero = 2;
  END IF;

  INSERT INTO public.projeto_subgrupo_template (grupo_template_id, nome, requer_descricao, ordem) VALUES
    (v_grupo_id, 'Cenografia',                        false, 1),
    (v_grupo_id, 'Banheiros / Hidráulica',            false, 2),
    (v_grupo_id, 'Estrutural',                        false, 3),
    (v_grupo_id, 'Grades / Fechamentos / Barricadas', false, 4),
    (v_grupo_id, 'Geradores / Elétrica',              false, 5),
    (v_grupo_id, 'Octanorm',                          false, 6),
    (v_grupo_id, 'Piso',                              false, 7),
    (v_grupo_id, 'Painel de LED',                     false, 8),
    (v_grupo_id, 'Posto Médico / Ambulância',         false, 9),
    (v_grupo_id, 'Som / Luz',                         false, 10),
    (v_grupo_id, 'Tendas',                            false, 11),
    (v_grupo_id, 'Mobiliário',                        false, 12),
    (v_grupo_id, 'Streaming / Tradução',              false, 13),
    (v_grupo_id, 'Caçamba / Genie',                   false, 14),
    (v_grupo_id, 'Outros',                            true,  15)
  ON CONFLICT DO NOTHING;

  -- -------------------------------------------------------
  -- Grupo 3 — Locação de espaço (nsco)
  -- -------------------------------------------------------
  INSERT INTO public.projeto_grupo_template (tipo_bu, numero, nome, ordem)
  VALUES ('nsco', 3, 'Locação de espaço', 3)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_grupo_id;

  IF v_grupo_id IS NULL THEN
    SELECT id INTO v_grupo_id
    FROM public.projeto_grupo_template
    WHERE tipo_bu = 'nsco' AND numero = 3;
  END IF;

  INSERT INTO public.projeto_subgrupo_template (grupo_template_id, nome, requer_descricao, ordem) VALUES
    (v_grupo_id, 'Locação de espaço', false, 1)
  ON CONFLICT DO NOTHING;

  -- -------------------------------------------------------
  -- Grupo 4 — Marketing (nsco)
  -- -------------------------------------------------------
  INSERT INTO public.projeto_grupo_template (tipo_bu, numero, nome, ordem)
  VALUES ('nsco', 4, 'Marketing', 4)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_grupo_id;

  IF v_grupo_id IS NULL THEN
    SELECT id INTO v_grupo_id
    FROM public.projeto_grupo_template
    WHERE tipo_bu = 'nsco' AND numero = 4;
  END IF;

  INSERT INTO public.projeto_subgrupo_template (grupo_template_id, nome, requer_descricao, ordem) VALUES
    (v_grupo_id, 'Foto',           false, 1),
    (v_grupo_id, 'Vídeo',          false, 2),
    (v_grupo_id, 'Uniforme',       false, 3),
    (v_grupo_id, 'Kit',            false, 4),
    (v_grupo_id, 'RP',             false, 5),
    (v_grupo_id, 'Anúncio / Ads',  false, 6),
    (v_grupo_id, 'Mídia OOH',      false, 7)
  ON CONFLICT DO NOTHING;

  -- -------------------------------------------------------
  -- Grupo 5 — Gráfica (nsco)
  -- -------------------------------------------------------
  INSERT INTO public.projeto_grupo_template (tipo_bu, numero, nome, ordem)
  VALUES ('nsco', 5, 'Gráfica', 5)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_grupo_id;

  IF v_grupo_id IS NULL THEN
    SELECT id INTO v_grupo_id
    FROM public.projeto_grupo_template
    WHERE tipo_bu = 'nsco' AND numero = 5;
  END IF;

  INSERT INTO public.projeto_subgrupo_template (grupo_template_id, nome, requer_descricao, ordem) VALUES
    (v_grupo_id, 'Impressão Gráfica', false, 1),
    (v_grupo_id, 'Pulseiras',         false, 2)
  ON CONFLICT DO NOTHING;

  -- -------------------------------------------------------
  -- Grupo 6 — Reembolsos (nsco)
  -- -------------------------------------------------------
  INSERT INTO public.projeto_grupo_template (tipo_bu, numero, nome, ordem)
  VALUES ('nsco', 6, 'Reembolsos', 6)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_grupo_id;

  IF v_grupo_id IS NULL THEN
    SELECT id INTO v_grupo_id
    FROM public.projeto_grupo_template
    WHERE tipo_bu = 'nsco' AND numero = 6;
  END IF;

  INSERT INTO public.projeto_subgrupo_template (grupo_template_id, nome, requer_descricao, ordem) VALUES
    (v_grupo_id, 'Uber',              false, 1),
    (v_grupo_id, 'Compras diversas',  false, 2)
  ON CONFLICT DO NOTHING;

  -- -------------------------------------------------------
  -- Grupo 7 — Equipe (nsco)
  -- -------------------------------------------------------
  INSERT INTO public.projeto_grupo_template (tipo_bu, numero, nome, ordem)
  VALUES ('nsco', 7, 'Equipe', 7)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_grupo_id;

  IF v_grupo_id IS NULL THEN
    SELECT id INTO v_grupo_id
    FROM public.projeto_grupo_template
    WHERE tipo_bu = 'nsco' AND numero = 7;
  END IF;

  INSERT INTO public.projeto_subgrupo_template (grupo_template_id, nome, requer_descricao, ordem) VALUES
    (v_grupo_id, 'Carregador',   false, 1),
    (v_grupo_id, 'Produtor',     false, 2),
    (v_grupo_id, 'Segurança',    false, 3),
    (v_grupo_id, 'Vigia',        false, 4),
    (v_grupo_id, 'Limpeza',      false, 5),
    (v_grupo_id, 'Brigadista',   false, 6),
    (v_grupo_id, 'Promotora',    false, 7),
    (v_grupo_id, 'Manutenção',   false, 8),
    (v_grupo_id, 'Outros',       true,  9)
  ON CONFLICT DO NOTHING;

  -- -------------------------------------------------------
  -- Grupo 8 — Impostos, Seguros e Taxas (nsco)
  -- -------------------------------------------------------
  INSERT INTO public.projeto_grupo_template (tipo_bu, numero, nome, ordem)
  VALUES ('nsco', 8, 'Impostos, Seguros e Taxas', 8)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_grupo_id;

  IF v_grupo_id IS NULL THEN
    SELECT id INTO v_grupo_id
    FROM public.projeto_grupo_template
    WHERE tipo_bu = 'nsco' AND numero = 8;
  END IF;

  INSERT INTO public.projeto_subgrupo_template (grupo_template_id, nome, requer_descricao, ordem) VALUES
    (v_grupo_id, 'Seguro',      false, 1),
    (v_grupo_id, 'Honorários',  false, 2),
    (v_grupo_id, 'Ecad',        false, 3),
    (v_grupo_id, 'Taxas',       false, 4),
    (v_grupo_id, 'Bombeiros',   false, 5)
  ON CONFLICT DO NOTHING;

  -- -------------------------------------------------------
  -- Grupo 9 — A&B / Bar (nsco)
  -- -------------------------------------------------------
  INSERT INTO public.projeto_grupo_template (tipo_bu, numero, nome, ordem)
  VALUES ('nsco', 9, 'A&B / Bar', 9)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_grupo_id;

  IF v_grupo_id IS NULL THEN
    SELECT id INTO v_grupo_id
    FROM public.projeto_grupo_template
    WHERE tipo_bu = 'nsco' AND numero = 9;
  END IF;

  INSERT INTO public.projeto_subgrupo_template (grupo_template_id, nome, requer_descricao, ordem) VALUES
    (v_grupo_id, 'Buffet',              false, 1),
    (v_grupo_id, 'CMV',                 false, 2),
    (v_grupo_id, 'Fretes',              false, 3),
    (v_grupo_id, 'Sistema',             false, 4),
    (v_grupo_id, 'Comissão de caixas',  false, 5),
    (v_grupo_id, 'Equipe de Bar',       false, 6),
    (v_grupo_id, 'Equipe de Caixa',     false, 7),
    (v_grupo_id, 'Repasse Food',        false, 8)
  ON CONFLICT DO NOTHING;

END $$;


-- ============================================================================
-- 3. TEMPLATES DE GRUPOS E SUBGRUPOS DE CUSTOS — tipo 'eventos_cidade'
-- ============================================================================
-- Possui os mesmos 9 grupos do 'nsco' MAIS os grupos 10 e 11.
-- ============================================================================

DO $$
DECLARE
  v_grupo_id UUID;
BEGIN

  -- -------------------------------------------------------
  -- Grupo 1 — Artístico (eventos_cidade)
  -- -------------------------------------------------------
  INSERT INTO public.projeto_grupo_template (tipo_bu, numero, nome, ordem)
  VALUES ('eventos_cidade', 1, 'Artístico', 1)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_grupo_id;

  IF v_grupo_id IS NULL THEN
    SELECT id INTO v_grupo_id
    FROM public.projeto_grupo_template
    WHERE tipo_bu = 'eventos_cidade' AND numero = 1;
  END IF;

  INSERT INTO public.projeto_subgrupo_template (grupo_template_id, nome, requer_descricao, ordem) VALUES
    (v_grupo_id, 'Cachê',               false, 1),
    (v_grupo_id, 'Passagem aérea',      false, 2),
    (v_grupo_id, 'Logística',           false, 3),
    (v_grupo_id, 'Alimentação',         false, 4),
    (v_grupo_id, 'Hospedagem',          false, 5),
    (v_grupo_id, 'Despesa de camarim',  false, 6),
    (v_grupo_id, 'Catering',            false, 7),
    (v_grupo_id, 'Outros',              true,  8)
  ON CONFLICT DO NOTHING;

  -- -------------------------------------------------------
  -- Grupo 2 — Produção / Cenografia (eventos_cidade)
  -- -------------------------------------------------------
  INSERT INTO public.projeto_grupo_template (tipo_bu, numero, nome, ordem)
  VALUES ('eventos_cidade', 2, 'Produção / Cenografia', 2)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_grupo_id;

  IF v_grupo_id IS NULL THEN
    SELECT id INTO v_grupo_id
    FROM public.projeto_grupo_template
    WHERE tipo_bu = 'eventos_cidade' AND numero = 2;
  END IF;

  INSERT INTO public.projeto_subgrupo_template (grupo_template_id, nome, requer_descricao, ordem) VALUES
    (v_grupo_id, 'Cenografia',                        false, 1),
    (v_grupo_id, 'Banheiros / Hidráulica',            false, 2),
    (v_grupo_id, 'Estrutural',                        false, 3),
    (v_grupo_id, 'Grades / Fechamentos / Barricadas', false, 4),
    (v_grupo_id, 'Geradores / Elétrica',              false, 5),
    (v_grupo_id, 'Octanorm',                          false, 6),
    (v_grupo_id, 'Piso',                              false, 7),
    (v_grupo_id, 'Painel de LED',                     false, 8),
    (v_grupo_id, 'Posto Médico / Ambulância',         false, 9),
    (v_grupo_id, 'Som / Luz',                         false, 10),
    (v_grupo_id, 'Tendas',                            false, 11),
    (v_grupo_id, 'Mobiliário',                        false, 12),
    (v_grupo_id, 'Streaming / Tradução',              false, 13),
    (v_grupo_id, 'Caçamba / Genie',                   false, 14),
    (v_grupo_id, 'Outros',                            true,  15)
  ON CONFLICT DO NOTHING;

  -- -------------------------------------------------------
  -- Grupo 3 — Locação de espaço (eventos_cidade)
  -- -------------------------------------------------------
  INSERT INTO public.projeto_grupo_template (tipo_bu, numero, nome, ordem)
  VALUES ('eventos_cidade', 3, 'Locação de espaço', 3)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_grupo_id;

  IF v_grupo_id IS NULL THEN
    SELECT id INTO v_grupo_id
    FROM public.projeto_grupo_template
    WHERE tipo_bu = 'eventos_cidade' AND numero = 3;
  END IF;

  INSERT INTO public.projeto_subgrupo_template (grupo_template_id, nome, requer_descricao, ordem) VALUES
    (v_grupo_id, 'Locação de espaço', false, 1)
  ON CONFLICT DO NOTHING;

  -- -------------------------------------------------------
  -- Grupo 4 — Marketing (eventos_cidade)
  -- -------------------------------------------------------
  INSERT INTO public.projeto_grupo_template (tipo_bu, numero, nome, ordem)
  VALUES ('eventos_cidade', 4, 'Marketing', 4)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_grupo_id;

  IF v_grupo_id IS NULL THEN
    SELECT id INTO v_grupo_id
    FROM public.projeto_grupo_template
    WHERE tipo_bu = 'eventos_cidade' AND numero = 4;
  END IF;

  INSERT INTO public.projeto_subgrupo_template (grupo_template_id, nome, requer_descricao, ordem) VALUES
    (v_grupo_id, 'Foto',           false, 1),
    (v_grupo_id, 'Vídeo',          false, 2),
    (v_grupo_id, 'Uniforme',       false, 3),
    (v_grupo_id, 'Kit',            false, 4),
    (v_grupo_id, 'RP',             false, 5),
    (v_grupo_id, 'Anúncio / Ads',  false, 6),
    (v_grupo_id, 'Mídia OOH',      false, 7)
  ON CONFLICT DO NOTHING;

  -- -------------------------------------------------------
  -- Grupo 5 — Gráfica (eventos_cidade)
  -- -------------------------------------------------------
  INSERT INTO public.projeto_grupo_template (tipo_bu, numero, nome, ordem)
  VALUES ('eventos_cidade', 5, 'Gráfica', 5)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_grupo_id;

  IF v_grupo_id IS NULL THEN
    SELECT id INTO v_grupo_id
    FROM public.projeto_grupo_template
    WHERE tipo_bu = 'eventos_cidade' AND numero = 5;
  END IF;

  INSERT INTO public.projeto_subgrupo_template (grupo_template_id, nome, requer_descricao, ordem) VALUES
    (v_grupo_id, 'Impressão Gráfica', false, 1),
    (v_grupo_id, 'Pulseiras',         false, 2)
  ON CONFLICT DO NOTHING;

  -- -------------------------------------------------------
  -- Grupo 6 — Reembolsos (eventos_cidade)
  -- -------------------------------------------------------
  INSERT INTO public.projeto_grupo_template (tipo_bu, numero, nome, ordem)
  VALUES ('eventos_cidade', 6, 'Reembolsos', 6)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_grupo_id;

  IF v_grupo_id IS NULL THEN
    SELECT id INTO v_grupo_id
    FROM public.projeto_grupo_template
    WHERE tipo_bu = 'eventos_cidade' AND numero = 6;
  END IF;

  INSERT INTO public.projeto_subgrupo_template (grupo_template_id, nome, requer_descricao, ordem) VALUES
    (v_grupo_id, 'Uber',              false, 1),
    (v_grupo_id, 'Compras diversas',  false, 2)
  ON CONFLICT DO NOTHING;

  -- -------------------------------------------------------
  -- Grupo 7 — Equipe (eventos_cidade)
  -- -------------------------------------------------------
  INSERT INTO public.projeto_grupo_template (tipo_bu, numero, nome, ordem)
  VALUES ('eventos_cidade', 7, 'Equipe', 7)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_grupo_id;

  IF v_grupo_id IS NULL THEN
    SELECT id INTO v_grupo_id
    FROM public.projeto_grupo_template
    WHERE tipo_bu = 'eventos_cidade' AND numero = 7;
  END IF;

  INSERT INTO public.projeto_subgrupo_template (grupo_template_id, nome, requer_descricao, ordem) VALUES
    (v_grupo_id, 'Carregador',   false, 1),
    (v_grupo_id, 'Produtor',     false, 2),
    (v_grupo_id, 'Segurança',    false, 3),
    (v_grupo_id, 'Vigia',        false, 4),
    (v_grupo_id, 'Limpeza',      false, 5),
    (v_grupo_id, 'Brigadista',   false, 6),
    (v_grupo_id, 'Promotora',    false, 7),
    (v_grupo_id, 'Manutenção',   false, 8),
    (v_grupo_id, 'Outros',       true,  9)
  ON CONFLICT DO NOTHING;

  -- -------------------------------------------------------
  -- Grupo 8 — Impostos, Seguros e Taxas (eventos_cidade)
  -- -------------------------------------------------------
  INSERT INTO public.projeto_grupo_template (tipo_bu, numero, nome, ordem)
  VALUES ('eventos_cidade', 8, 'Impostos, Seguros e Taxas', 8)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_grupo_id;

  IF v_grupo_id IS NULL THEN
    SELECT id INTO v_grupo_id
    FROM public.projeto_grupo_template
    WHERE tipo_bu = 'eventos_cidade' AND numero = 8;
  END IF;

  INSERT INTO public.projeto_subgrupo_template (grupo_template_id, nome, requer_descricao, ordem) VALUES
    (v_grupo_id, 'Seguro',      false, 1),
    (v_grupo_id, 'Honorários',  false, 2),
    (v_grupo_id, 'Ecad',        false, 3),
    (v_grupo_id, 'Taxas',       false, 4),
    (v_grupo_id, 'Bombeiros',   false, 5)
  ON CONFLICT DO NOTHING;

  -- -------------------------------------------------------
  -- Grupo 9 — A&B / Bar (eventos_cidade)
  -- -------------------------------------------------------
  INSERT INTO public.projeto_grupo_template (tipo_bu, numero, nome, ordem)
  VALUES ('eventos_cidade', 9, 'A&B / Bar', 9)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_grupo_id;

  IF v_grupo_id IS NULL THEN
    SELECT id INTO v_grupo_id
    FROM public.projeto_grupo_template
    WHERE tipo_bu = 'eventos_cidade' AND numero = 9;
  END IF;

  INSERT INTO public.projeto_subgrupo_template (grupo_template_id, nome, requer_descricao, ordem) VALUES
    (v_grupo_id, 'Buffet',              false, 1),
    (v_grupo_id, 'CMV',                 false, 2),
    (v_grupo_id, 'Fretes',              false, 3),
    (v_grupo_id, 'Sistema',             false, 4),
    (v_grupo_id, 'Comissão de caixas',  false, 5),
    (v_grupo_id, 'Equipe de Bar',       false, 6),
    (v_grupo_id, 'Equipe de Caixa',     false, 7),
    (v_grupo_id, 'Repasse Food',        false, 8)
  ON CONFLICT DO NOTHING;

  -- -------------------------------------------------------
  -- Grupo 10 — Brincadeiras / Experiência (EXCLUSIVO eventos_cidade)
  -- -------------------------------------------------------
  INSERT INTO public.projeto_grupo_template (tipo_bu, numero, nome, ordem)
  VALUES ('eventos_cidade', 10, 'Brincadeiras / Experiência', 10)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_grupo_id;

  IF v_grupo_id IS NULL THEN
    SELECT id INTO v_grupo_id
    FROM public.projeto_grupo_template
    WHERE tipo_bu = 'eventos_cidade' AND numero = 10;
  END IF;

  INSERT INTO public.projeto_subgrupo_template (grupo_template_id, nome, requer_descricao, ordem) VALUES
    (v_grupo_id, 'Roda Gigante',   false, 1),
    (v_grupo_id, 'Brincadeiras',   false, 2)
  ON CONFLICT DO NOTHING;

  -- -------------------------------------------------------
  -- Grupo 11 — Repasse Societário (EXCLUSIVO eventos_cidade)
  -- -------------------------------------------------------
  INSERT INTO public.projeto_grupo_template (tipo_bu, numero, nome, ordem)
  VALUES ('eventos_cidade', 11, 'Repasse Societário', 11)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_grupo_id;

  IF v_grupo_id IS NULL THEN
    SELECT id INTO v_grupo_id
    FROM public.projeto_grupo_template
    WHERE tipo_bu = 'eventos_cidade' AND numero = 11;
  END IF;

  INSERT INTO public.projeto_subgrupo_template (grupo_template_id, nome, requer_descricao, ordem) VALUES
    (v_grupo_id, 'Repasse Societário', false, 1)
  ON CONFLICT DO NOTHING;

END $$;


-- ============================================================================
-- 4. TEMPLATES DE TIPOS DE RECEITA
-- ============================================================================

-- Receita para BUs do tipo 'nsco'
INSERT INTO public.receita_tipo_template (tipo_bu, nome, ordem) VALUES
  ('nsco', 'Pagamento cliente', 1)
ON CONFLICT DO NOTHING;

-- Receitas para BUs do tipo 'eventos_cidade'
-- Nomes identicos ao TIPOS_RECEITA_PADRAO do frontend para manter sincronia
INSERT INTO public.receita_tipo_template (tipo_bu, nome, ordem) VALUES
  ('eventos_cidade', 'Pagamento cliente',      1),
  ('eventos_cidade', 'Bilheteria',             2),
  ('eventos_cidade', 'Venda Bar',              3),
  ('eventos_cidade', 'Venda Food',             4),
  ('eventos_cidade', 'Camarotes',              5),
  ('eventos_cidade', 'Patrocinio Verba Direta', 6),
  ('eventos_cidade', 'Patrocinio Lei ICMS',    7),
  ('eventos_cidade', 'Patrocinio Lei IR',      8),
  ('eventos_cidade', 'Bonificacao',            9),
  ('eventos_cidade', 'Rebate',                10),
  ('eventos_cidade', 'Estacionamento',        11),
  ('eventos_cidade', 'Baleiro',               12),
  ('eventos_cidade', 'Lojinha',               13),
  ('eventos_cidade', 'Brincadeiras',          14),
  ('eventos_cidade', 'Outras receitas',       15)
ON CONFLICT DO NOTHING;


-- ============================================================================
-- 5. PLANO DE CONTAS ADMINISTRATIVO (Camada 2)
-- ============================================================================
-- Despesas administrativas (fora de projetos) e receitas administrativas.
-- Código único garante idempotência via ON CONFLICT (codigo).
-- ============================================================================

-- Despesas
INSERT INTO public.plano_contas_admin (codigo, nome, tipo, grupo, ordem) VALUES
  ('ADM-001', 'Despesa Social',                       'despesa', 'Pessoal',                1),
  ('ADM-002', 'Salário',                              'despesa', 'Pessoal',                2),
  ('ADM-003', 'Benefícios',                           'despesa', 'Pessoal',                3),
  ('ADM-004', 'VT (Vale Transporte)',                 'despesa', 'Pessoal',                4),
  ('ADM-005', 'Encargos Folha',                       'despesa', 'Pessoal',                5),
  ('ADM-006', 'Rescisão',                             'despesa', 'Pessoal',                6),
  ('ADM-007', 'Treinamento',                          'despesa', 'Pessoal',                7),
  ('ADM-008', 'Premiação / Comissões',                'despesa', 'Remuneração Variável',   8),
  ('ADM-009', 'Pró-Labore',                           'despesa', 'Remuneração Variável',   9),
  ('ADM-010', 'Rateio',                               'despesa', 'Custos Compartilhados',  10),
  ('ADM-011', 'Aluguel',                              'despesa', 'Infraestrutura',         11),
  ('ADM-012', 'Desp. Luz / Água / IPTU / Telefone',  'despesa', 'Infraestrutura',         12),
  ('ADM-013', 'Despesas Sócios',                      'despesa', 'Administrativo',         13),
  ('ADM-014', 'Informática',                          'despesa', 'Administrativo',         14),
  ('ADM-015', 'Diversos',                             'despesa', 'Administrativo',         15),
  ('ADM-016', 'Marketing',                            'despesa', 'Administrativo',         16),
  ('ADM-017', 'Contabilidade',                        'despesa', 'Serviços',               17),
  ('ADM-018', 'Impostos',                             'despesa', 'Fiscal',                 18),
  ('ADM-019', 'Legalização',                          'despesa', 'Fiscal',                 19),
  ('ADM-020', 'Locação de Equipamentos',              'despesa', 'Operacional',            20),
  ('ADM-021', 'Obra / Investimento',                  'despesa', 'Operacional',            21),
  ('ADM-022', 'Tarifas',                              'despesa', 'Financeiro',             22),
  ('ADM-023', 'Galpão (60%)',                         'despesa', 'Infraestrutura',         23),
  ('ADM-024', 'Transporte / Fretes',                  'despesa', 'Operacional',            24)
ON CONFLICT (codigo) DO NOTHING;

-- Receitas
INSERT INTO public.plano_contas_admin (codigo, nome, tipo, grupo, ordem) VALUES
  ('REC-001', 'Margem dos Projetos',  'receita', 'Receita Operacional',  25),
  ('REC-002', 'Receitas Avulsas',     'receita', 'Outras Receitas',      26)
ON CONFLICT (codigo) DO NOTHING;


-- ============================================================================
-- 6. CONFIGURAÇÕES INICIAIS DO SISTEMA
-- ============================================================================

-- Limite para aprovação de diretoria (R$ 10.000,00 = 1.000.000 centavos)
INSERT INTO public.configuracoes (chave, valor, descricao) VALUES
  (
    'approval_threshold',
    '{"valor": 1000000}'::jsonb,
    'Valor em centavos acima do qual a conta a pagar requer aprovação da diretoria'
  )
ON CONFLICT (chave) DO NOTHING;

-- Nome da empresa
INSERT INTO public.configuracoes (chave, valor, descricao) VALUES
  (
    'company_name',
    '{"valor": "Grupo naSala"}'::jsonb,
    'Nome da empresa exibido no sistema'
  )
ON CONFLICT (chave) DO NOTHING;

-- Sequências de CNAB por banco (usado na geração de remessas bancárias)
INSERT INTO public.configuracoes (chave, valor, descricao) VALUES
  (
    'cnab_sequence',
    '{"santander": 1, "bradesco": 1, "caixa": 1}'::jsonb,
    'Próximo número sequencial de remessa CNAB por banco'
  )
ON CONFLICT (chave) DO NOTHING;


-- ============================================================================
-- FIM DO SEED
-- ============================================================================
