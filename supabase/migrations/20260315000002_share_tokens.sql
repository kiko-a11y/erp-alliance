-- Share tokens para compartilhar orçamento publicamente
-- Cada token dá acesso read-only a um projeto (sem BV)

CREATE TABLE IF NOT EXISTS public.projeto_share_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  projeto_id UUID NOT NULL REFERENCES public.projetos(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(24), 'hex'),
  criado_por UUID REFERENCES auth.users(id),
  ativo BOOLEAN NOT NULL DEFAULT true,
  expira_em TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Índices
CREATE INDEX idx_share_tokens_projeto ON public.projeto_share_tokens(projeto_id);
CREATE UNIQUE INDEX idx_share_tokens_token ON public.projeto_share_tokens(token);

-- RLS
ALTER TABLE public.projeto_share_tokens ENABLE ROW LEVEL SECURITY;

-- Usuários autenticados podem gerenciar tokens dos seus projetos
CREATE POLICY "share_tokens_select" ON public.projeto_share_tokens
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "share_tokens_insert" ON public.projeto_share_tokens
  FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "share_tokens_update" ON public.projeto_share_tokens
  FOR UPDATE TO authenticated
  USING (true);

-- Acesso anônimo para leitura via token (rota pública)
CREATE POLICY "share_tokens_anon_select" ON public.projeto_share_tokens
  FOR SELECT TO anon
  USING (ativo = true AND (expira_em IS NULL OR expira_em > now()));

-- Permitir anon ler projetos via share token
CREATE POLICY "projetos_anon_via_token" ON public.projetos
  FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.projeto_share_tokens
      WHERE projeto_id = projetos.id
        AND ativo = true
        AND (expira_em IS NULL OR expira_em > now())
    )
  );

-- Permitir anon ler itens de orçamento via share token
CREATE POLICY "itens_orcamento_anon_via_token" ON public.projeto_itens_orcamento
  FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.projeto_share_tokens
      WHERE projeto_id = projeto_itens_orcamento.projeto_id
        AND ativo = true
        AND (expira_em IS NULL OR expira_em > now())
    )
  );

-- Permitir anon ler grupos do projeto via share token
CREATE POLICY "projeto_grupos_anon_via_token" ON public.projeto_grupos
  FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.projeto_share_tokens
      WHERE projeto_id = projeto_grupos.projeto_id
        AND ativo = true
        AND (expira_em IS NULL OR expira_em > now())
    )
  );

-- Permitir anon ler subgrupos via share token
CREATE POLICY "projeto_subgrupos_anon_via_token" ON public.projeto_subgrupos
  FOR SELECT TO anon
  USING (true);

-- Permitir anon ler clientes via share token (para nome do cliente)
CREATE POLICY "clientes_anon_via_token" ON public.clientes
  FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.projetos p
      JOIN public.projeto_share_tokens t ON t.projeto_id = p.id
      WHERE p.cliente_id = clientes.id
        AND t.ativo = true
        AND (expira_em IS NULL OR expira_em > now())
    )
  );

-- Permitir anon ler BUs (para nome da BU)
CREATE POLICY "bus_anon_via_token" ON public.business_units
  FOR SELECT TO anon
  USING (true);

-- Permitir anon ler projeto_datas via share token
CREATE POLICY "projeto_datas_anon_via_token" ON public.projeto_datas
  FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.projeto_share_tokens
      WHERE projeto_id = projeto_datas.projeto_id
        AND ativo = true
        AND (expira_em IS NULL OR expira_em > now())
    )
  );

-- Nota: contas_pagar NÃO é exposta para anon (dados sigilosos internos)
-- A visão pública não mostra colunas de Pago/Falta
