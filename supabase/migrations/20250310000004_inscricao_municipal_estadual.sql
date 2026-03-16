-- Inscricao municipal e estadual no cadastro de fornecedores
ALTER TABLE public.fornecedores
ADD COLUMN inscricao_municipal TEXT,
ADD COLUMN inscricao_estadual TEXT;
