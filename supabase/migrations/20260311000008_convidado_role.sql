-- ==========================================================================
-- Migration: Convidado (Guest) Role
-- Permite acesso externo limitado a projetos específicos
-- ==========================================================================

-- 1. Atualizar constraint de role para aceitar 'convidado'
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE public.users ADD CONSTRAINT users_role_check
  CHECK (role IN ('operacional','financeiro','gerente','diretoria','convidado'));

-- 2. Tabela de vínculo convidado ↔ projeto
CREATE TABLE IF NOT EXISTS public.projeto_convidados (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  projeto_id UUID NOT NULL REFERENCES public.projetos(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (user_id, projeto_id)
);

ALTER TABLE public.projeto_convidados ENABLE ROW LEVEL SECURITY;

-- 3. Helper function: retorna projeto_ids do convidado (apenas projetos não finalizados)
CREATE OR REPLACE FUNCTION public.get_user_projetos_convidado()
RETURNS SETOF UUID AS $$
BEGIN
  RETURN QUERY
    SELECT pc.projeto_id
    FROM public.projeto_convidados pc
    JOIN public.projetos p ON p.id = pc.projeto_id
    WHERE pc.user_id = auth.uid()
      AND p.status != 'finalizado';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- 4. RLS para projeto_convidados
CREATE POLICY "pc_select" ON public.projeto_convidados
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.get_user_role() IN ('gerente', 'diretoria')
  );

CREATE POLICY "pc_insert" ON public.projeto_convidados
  FOR INSERT TO authenticated
  WITH CHECK (
    public.get_user_role() IN ('gerente', 'diretoria')
  );

CREATE POLICY "pc_delete" ON public.projeto_convidados
  FOR DELETE TO authenticated
  USING (
    public.get_user_role() IN ('gerente', 'diretoria')
  );

-- ==========================================================================
-- 5. Atualizar RLS existentes para incluir convidado
-- ==========================================================================

-- 5.1 projetos SELECT — convidado vê apenas seus projetos vinculados
DROP POLICY IF EXISTS "projetos_select" ON public.projetos;
CREATE POLICY "projetos_select"
  ON public.projetos FOR SELECT
  TO authenticated
  USING (
    public.get_user_role() IN ('gerente', 'diretoria')
    OR bu_id IN (SELECT public.get_user_bus())
    OR (public.get_user_role() = 'convidado' AND id IN (SELECT public.get_user_projetos_convidado()))
  );

-- 5.2 projeto_grupos SELECT
DROP POLICY IF EXISTS "projeto_grupos_select" ON public.projeto_grupos;
CREATE POLICY "projeto_grupos_select"
  ON public.projeto_grupos FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projetos p
      WHERE p.id = projeto_id
        AND (
          public.get_user_role() IN ('gerente', 'diretoria')
          OR p.bu_id IN (SELECT public.get_user_bus())
          OR (public.get_user_role() = 'convidado' AND p.id IN (SELECT public.get_user_projetos_convidado()))
        )
    )
  );

-- 5.3 projeto_subgrupos SELECT
DROP POLICY IF EXISTS "projeto_subgrupos_select" ON public.projeto_subgrupos;
CREATE POLICY "projeto_subgrupos_select"
  ON public.projeto_subgrupos FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projeto_grupos g
      JOIN public.projetos p ON p.id = g.projeto_id
      WHERE g.id = grupo_id
        AND (
          public.get_user_role() IN ('gerente', 'diretoria')
          OR p.bu_id IN (SELECT public.get_user_bus())
          OR (public.get_user_role() = 'convidado' AND p.id IN (SELECT public.get_user_projetos_convidado()))
        )
    )
  );

-- 5.4 projeto_datas SELECT — convidado precisa ver datas do projeto
DROP POLICY IF EXISTS "projeto_datas_select" ON public.projeto_datas;
CREATE POLICY "projeto_datas_select" ON public.projeto_datas
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.projetos p
      WHERE p.id = projeto_datas.projeto_id
        AND (
          public.get_user_role() IN ('gerente', 'diretoria')
          OR p.bu_id IN (SELECT public.get_user_bus())
          OR (public.get_user_role() = 'convidado' AND p.id IN (SELECT public.get_user_projetos_convidado()))
        )
    )
  );

-- 5.5 projeto_itens_orcamento SELECT — convidado vê itens dos seus projetos
DROP POLICY IF EXISTS "pio_select" ON public.projeto_itens_orcamento;
CREATE POLICY "pio_select"
  ON public.projeto_itens_orcamento FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projetos p
      WHERE p.id = projeto_id
        AND (
          public.get_user_role() IN ('gerente', 'diretoria')
          OR p.bu_id IN (SELECT public.get_user_bus())
          OR (public.get_user_role() = 'convidado' AND p.id IN (SELECT public.get_user_projetos_convidado()))
        )
    )
  );

-- 5.6 projeto_itens_orcamento INSERT — convidado pode adicionar itens nos seus projetos
DROP POLICY IF EXISTS "pio_insert" ON public.projeto_itens_orcamento;
CREATE POLICY "pio_insert"
  ON public.projeto_itens_orcamento FOR INSERT
  TO authenticated
  WITH CHECK (
    public.get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria')
    OR (public.get_user_role() = 'convidado' AND projeto_id IN (SELECT public.get_user_projetos_convidado()))
  );

-- 5.7 projeto_itens_orcamento UPDATE — convidado pode editar itens dos seus projetos
DROP POLICY IF EXISTS "pio_update" ON public.projeto_itens_orcamento;
CREATE POLICY "pio_update"
  ON public.projeto_itens_orcamento FOR UPDATE
  TO authenticated
  USING (
    public.get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria')
    OR (public.get_user_role() = 'convidado' AND projeto_id IN (SELECT public.get_user_projetos_convidado()))
  )
  WITH CHECK (
    public.get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria')
    OR (public.get_user_role() = 'convidado' AND projeto_id IN (SELECT public.get_user_projetos_convidado()))
  );

-- NOTA: projeto_receitas NÃO recebe acesso de convidado (bloqueio de receitas no DB)
-- NOTA: contas_pagar, contas_receber, fornecedores, clientes etc. NÃO recebem acesso de convidado
