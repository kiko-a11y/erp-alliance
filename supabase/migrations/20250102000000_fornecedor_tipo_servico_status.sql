-- Migration 002: Adiciona tipo_servico e status_cadastro na tabela fornecedores
-- tipo_servico: texto livre descrevendo o servico prestado
-- status_cadastro: controle de aprovacao (aprovado, pendente, rejeitado)

ALTER TABLE public.fornecedores
  ADD COLUMN tipo_servico TEXT;

ALTER TABLE public.fornecedores
  ADD COLUMN status_cadastro TEXT NOT NULL DEFAULT 'aprovado'
  CONSTRAINT fornecedor_status_cadastro_check
    CHECK (status_cadastro IN ('aprovado', 'pendente', 'rejeitado'));

CREATE INDEX idx_fornecedores_status_cadastro ON public.fornecedores (status_cadastro);
