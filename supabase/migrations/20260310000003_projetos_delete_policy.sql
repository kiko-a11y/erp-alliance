-- ============================================================================
-- Migration: Adicionar policy de DELETE na tabela projetos
-- Apenas gerente e diretoria podem apagar projetos.
-- ============================================================================

CREATE POLICY "projetos_delete"
  ON public.projetos FOR DELETE
  TO authenticated
  USING (
    public.get_user_role() IN ('gerente', 'diretoria')
  );
