-- ============================================================
-- Formularios personalizados (pesquisas, surveys)
-- ============================================================

-- Status do formulario
CREATE TYPE public.status_formulario AS ENUM ('rascunho', 'ativo', 'encerrado');

-- Tipo de campo
CREATE TYPE public.tipo_campo_formulario AS ENUM (
  'texto_curto',
  'texto_longo',
  'multipla_escolha',
  'checkbox',
  'nota',
  'sim_nao',
  'data',
  'email',
  'telefone'
);

-- ---------- Tabela principal ----------
CREATE TABLE IF NOT EXISTS public.formularios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  titulo TEXT NOT NULL,
  descricao TEXT,
  slug TEXT NOT NULL UNIQUE,
  status status_formulario NOT NULL DEFAULT 'rascunho',
  created_by UUID NOT NULL REFERENCES public.users(id),
  business_unit_id UUID REFERENCES public.business_units(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_formularios_slug ON public.formularios(slug);
CREATE INDEX idx_formularios_status ON public.formularios(status);
CREATE INDEX idx_formularios_created_by ON public.formularios(created_by);

-- ---------- Campos do formulario ----------
CREATE TABLE IF NOT EXISTS public.formulario_campos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  formulario_id UUID NOT NULL REFERENCES public.formularios(id) ON DELETE CASCADE,
  tipo tipo_campo_formulario NOT NULL,
  rotulo TEXT NOT NULL,
  descricao TEXT,
  obrigatorio BOOLEAN NOT NULL DEFAULT false,
  opcoes JSONB DEFAULT '[]',
  nota_min INT DEFAULT 1,
  nota_max INT DEFAULT 5,
  ordem INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_formulario_campos_form ON public.formulario_campos(formulario_id);

-- ---------- Respostas (cada submissao) ----------
CREATE TABLE IF NOT EXISTS public.formulario_respostas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  formulario_id UUID NOT NULL REFERENCES public.formularios(id) ON DELETE CASCADE,
  respondente_nome TEXT,
  respondente_email TEXT,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_formulario_respostas_form ON public.formulario_respostas(formulario_id);
CREATE INDEX idx_formulario_respostas_created ON public.formulario_respostas(created_at DESC);

-- ---------- Valores de cada campo respondido ----------
CREATE TABLE IF NOT EXISTS public.formulario_resposta_valores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resposta_id UUID NOT NULL REFERENCES public.formulario_respostas(id) ON DELETE CASCADE,
  campo_id UUID NOT NULL REFERENCES public.formulario_campos(id) ON DELETE CASCADE,
  valor TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_resp_valores_resposta ON public.formulario_resposta_valores(resposta_id);
CREATE INDEX idx_resp_valores_campo ON public.formulario_resposta_valores(campo_id);

-- ---------- Trigger updated_at ----------
CREATE OR REPLACE FUNCTION public.handle_formularios_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_formularios_updated_at
  BEFORE UPDATE ON public.formularios
  FOR EACH ROW EXECUTE FUNCTION public.handle_formularios_updated_at();

-- ---------- RLS ----------
ALTER TABLE public.formularios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.formulario_campos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.formulario_respostas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.formulario_resposta_valores ENABLE ROW LEVEL SECURITY;

-- Formularios: usuarios autenticados podem tudo (exceto convidado)
CREATE POLICY "formularios_select" ON public.formularios
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "formularios_insert" ON public.formularios
  FOR INSERT TO authenticated
  WITH CHECK (get_user_role() != 'convidado');

CREATE POLICY "formularios_update" ON public.formularios
  FOR UPDATE TO authenticated
  USING (get_user_role() != 'convidado');

CREATE POLICY "formularios_delete" ON public.formularios
  FOR DELETE TO authenticated
  USING (get_user_role() IN ('gerente', 'diretoria'));

-- Campos: seguem o formulario
CREATE POLICY "campos_select" ON public.formulario_campos
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "campos_insert" ON public.formulario_campos
  FOR INSERT TO authenticated
  WITH CHECK (get_user_role() != 'convidado');

CREATE POLICY "campos_update" ON public.formulario_campos
  FOR UPDATE TO authenticated
  USING (get_user_role() != 'convidado');

CREATE POLICY "campos_delete" ON public.formulario_campos
  FOR DELETE TO authenticated
  USING (get_user_role() != 'convidado');

-- Respostas: qualquer um pode inserir (formulario publico), autenticados podem ler
CREATE POLICY "respostas_select" ON public.formulario_respostas
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "respostas_insert_public" ON public.formulario_respostas
  FOR INSERT TO anon
  WITH CHECK (true);

CREATE POLICY "respostas_insert_auth" ON public.formulario_respostas
  FOR INSERT TO authenticated
  WITH CHECK (true);

-- Valores: seguem as respostas
CREATE POLICY "valores_select" ON public.formulario_resposta_valores
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "valores_insert_public" ON public.formulario_resposta_valores
  FOR INSERT TO anon
  WITH CHECK (true);

CREATE POLICY "valores_insert_auth" ON public.formulario_resposta_valores
  FOR INSERT TO authenticated
  WITH CHECK (true);
