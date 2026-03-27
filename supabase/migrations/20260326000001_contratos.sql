-- Migration: Contratos module
-- Tables: contrato_modelos, contratos, contrato_assinaturas

-- ============================================================
-- Table 1: contrato_modelos (contract templates)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.contrato_modelos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL,
  descricao TEXT,
  tipo TEXT NOT NULL DEFAULT 'prestacao_servico', -- fornecedor, cliente, prestacao_servico, outro
  conteudo_html TEXT, -- for visual editor templates
  arquivo_docx_url TEXT, -- for uploaded .docx templates
  campos_variaveis JSONB DEFAULT '[]'::jsonb, -- [{nome, label, tipo, obrigatorio}]
  bu_id UUID REFERENCES public.business_units(id),
  ativo BOOLEAN DEFAULT true,
  created_by UUID REFERENCES public.users(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- Table 2: contratos (actual contracts)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.contratos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  numero TEXT NOT NULL UNIQUE, -- auto-generated CT-YYYYMM-NNN
  modelo_id UUID REFERENCES public.contrato_modelos(id),
  bu_id UUID NOT NULL REFERENCES public.business_units(id),
  projeto_id UUID REFERENCES public.projetos(id),
  cliente_id UUID REFERENCES public.clientes(id),
  fornecedor_id UUID REFERENCES public.fornecedores(id),
  assunto TEXT NOT NULL,
  dados_preenchidos JSONB DEFAULT '{}'::jsonb, -- filled variable values
  conteudo_final_html TEXT,
  arquivo_pdf_url TEXT,
  valor_centavos BIGINT DEFAULT 0,
  data_inicio DATE,
  data_fim DATE,
  status TEXT NOT NULL DEFAULT 'rascunho', -- rascunho, enviado, assinado, cancelado
  observacoes TEXT,
  created_by UUID REFERENCES public.users(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- Table 3: contrato_assinaturas (signatures)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.contrato_assinaturas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contrato_id UUID NOT NULL REFERENCES public.contratos(id) ON DELETE CASCADE,
  nome_signatario TEXT NOT NULL,
  email_signatario TEXT,
  cpf_signatario TEXT,
  tipo TEXT NOT NULL DEFAULT 'contratante', -- contratante, contratada, testemunha
  token UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  assinatura_img_url TEXT,
  ip_address TEXT,
  user_agent TEXT,
  assinado_em TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'pendente', -- pendente, assinado, recusado
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- RLS
-- ============================================================
ALTER TABLE public.contrato_modelos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contratos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contrato_assinaturas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "contrato_modelos_all" ON contrato_modelos FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "contratos_all" ON contratos FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "contrato_assinaturas_all" ON contrato_assinaturas FOR ALL USING (true) WITH CHECK (true);

-- ============================================================
-- Indexes
-- ============================================================
CREATE INDEX idx_contratos_bu_id ON contratos(bu_id);
CREATE INDEX idx_contratos_projeto_id ON contratos(projeto_id);
CREATE INDEX idx_contratos_status ON contratos(status);
CREATE INDEX idx_contrato_assinaturas_contrato_id ON contrato_assinaturas(contrato_id);
CREATE INDEX idx_contrato_assinaturas_token ON contrato_assinaturas(token);

-- ============================================================
-- updated_at triggers
-- ============================================================
CREATE TRIGGER set_contrato_modelos_updated_at
  BEFORE UPDATE ON contrato_modelos
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER set_contratos_updated_at
  BEFORE UPDATE ON contratos
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- ============================================================
-- Auto-number trigger for contratos.numero (CT-YYYYMM-NNN)
-- ============================================================
CREATE OR REPLACE FUNCTION public.generate_contrato_numero()
RETURNS TRIGGER AS $$
DECLARE
  prefix TEXT;
  seq INT;
BEGIN
  prefix := 'CT-' || to_char(now(), 'YYYYMM') || '-';

  SELECT COALESCE(MAX(
    CAST(SUBSTRING(numero FROM LENGTH(prefix) + 1) AS INT)
  ), 0) + 1
  INTO seq
  FROM contratos
  WHERE numero LIKE prefix || '%';

  NEW.numero := prefix || LPAD(seq::TEXT, 3, '0');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_contratos_auto_numero
  BEFORE INSERT ON contratos
  FOR EACH ROW
  WHEN (NEW.numero IS NULL OR NEW.numero = '')
  EXECUTE FUNCTION public.generate_contrato_numero();

-- ============================================================
-- Auto-close trigger: all signatures signed → contract signed
-- ============================================================
CREATE OR REPLACE FUNCTION public.auto_close_contrato()
RETURNS TRIGGER AS $$
DECLARE
  total_count INT;
  signed_count INT;
BEGIN
  -- Only act when a signature is marked as 'assinado'
  IF NEW.status <> 'assinado' THEN
    RETURN NEW;
  END IF;

  SELECT COUNT(*), COUNT(*) FILTER (WHERE status = 'assinado')
  INTO total_count, signed_count
  FROM contrato_assinaturas
  WHERE contrato_id = NEW.contrato_id;

  -- If all signatures are signed, update the contract status
  IF total_count > 0 AND total_count = signed_count THEN
    UPDATE contratos
    SET status = 'assinado', updated_at = now()
    WHERE id = NEW.contrato_id
      AND status <> 'assinado';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_auto_close_contrato
  AFTER UPDATE ON contrato_assinaturas
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_close_contrato();
