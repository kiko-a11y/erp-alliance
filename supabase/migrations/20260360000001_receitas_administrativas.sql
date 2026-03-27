-- Adicionar plano_contas_admin_id em contas_receber para receitas administrativas
ALTER TABLE contas_receber ADD COLUMN IF NOT EXISTS plano_contas_admin_id UUID;
ALTER TABLE contas_receber ADD COLUMN IF NOT EXISTS tipo_lancamento TEXT DEFAULT 'projeto'; -- 'projeto' ou 'administrativa'

-- Novos tipos de receita no plano de contas administrativo
INSERT INTO plano_contas_admin (codigo, nome, tipo, grupo, ordem, ativo)
VALUES
  ('REC-003', 'Patrocínio Anual', 'receita', 'Receitas', 3, true),
  ('REC-004', 'Aplicação', 'receita', 'Receitas', 4, true),
  ('REC-005', 'Outras Receitas', 'receita', 'Receitas', 5, true),
  ('REC-006', 'Rateio', 'receita', 'Receitas', 6, true),
  ('REC-007', 'Aluguel', 'receita', 'Receitas', 7, true),
  ('REC-008', 'Saving', 'receita', 'Receitas', 8, true)
ON CONFLICT (codigo) DO NOTHING;
