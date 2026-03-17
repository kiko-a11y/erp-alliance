-- Adiciona campo subgrupo_padrao ao fornecedor
-- Armazena o NOME do subgrupo (não o ID), pois subgrupos são por projeto
-- Quando fornecedor é selecionado na planilha de orçamento, preenche o subgrupo automaticamente

ALTER TABLE fornecedores ADD COLUMN IF NOT EXISTS subgrupo_padrao TEXT;

COMMENT ON COLUMN fornecedores.subgrupo_padrao IS 'Nome do subgrupo padrão para auto-preenchimento na planilha de orçamento';
