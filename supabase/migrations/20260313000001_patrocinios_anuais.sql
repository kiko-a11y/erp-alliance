-- =============================================
-- Patrocínios Anuais: tabelas, triggers, RLS
-- =============================================

-- 1. Tabela principal
CREATE TABLE public.patrocinios_anuais (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa          TEXT        NOT NULL,
  tipo_patrocinio  TEXT        NOT NULL
    CHECK (tipo_patrocinio IN ('Verba Direta', 'Lei ICMS', 'Lei IR')),
  valor_total      BIGINT      NOT NULL,
  valor_recebido   BIGINT      DEFAULT 0,
  valor_apropriado BIGINT      DEFAULT 0,
  data_inicio      DATE        NOT NULL,
  data_fim         DATE        NOT NULL,
  observacao       TEXT,
  status           TEXT        DEFAULT 'ativo'
    CHECK (status IN ('ativo','encerrado','cancelado')),
  created_by       UUID        REFERENCES auth.users(id),
  created_at       TIMESTAMPTZ DEFAULT now(),
  updated_at       TIMESTAMPTZ DEFAULT now()
);

-- 2. Parcelas de recebimento
CREATE TABLE public.patrocinio_parcelas (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  patrocinio_id    UUID        NOT NULL REFERENCES public.patrocinios_anuais(id) ON DELETE CASCADE,
  parcela_numero   INT         NOT NULL,
  valor            BIGINT      NOT NULL,
  data_prevista    DATE        NOT NULL,
  conta_receber_id UUID        REFERENCES public.contas_receber(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ DEFAULT now()
);

-- 3. Apropriações a projetos
CREATE TABLE public.patrocinio_apropriacoes (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  patrocinio_id     UUID        NOT NULL REFERENCES public.patrocinios_anuais(id) ON DELETE CASCADE,
  projeto_id        UUID        NOT NULL REFERENCES public.projetos(id),
  valor             BIGINT      NOT NULL,
  data_apropriacao  DATE        NOT NULL DEFAULT CURRENT_DATE,
  observacao        TEXT,
  created_by        UUID        REFERENCES auth.users(id),
  created_at        TIMESTAMPTZ DEFAULT now()
);

-- =============================================
-- Índices
-- =============================================
CREATE INDEX idx_patrocinio_parcelas_patrocinio ON public.patrocinio_parcelas(patrocinio_id);
CREATE INDEX idx_patrocinio_apropriacoes_patrocinio ON public.patrocinio_apropriacoes(patrocinio_id);
CREATE INDEX idx_patrocinio_apropriacoes_projeto ON public.patrocinio_apropriacoes(projeto_id);

-- =============================================
-- Trigger: atualizar valor_apropriado no patrocínio
-- =============================================
CREATE OR REPLACE FUNCTION public.update_patrocinio_valor_apropriado()
RETURNS TRIGGER AS $$
DECLARE
  v_patrocinio_id UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_patrocinio_id := OLD.patrocinio_id;
  ELSE
    v_patrocinio_id := NEW.patrocinio_id;
  END IF;

  UPDATE public.patrocinios_anuais
  SET valor_apropriado = COALESCE((
    SELECT SUM(valor) FROM public.patrocinio_apropriacoes
    WHERE patrocinio_id = v_patrocinio_id
  ), 0),
  updated_at = now()
  WHERE id = v_patrocinio_id;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_patrocinio_apropriacoes_sum
  AFTER INSERT OR UPDATE OR DELETE ON public.patrocinio_apropriacoes
  FOR EACH ROW EXECUTE FUNCTION public.update_patrocinio_valor_apropriado();

-- =============================================
-- Trigger: atualizar projeto_receitas na apropriação
-- Quando alguém apropria valor de patrocínio a um projeto,
-- soma todas as apropriações daquele tipo para o projeto
-- e atualiza valor_previsto e valor_realizado
-- =============================================
CREATE OR REPLACE FUNCTION public.update_projeto_receita_on_apropriacao()
RETURNS TRIGGER AS $$
DECLARE
  v_projeto_id UUID;
  v_tipo_patrocinio TEXT;
  v_tipo_receita TEXT;
  v_total BIGINT;
BEGIN
  -- Determinar projeto afetado
  IF TG_OP = 'DELETE' THEN
    v_projeto_id := OLD.projeto_id;
  ELSE
    v_projeto_id := NEW.projeto_id;
  END IF;

  -- Buscar tipo_patrocinio do patrocínio anual
  SELECT tipo_patrocinio INTO v_tipo_patrocinio
  FROM public.patrocinios_anuais
  WHERE id = COALESCE(NEW.patrocinio_id, OLD.patrocinio_id);

  v_tipo_receita := 'Patrocinio ' || v_tipo_patrocinio;

  -- Somar todas as apropriações desse tipo_receita para o projeto
  SELECT COALESCE(SUM(pa.valor), 0) INTO v_total
  FROM public.patrocinio_apropriacoes pa
  JOIN public.patrocinios_anuais p ON p.id = pa.patrocinio_id
  WHERE pa.projeto_id = v_projeto_id
    AND 'Patrocinio ' || p.tipo_patrocinio = v_tipo_receita;

  -- Atualizar (ou criar se não existir) projeto_receitas
  UPDATE public.projeto_receitas
  SET valor_previsto = v_total,
      valor_realizado = v_total,
      updated_at = now()
  WHERE projeto_id = v_projeto_id
    AND tipo_receita = v_tipo_receita;

  -- Se UPDATE afetou 0 linhas e temos valor > 0, inserir
  IF NOT FOUND AND v_total > 0 THEN
    INSERT INTO public.projeto_receitas (projeto_id, tipo_receita, valor_previsto, valor_realizado)
    VALUES (v_projeto_id, v_tipo_receita, v_total, v_total);
  END IF;

  -- Se houve UPDATE em projeto diferente (caso de UPDATE mudando projeto_id)
  IF TG_OP = 'UPDATE' AND OLD.projeto_id IS DISTINCT FROM NEW.projeto_id THEN
    SELECT COALESCE(SUM(pa.valor), 0) INTO v_total
    FROM public.patrocinio_apropriacoes pa
    JOIN public.patrocinios_anuais p ON p.id = pa.patrocinio_id
    WHERE pa.projeto_id = OLD.projeto_id
      AND 'Patrocinio ' || p.tipo_patrocinio = v_tipo_receita;

    UPDATE public.projeto_receitas
    SET valor_previsto = v_total,
        valor_realizado = v_total,
        updated_at = now()
    WHERE projeto_id = OLD.projeto_id
      AND tipo_receita = v_tipo_receita;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_patrocinio_apropriacao_receita
  AFTER INSERT OR UPDATE OR DELETE ON public.patrocinio_apropriacoes
  FOR EACH ROW EXECUTE FUNCTION public.update_projeto_receita_on_apropriacao();

-- =============================================
-- RLS: authenticated pode tudo
-- =============================================
ALTER TABLE public.patrocinios_anuais ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patrocinio_parcelas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patrocinio_apropriacoes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "patrocinios_anuais_select" ON public.patrocinios_anuais
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "patrocinios_anuais_insert" ON public.patrocinios_anuais
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "patrocinios_anuais_update" ON public.patrocinios_anuais
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "patrocinios_anuais_delete" ON public.patrocinios_anuais
  FOR DELETE TO authenticated USING (true);

CREATE POLICY "patrocinio_parcelas_select" ON public.patrocinio_parcelas
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "patrocinio_parcelas_insert" ON public.patrocinio_parcelas
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "patrocinio_parcelas_update" ON public.patrocinio_parcelas
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "patrocinio_parcelas_delete" ON public.patrocinio_parcelas
  FOR DELETE TO authenticated USING (true);

CREATE POLICY "patrocinio_apropriacoes_select" ON public.patrocinio_apropriacoes
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "patrocinio_apropriacoes_insert" ON public.patrocinio_apropriacoes
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "patrocinio_apropriacoes_update" ON public.patrocinio_apropriacoes
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "patrocinio_apropriacoes_delete" ON public.patrocinio_apropriacoes
  FOR DELETE TO authenticated USING (true);
