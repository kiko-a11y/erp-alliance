-- ============================================================================
-- ERP naSala - Migração Inicial Completa
-- Empresa de eventos e live marketing
-- Valores monetários armazenados em centavos (BIGINT)
-- ============================================================================

-- ============================================================================
-- 1. FUNÇÕES AUXILIARES
-- ============================================================================

-- Função para obter o role do usuário autenticado (usada nas políticas RLS)
-- Usa plpgsql para permitir criação antes da tabela existir
CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS TEXT AS $$
DECLARE
  user_role TEXT;
BEGIN
  SELECT role INTO user_role FROM public.users WHERE id = auth.uid();
  RETURN user_role;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Função para obter as BUs do usuário autenticado
CREATE OR REPLACE FUNCTION public.get_user_bus()
RETURNS SETOF UUID AS $$
BEGIN
  RETURN QUERY SELECT bu_id FROM public.user_business_units WHERE user_id = auth.uid();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Função genérica para atualizar updated_at automaticamente
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 2. TABELAS PRINCIPAIS
-- ============================================================================

-- --------------------------------------------------------------------------
-- Unidades de Negócio
-- --------------------------------------------------------------------------
CREATE TABLE public.business_units (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  nome       TEXT        NOT NULL,
  tipo_bu    TEXT        NOT NULL CHECK (tipo_bu IN ('nsco', 'eventos_cidade', 'complex')),
  cnpj       TEXT,
  cidade     TEXT,
  ativo      BOOLEAN     DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

COMMENT ON TABLE public.business_units IS 'Unidades de negócio (BUs) da empresa';

-- --------------------------------------------------------------------------
-- Usuários (extensão do auth.users do Supabase)
-- --------------------------------------------------------------------------
CREATE TABLE public.users (
  id         UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email      TEXT        NOT NULL,
  nome       TEXT        NOT NULL,
  role       TEXT        NOT NULL CHECK (role IN ('operacional', 'financeiro', 'gerente', 'diretoria')),
  ativo      BOOLEAN     DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

COMMENT ON TABLE public.users IS 'Perfil público dos usuários do sistema';

-- --------------------------------------------------------------------------
-- Associação Usuário ↔ BU (N:N)
-- --------------------------------------------------------------------------
CREATE TABLE public.user_business_units (
  id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  bu_id   UUID NOT NULL REFERENCES public.business_units(id) ON DELETE CASCADE,
  UNIQUE (user_id, bu_id)
);

COMMENT ON TABLE public.user_business_units IS 'Vinculação de usuários às unidades de negócio';

-- --------------------------------------------------------------------------
-- Fornecedores
-- --------------------------------------------------------------------------
CREATE TABLE public.fornecedores (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  cnpj                TEXT,
  cpf                 TEXT,
  razao_social        TEXT        NOT NULL,
  nome_fantasia       TEXT,
  endereco            JSONB       DEFAULT '{}',
  contato             JSONB       DEFAULT '{}',
  dados_bancarios     JSONB       DEFAULT '{}',
  categoria           TEXT,
  situacao_cadastral  TEXT,
  ativo               BOOLEAN     DEFAULT true,
  created_at          TIMESTAMPTZ DEFAULT now(),
  updated_at          TIMESTAMPTZ DEFAULT now(),

  -- Deve ter pelo menos CNPJ ou CPF
  CONSTRAINT fornecedor_cnpj_ou_cpf CHECK (cnpj IS NOT NULL OR cpf IS NOT NULL)
);

COMMENT ON TABLE public.fornecedores IS 'Cadastro de fornecedores (PJ ou PF)';

-- --------------------------------------------------------------------------
-- Clientes
-- --------------------------------------------------------------------------
CREATE TABLE public.clientes (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  cnpj          TEXT,
  cpf           TEXT,
  razao_social  TEXT        NOT NULL,
  nome_fantasia TEXT,
  contato       JSONB       DEFAULT '{}',
  ativo         BOOLEAN     DEFAULT true,
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);

COMMENT ON TABLE public.clientes IS 'Cadastro de clientes';

-- --------------------------------------------------------------------------
-- Projetos
-- --------------------------------------------------------------------------
CREATE TABLE public.projetos (
  id                 UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  nome               TEXT        NOT NULL,
  cliente_id         UUID        REFERENCES public.clientes(id),
  bu_id              UUID        NOT NULL REFERENCES public.business_units(id),
  data_inicio        DATE,
  data_fim           DATE,
  status             TEXT        NOT NULL DEFAULT 'em_orcamento'
                                 CHECK (status IN ('em_orcamento', 'aprovado', 'em_execucao', 'finalizado', 'cancelado')),
  orcamento_previsto BIGINT      DEFAULT 0,  -- centavos
  responsavel_id     UUID        REFERENCES public.users(id),
  created_by         UUID        NOT NULL REFERENCES public.users(id),
  created_at         TIMESTAMPTZ DEFAULT now(),
  updated_at         TIMESTAMPTZ DEFAULT now()
);

COMMENT ON TABLE public.projetos IS 'Projetos de eventos/live marketing';
COMMENT ON COLUMN public.projetos.orcamento_previsto IS 'Valor em centavos';

-- --------------------------------------------------------------------------
-- Templates de Grupos de Custos por tipo de BU (dados semente)
-- --------------------------------------------------------------------------
CREATE TABLE public.projeto_grupo_template (
  id      UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo_bu TEXT    NOT NULL CHECK (tipo_bu IN ('nsco', 'eventos_cidade')),
  numero  INTEGER NOT NULL,
  nome    TEXT    NOT NULL,
  ordem   INTEGER NOT NULL
);

COMMENT ON TABLE public.projeto_grupo_template IS 'Templates de grupos de custos por tipo de BU';

-- --------------------------------------------------------------------------
-- Templates de Subgrupos de Custos
-- --------------------------------------------------------------------------
CREATE TABLE public.projeto_subgrupo_template (
  id                 UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  grupo_template_id  UUID    NOT NULL REFERENCES public.projeto_grupo_template(id) ON DELETE CASCADE,
  nome               TEXT    NOT NULL,
  requer_descricao   BOOLEAN DEFAULT false,
  ordem              INTEGER NOT NULL
);

COMMENT ON TABLE public.projeto_subgrupo_template IS 'Templates de subgrupos de custos';

-- --------------------------------------------------------------------------
-- Grupos de Custos do Projeto (instância real)
-- --------------------------------------------------------------------------
CREATE TABLE public.projeto_grupos (
  id         UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  projeto_id UUID    NOT NULL REFERENCES public.projetos(id) ON DELETE CASCADE,
  numero     INTEGER NOT NULL,
  nome       TEXT    NOT NULL,
  ordem      INTEGER NOT NULL
);

COMMENT ON TABLE public.projeto_grupos IS 'Grupos de custos vinculados a um projeto específico';

-- --------------------------------------------------------------------------
-- Subgrupos de Custos do Projeto (instância real)
-- --------------------------------------------------------------------------
CREATE TABLE public.projeto_subgrupos (
  id               UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  grupo_id         UUID    NOT NULL REFERENCES public.projeto_grupos(id) ON DELETE CASCADE,
  nome             TEXT    NOT NULL,
  requer_descricao BOOLEAN DEFAULT false,
  ordem            INTEGER NOT NULL
);

COMMENT ON TABLE public.projeto_subgrupos IS 'Subgrupos de custos vinculados a um grupo de projeto';

-- --------------------------------------------------------------------------
-- Templates de Tipos de Receita por tipo de BU
-- --------------------------------------------------------------------------
CREATE TABLE public.receita_tipo_template (
  id      UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo_bu TEXT    NOT NULL CHECK (tipo_bu IN ('nsco', 'eventos_cidade')),
  nome    TEXT    NOT NULL,
  ordem   INTEGER NOT NULL
);

COMMENT ON TABLE public.receita_tipo_template IS 'Templates de tipos de receita por tipo de BU';

-- --------------------------------------------------------------------------
-- Receitas do Projeto
-- --------------------------------------------------------------------------
CREATE TABLE public.projeto_receitas (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  projeto_id      UUID        NOT NULL REFERENCES public.projetos(id) ON DELETE CASCADE,
  tipo_receita    TEXT        NOT NULL,
  descricao       TEXT,
  valor_previsto  BIGINT      DEFAULT 0,  -- centavos
  valor_realizado BIGINT      DEFAULT 0,  -- centavos
  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now()
);

COMMENT ON TABLE public.projeto_receitas IS 'Receitas previstas e realizadas por projeto';

-- --------------------------------------------------------------------------
-- Plano de Contas Administrativo
-- --------------------------------------------------------------------------
CREATE TABLE public.plano_contas_admin (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo     TEXT        NOT NULL UNIQUE,
  nome       TEXT        NOT NULL,
  tipo       TEXT        NOT NULL CHECK (tipo IN ('despesa', 'receita')),
  grupo      TEXT,
  ativo      BOOLEAN     DEFAULT true,
  ordem      INTEGER     NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

COMMENT ON TABLE public.plano_contas_admin IS 'Plano de contas para despesas administrativas (fora de projetos)';

-- --------------------------------------------------------------------------
-- Contas a Pagar
-- --------------------------------------------------------------------------
CREATE TABLE public.contas_pagar (
  id                      UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  fornecedor_id           UUID        NOT NULL REFERENCES public.fornecedores(id),
  bu_id                   UUID        NOT NULL REFERENCES public.business_units(id),
  projeto_id              UUID        REFERENCES public.projetos(id),
  projeto_subgrupo_id     UUID        REFERENCES public.projeto_subgrupos(id),
  plano_contas_admin_id   UUID        REFERENCES public.plano_contas_admin(id),
  descricao               TEXT        NOT NULL,
  valor                   BIGINT      NOT NULL,  -- centavos
  valor_pago              BIGINT      DEFAULT 0, -- centavos
  data_vencimento         DATE        NOT NULL,
  data_pagamento_desejada DATE        NOT NULL,
  forma_pagamento         TEXT        NOT NULL
                                      CHECK (forma_pagamento IN ('boleto', 'ted', 'pix', 'gps', 'darf', 'concessionaria')),
  recorrente              BOOLEAN     DEFAULT false,
  frequencia_recorrencia  TEXT        CHECK (frequencia_recorrencia IN ('mensal', 'quinzenal', 'semanal')),
  status                  TEXT        NOT NULL DEFAULT 'pendente'
                                      CHECK (status IN ('pendente', 'aprovado_gerente', 'aprovado_diretoria',
                                                        'processado', 'pago', 'parcial', 'conciliado')),
  arquivo_nf_url          TEXT,
  created_by              UUID        NOT NULL REFERENCES public.users(id),
  created_at              TIMESTAMPTZ DEFAULT now(),
  updated_at              TIMESTAMPTZ DEFAULT now(),

  -- Deve vincular a (projeto + subgrupo) OU a plano de contas admin, não ambos
  CONSTRAINT contas_pagar_vinculo CHECK (
    (projeto_id IS NOT NULL AND projeto_subgrupo_id IS NOT NULL AND plano_contas_admin_id IS NULL)
    OR
    (projeto_id IS NULL AND projeto_subgrupo_id IS NULL AND plano_contas_admin_id IS NOT NULL)
  )
);

COMMENT ON TABLE public.contas_pagar IS 'Contas a pagar — vínculo obrigatório a projeto+subgrupo ou plano de contas admin';
COMMENT ON COLUMN public.contas_pagar.valor IS 'Valor em centavos';
COMMENT ON COLUMN public.contas_pagar.valor_pago IS 'Valor pago em centavos';

-- --------------------------------------------------------------------------
-- Aprovações de Contas a Pagar
-- --------------------------------------------------------------------------
CREATE TABLE public.aprovacoes (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  conta_pagar_id  UUID        NOT NULL REFERENCES public.contas_pagar(id) ON DELETE CASCADE,
  aprovador_id    UUID        NOT NULL REFERENCES public.users(id),
  nivel           TEXT        NOT NULL CHECK (nivel IN ('gerente', 'diretoria')),
  acao            TEXT        NOT NULL CHECK (acao IN ('aprovado', 'rejeitado', 'devolvido')),
  justificativa   TEXT,
  created_at      TIMESTAMPTZ DEFAULT now()
);

COMMENT ON TABLE public.aprovacoes IS 'Registro de aprovações/rejeições de contas a pagar';

-- --------------------------------------------------------------------------
-- Remessas Bancárias
-- --------------------------------------------------------------------------
CREATE TABLE public.remessas (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  banco           TEXT        NOT NULL CHECK (banco IN ('santander', 'bradesco', 'caixa')),
  arquivo_url     TEXT,
  total_registros INTEGER     NOT NULL DEFAULT 0,
  valor_total     BIGINT      NOT NULL DEFAULT 0,  -- centavos
  status          TEXT        NOT NULL DEFAULT 'gerada'
                              CHECK (status IN ('gerada', 'enviada', 'processada')),
  gerado_por      UUID        NOT NULL REFERENCES public.users(id),
  created_at      TIMESTAMPTZ DEFAULT now()
);

COMMENT ON TABLE public.remessas IS 'Arquivos de remessa bancária (CNAB)';

-- --------------------------------------------------------------------------
-- Itens de Remessa
-- --------------------------------------------------------------------------
CREATE TABLE public.remessa_itens (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  remessa_id     UUID NOT NULL REFERENCES public.remessas(id) ON DELETE CASCADE,
  conta_pagar_id UUID NOT NULL REFERENCES public.contas_pagar(id),
  nosso_numero   TEXT NOT NULL,
  status         TEXT DEFAULT 'pendente'
);

COMMENT ON TABLE public.remessa_itens IS 'Itens individuais dentro de uma remessa bancária';

-- --------------------------------------------------------------------------
-- Retornos Bancários
-- --------------------------------------------------------------------------
CREATE TABLE public.retornos (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  banco          TEXT        NOT NULL CHECK (banco IN ('santander', 'bradesco', 'caixa')),
  arquivo_url    TEXT,
  processado_em  TIMESTAMPTZ,
  processado_por UUID        REFERENCES public.users(id),
  created_at     TIMESTAMPTZ DEFAULT now()
);

COMMENT ON TABLE public.retornos IS 'Arquivos de retorno bancário (CNAB)';

-- --------------------------------------------------------------------------
-- Itens de Retorno
-- --------------------------------------------------------------------------
CREATE TABLE public.retorno_itens (
  id              UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  retorno_id      UUID    NOT NULL REFERENCES public.retornos(id) ON DELETE CASCADE,
  nosso_numero    TEXT,
  valor           BIGINT, -- centavos
  data_pagamento  DATE,
  status_banco    TEXT,
  conta_pagar_id  UUID    REFERENCES public.contas_pagar(id),
  conciliado      BOOLEAN DEFAULT false
);

COMMENT ON TABLE public.retorno_itens IS 'Itens individuais dentro de um retorno bancário';

-- --------------------------------------------------------------------------
-- Contas a Receber
-- --------------------------------------------------------------------------
CREATE TABLE public.contas_receber (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id   UUID        REFERENCES public.clientes(id),
  projeto_id   UUID        NOT NULL REFERENCES public.projetos(id),
  bu_id        UUID        NOT NULL REFERENCES public.business_units(id),
  tipo_receita TEXT        NOT NULL,
  descricao    TEXT,
  valor        BIGINT      NOT NULL,  -- centavos
  data_prevista DATE,
  nf_emitida   BOOLEAN     DEFAULT false,
  numero_nf    TEXT,
  status       TEXT        NOT NULL DEFAULT 'a_faturar'
                           CHECK (status IN ('a_faturar', 'faturado', 'a_receber', 'recebido', 'conciliado')),
  created_at   TIMESTAMPTZ DEFAULT now(),
  updated_at   TIMESTAMPTZ DEFAULT now()
);

COMMENT ON TABLE public.contas_receber IS 'Contas a receber vinculadas a projetos';
COMMENT ON COLUMN public.contas_receber.valor IS 'Valor em centavos';

-- --------------------------------------------------------------------------
-- Notas Fiscais
-- --------------------------------------------------------------------------
CREATE TABLE public.notas_fiscais (
  id                 UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  chave_acesso       TEXT        UNIQUE,
  emitente_cnpj      TEXT,
  emitente_razao     TEXT,
  destinatario_cnpj  TEXT,
  valor              BIGINT,     -- centavos
  data_emissao       DATE,
  xml_url            TEXT,
  conta_pagar_id     UUID        REFERENCES public.contas_pagar(id),
  created_at         TIMESTAMPTZ DEFAULT now()
);

COMMENT ON TABLE public.notas_fiscais IS 'Notas fiscais eletrônicas recebidas';

-- --------------------------------------------------------------------------
-- Log de Auditoria
-- --------------------------------------------------------------------------
CREATE TABLE public.audit_log (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tabela           TEXT        NOT NULL,
  registro_id      UUID        NOT NULL,
  acao             TEXT        NOT NULL,
  dados_anteriores JSONB,
  dados_novos      JSONB,
  user_id          UUID        REFERENCES public.users(id),
  created_at       TIMESTAMPTZ DEFAULT now()
);

COMMENT ON TABLE public.audit_log IS 'Log de auditoria para rastreabilidade de alterações';

-- --------------------------------------------------------------------------
-- Configurações do Sistema
-- --------------------------------------------------------------------------
CREATE TABLE public.configuracoes (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  chave      TEXT        NOT NULL UNIQUE,
  valor      JSONB       NOT NULL,
  descricao  TEXT,
  updated_at TIMESTAMPTZ DEFAULT now()
);

COMMENT ON TABLE public.configuracoes IS 'Configurações gerais do sistema (chave-valor)';

-- ============================================================================
-- 3. ÍNDICES
-- ============================================================================

-- contas_pagar
CREATE INDEX idx_contas_pagar_bu_id          ON public.contas_pagar (bu_id);
CREATE INDEX idx_contas_pagar_projeto_id     ON public.contas_pagar (projeto_id);
CREATE INDEX idx_contas_pagar_fornecedor_id  ON public.contas_pagar (fornecedor_id);
CREATE INDEX idx_contas_pagar_status         ON public.contas_pagar (status);
CREATE INDEX idx_contas_pagar_vencimento     ON public.contas_pagar (data_vencimento);
CREATE INDEX idx_contas_pagar_created_by     ON public.contas_pagar (created_by);

-- projetos
CREATE INDEX idx_projetos_bu_id       ON public.projetos (bu_id);
CREATE INDEX idx_projetos_cliente_id  ON public.projetos (cliente_id);
CREATE INDEX idx_projetos_status      ON public.projetos (status);

-- contas_receber
CREATE INDEX idx_contas_receber_projeto_id ON public.contas_receber (projeto_id);
CREATE INDEX idx_contas_receber_bu_id      ON public.contas_receber (bu_id);
CREATE INDEX idx_contas_receber_status     ON public.contas_receber (status);

-- fornecedores
CREATE INDEX idx_fornecedores_cnpj ON public.fornecedores (cnpj);
CREATE INDEX idx_fornecedores_cpf  ON public.fornecedores (cpf);

-- audit_log
CREATE INDEX idx_audit_log_tabela_registro ON public.audit_log (tabela, registro_id);
CREATE INDEX idx_audit_log_user_id         ON public.audit_log (user_id);
CREATE INDEX idx_audit_log_created_at      ON public.audit_log (created_at);

-- ============================================================================
-- 4. TRIGGERS — updated_at automático
-- ============================================================================

CREATE TRIGGER trg_business_units_updated_at
  BEFORE UPDATE ON public.business_units
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER trg_fornecedores_updated_at
  BEFORE UPDATE ON public.fornecedores
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER trg_clientes_updated_at
  BEFORE UPDATE ON public.clientes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER trg_projetos_updated_at
  BEFORE UPDATE ON public.projetos
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER trg_projeto_receitas_updated_at
  BEFORE UPDATE ON public.projeto_receitas
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER trg_contas_pagar_updated_at
  BEFORE UPDATE ON public.contas_pagar
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER trg_contas_receber_updated_at
  BEFORE UPDATE ON public.contas_receber
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER trg_configuracoes_updated_at
  BEFORE UPDATE ON public.configuracoes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- ============================================================================
-- 5. TRIGGER — Auditoria genérica
-- ============================================================================

CREATE OR REPLACE FUNCTION public.audit_trigger_func()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.audit_log (tabela, registro_id, acao, dados_novos, user_id)
    VALUES (TG_TABLE_NAME, NEW.id, 'INSERT', to_jsonb(NEW), auth.uid());
    RETURN NEW;

  ELSIF TG_OP = 'UPDATE' THEN
    INSERT INTO public.audit_log (tabela, registro_id, acao, dados_anteriores, dados_novos, user_id)
    VALUES (TG_TABLE_NAME, NEW.id, 'UPDATE', to_jsonb(OLD), to_jsonb(NEW), auth.uid());
    RETURN NEW;

  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO public.audit_log (tabela, registro_id, acao, dados_anteriores, user_id)
    VALUES (TG_TABLE_NAME, OLD.id, 'DELETE', to_jsonb(OLD), auth.uid());
    RETURN OLD;
  END IF;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Aplicar trigger de auditoria nas tabelas críticas
CREATE TRIGGER trg_audit_contas_pagar
  AFTER INSERT OR UPDATE OR DELETE ON public.contas_pagar
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_func();

CREATE TRIGGER trg_audit_projetos
  AFTER INSERT OR UPDATE OR DELETE ON public.projetos
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_func();

CREATE TRIGGER trg_audit_fornecedores
  AFTER INSERT OR UPDATE OR DELETE ON public.fornecedores
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_func();

CREATE TRIGGER trg_audit_contas_receber
  AFTER INSERT OR UPDATE OR DELETE ON public.contas_receber
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_func();

CREATE TRIGGER trg_audit_aprovacoes
  AFTER INSERT OR UPDATE OR DELETE ON public.aprovacoes
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_func();

-- ============================================================================
-- 6. TRIGGER — Geração automática de grupos de custos ao criar projeto
-- ============================================================================

CREATE OR REPLACE FUNCTION public.generate_projeto_plano_contas()
RETURNS TRIGGER AS $$
DECLARE
  v_tipo_bu TEXT;
  rec_grupo RECORD;
  v_novo_grupo_id UUID;
  rec_subgrupo RECORD;
BEGIN
  -- Buscar o tipo_bu da unidade de negócio do projeto
  SELECT tipo_bu INTO v_tipo_bu
  FROM public.business_units
  WHERE id = NEW.bu_id;

  -- Se a BU for 'complex', não possui template — sair sem ação
  IF v_tipo_bu IS NULL OR v_tipo_bu = 'complex' THEN
    RETURN NEW;
  END IF;

  -- Copiar os templates de grupo para o projeto
  FOR rec_grupo IN
    SELECT id, numero, nome, ordem
    FROM public.projeto_grupo_template
    WHERE tipo_bu = v_tipo_bu
    ORDER BY ordem
  LOOP
    INSERT INTO public.projeto_grupos (projeto_id, numero, nome, ordem)
    VALUES (NEW.id, rec_grupo.numero, rec_grupo.nome, rec_grupo.ordem)
    RETURNING id INTO v_novo_grupo_id;

    -- Copiar os subgrupos do template para o grupo recém-criado
    FOR rec_subgrupo IN
      SELECT nome, requer_descricao, ordem
      FROM public.projeto_subgrupo_template
      WHERE grupo_template_id = rec_grupo.id
      ORDER BY ordem
    LOOP
      INSERT INTO public.projeto_subgrupos (grupo_id, nome, requer_descricao, ordem)
      VALUES (v_novo_grupo_id, rec_subgrupo.nome, rec_subgrupo.requer_descricao, rec_subgrupo.ordem);
    END LOOP;
  END LOOP;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_projetos_generate_plano_contas
  AFTER INSERT ON public.projetos
  FOR EACH ROW EXECUTE FUNCTION public.generate_projeto_plano_contas();

-- ============================================================================
-- 7. ROW LEVEL SECURITY (RLS) — Habilitar em todas as tabelas
-- ============================================================================

ALTER TABLE public.business_units        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_business_units   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fornecedores          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clientes              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projetos              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projeto_grupo_template    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projeto_subgrupo_template ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projeto_grupos        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projeto_subgrupos     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receita_tipo_template ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projeto_receitas      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plano_contas_admin    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contas_pagar          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aprovacoes            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.remessas              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.remessa_itens         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.retornos              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.retorno_itens         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contas_receber        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notas_fiscais         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.configuracoes         ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 8. POLÍTICAS RLS
-- ============================================================================

-- --------------------------------------------------------------------------
-- business_units
-- Leitura: todos autenticados. Escrita: apenas diretoria.
-- --------------------------------------------------------------------------
CREATE POLICY "bu_select_autenticados"
  ON public.business_units FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "bu_insert_diretoria"
  ON public.business_units FOR INSERT
  TO authenticated
  WITH CHECK (public.get_user_role() = 'diretoria');

CREATE POLICY "bu_update_diretoria"
  ON public.business_units FOR UPDATE
  TO authenticated
  USING (public.get_user_role() = 'diretoria')
  WITH CHECK (public.get_user_role() = 'diretoria');

CREATE POLICY "bu_delete_diretoria"
  ON public.business_units FOR DELETE
  TO authenticated
  USING (public.get_user_role() = 'diretoria');

-- --------------------------------------------------------------------------
-- users
-- Leitura: próprio perfil OU financeiro/gerente/diretoria vêem todos.
-- Escrita: apenas o próprio usuário ou diretoria.
-- --------------------------------------------------------------------------
CREATE POLICY "users_select"
  ON public.users FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    OR public.get_user_role() IN ('financeiro', 'gerente', 'diretoria')
  );

CREATE POLICY "users_insert"
  ON public.users FOR INSERT
  TO authenticated
  WITH CHECK (
    id = auth.uid()
    OR public.get_user_role() = 'diretoria'
  );

CREATE POLICY "users_update"
  ON public.users FOR UPDATE
  TO authenticated
  USING (
    id = auth.uid()
    OR public.get_user_role() = 'diretoria'
  )
  WITH CHECK (
    id = auth.uid()
    OR public.get_user_role() = 'diretoria'
  );

-- --------------------------------------------------------------------------
-- user_business_units
-- Leitura: todos autenticados. Escrita: diretoria.
-- --------------------------------------------------------------------------
CREATE POLICY "ubu_select_autenticados"
  ON public.user_business_units FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "ubu_insert_diretoria"
  ON public.user_business_units FOR INSERT
  TO authenticated
  WITH CHECK (public.get_user_role() = 'diretoria');

CREATE POLICY "ubu_delete_diretoria"
  ON public.user_business_units FOR DELETE
  TO authenticated
  USING (public.get_user_role() = 'diretoria');

-- --------------------------------------------------------------------------
-- fornecedores
-- Leitura: todos autenticados.
-- Inserção: operacional, financeiro, gerente, diretoria.
-- Atualização: financeiro, gerente, diretoria.
-- --------------------------------------------------------------------------
CREATE POLICY "fornecedores_select"
  ON public.fornecedores FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "fornecedores_insert"
  ON public.fornecedores FOR INSERT
  TO authenticated
  WITH CHECK (
    public.get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria')
  );

CREATE POLICY "fornecedores_update"
  ON public.fornecedores FOR UPDATE
  TO authenticated
  USING (
    public.get_user_role() IN ('financeiro', 'gerente', 'diretoria')
  )
  WITH CHECK (
    public.get_user_role() IN ('financeiro', 'gerente', 'diretoria')
  );

-- --------------------------------------------------------------------------
-- clientes
-- Leitura: todos autenticados.
-- Inserção/atualização: operacional, financeiro, gerente, diretoria.
-- --------------------------------------------------------------------------
CREATE POLICY "clientes_select"
  ON public.clientes FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "clientes_insert"
  ON public.clientes FOR INSERT
  TO authenticated
  WITH CHECK (
    public.get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria')
  );

CREATE POLICY "clientes_update"
  ON public.clientes FOR UPDATE
  TO authenticated
  USING (
    public.get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria')
  )
  WITH CHECK (
    public.get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria')
  );

-- --------------------------------------------------------------------------
-- projetos
-- Leitura: gerente/diretoria vêem todos; demais vêem apenas de suas BUs.
-- Inserção: operacional+ podem criar.
-- Atualização: gerente/diretoria podem atualizar qualquer; operacional/financeiro
--   apenas de suas BUs.
-- --------------------------------------------------------------------------
CREATE POLICY "projetos_select"
  ON public.projetos FOR SELECT
  TO authenticated
  USING (
    public.get_user_role() IN ('gerente', 'diretoria')
    OR bu_id IN (SELECT public.get_user_bus())
  );

CREATE POLICY "projetos_insert"
  ON public.projetos FOR INSERT
  TO authenticated
  WITH CHECK (
    public.get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria')
  );

CREATE POLICY "projetos_update"
  ON public.projetos FOR UPDATE
  TO authenticated
  USING (
    public.get_user_role() IN ('gerente', 'diretoria')
    OR bu_id IN (SELECT public.get_user_bus())
  )
  WITH CHECK (
    public.get_user_role() IN ('gerente', 'diretoria')
    OR bu_id IN (SELECT public.get_user_bus())
  );

-- --------------------------------------------------------------------------
-- projeto_grupo_template / projeto_subgrupo_template / receita_tipo_template
-- Leitura: todos autenticados. Escrita: diretoria.
-- --------------------------------------------------------------------------
CREATE POLICY "grupo_template_select"
  ON public.projeto_grupo_template FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "grupo_template_modify"
  ON public.projeto_grupo_template FOR ALL
  TO authenticated
  USING (public.get_user_role() = 'diretoria')
  WITH CHECK (public.get_user_role() = 'diretoria');

CREATE POLICY "subgrupo_template_select"
  ON public.projeto_subgrupo_template FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "subgrupo_template_modify"
  ON public.projeto_subgrupo_template FOR ALL
  TO authenticated
  USING (public.get_user_role() = 'diretoria')
  WITH CHECK (public.get_user_role() = 'diretoria');

CREATE POLICY "receita_template_select"
  ON public.receita_tipo_template FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "receita_template_modify"
  ON public.receita_tipo_template FOR ALL
  TO authenticated
  USING (public.get_user_role() = 'diretoria')
  WITH CHECK (public.get_user_role() = 'diretoria');

-- --------------------------------------------------------------------------
-- projeto_grupos / projeto_subgrupos / projeto_receitas
-- Herdam a visibilidade do projeto pai.
-- --------------------------------------------------------------------------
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
        )
    )
  );

CREATE POLICY "projeto_grupos_modify"
  ON public.projeto_grupos FOR ALL
  TO authenticated
  USING (
    public.get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria')
  )
  WITH CHECK (
    public.get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria')
  );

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
        )
    )
  );

CREATE POLICY "projeto_subgrupos_modify"
  ON public.projeto_subgrupos FOR ALL
  TO authenticated
  USING (
    public.get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria')
  )
  WITH CHECK (
    public.get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria')
  );

CREATE POLICY "projeto_receitas_select"
  ON public.projeto_receitas FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.projetos p
      WHERE p.id = projeto_id
        AND (
          public.get_user_role() IN ('gerente', 'diretoria')
          OR p.bu_id IN (SELECT public.get_user_bus())
        )
    )
  );

CREATE POLICY "projeto_receitas_modify"
  ON public.projeto_receitas FOR ALL
  TO authenticated
  USING (
    public.get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria')
  )
  WITH CHECK (
    public.get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria')
  );

-- --------------------------------------------------------------------------
-- plano_contas_admin
-- Leitura: todos autenticados. Escrita: financeiro/diretoria.
-- --------------------------------------------------------------------------
CREATE POLICY "plano_contas_select"
  ON public.plano_contas_admin FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "plano_contas_modify"
  ON public.plano_contas_admin FOR ALL
  TO authenticated
  USING (public.get_user_role() IN ('financeiro', 'diretoria'))
  WITH CHECK (public.get_user_role() IN ('financeiro', 'diretoria'));

-- --------------------------------------------------------------------------
-- contas_pagar
-- Operacional: cria e vê os próprios ou da sua BU.
-- Financeiro: vê e atualiza todos.
-- Gerente: vê da sua BU.
-- Diretoria: vê todos.
-- --------------------------------------------------------------------------
CREATE POLICY "cp_select"
  ON public.contas_pagar FOR SELECT
  TO authenticated
  USING (
    CASE public.get_user_role()
      WHEN 'diretoria'  THEN true
      WHEN 'financeiro' THEN true
      WHEN 'gerente'    THEN bu_id IN (SELECT public.get_user_bus())
      WHEN 'operacional' THEN
        created_by = auth.uid()
        OR bu_id IN (SELECT public.get_user_bus())
      ELSE false
    END
  );

CREATE POLICY "cp_insert"
  ON public.contas_pagar FOR INSERT
  TO authenticated
  WITH CHECK (
    public.get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria')
  );

CREATE POLICY "cp_update"
  ON public.contas_pagar FOR UPDATE
  TO authenticated
  USING (
    public.get_user_role() IN ('financeiro', 'gerente', 'diretoria')
  )
  WITH CHECK (
    public.get_user_role() IN ('financeiro', 'gerente', 'diretoria')
  );

-- --------------------------------------------------------------------------
-- aprovacoes
-- Criação: gerente/diretoria. Leitura: todos os envolvidos.
-- --------------------------------------------------------------------------
CREATE POLICY "aprovacoes_select"
  ON public.aprovacoes FOR SELECT
  TO authenticated
  USING (
    public.get_user_role() IN ('financeiro', 'gerente', 'diretoria')
    OR aprovador_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.contas_pagar cp
      WHERE cp.id = conta_pagar_id
        AND cp.created_by = auth.uid()
    )
  );

CREATE POLICY "aprovacoes_insert"
  ON public.aprovacoes FOR INSERT
  TO authenticated
  WITH CHECK (
    public.get_user_role() IN ('gerente', 'diretoria')
  );

-- --------------------------------------------------------------------------
-- remessas / remessa_itens
-- Leitura e escrita: financeiro/diretoria.
-- --------------------------------------------------------------------------
CREATE POLICY "remessas_select"
  ON public.remessas FOR SELECT
  TO authenticated
  USING (public.get_user_role() IN ('financeiro', 'diretoria'));

CREATE POLICY "remessas_modify"
  ON public.remessas FOR ALL
  TO authenticated
  USING (public.get_user_role() IN ('financeiro', 'diretoria'))
  WITH CHECK (public.get_user_role() IN ('financeiro', 'diretoria'));

CREATE POLICY "remessa_itens_select"
  ON public.remessa_itens FOR SELECT
  TO authenticated
  USING (public.get_user_role() IN ('financeiro', 'diretoria'));

CREATE POLICY "remessa_itens_modify"
  ON public.remessa_itens FOR ALL
  TO authenticated
  USING (public.get_user_role() IN ('financeiro', 'diretoria'))
  WITH CHECK (public.get_user_role() IN ('financeiro', 'diretoria'));

-- --------------------------------------------------------------------------
-- retornos / retorno_itens
-- Leitura e escrita: financeiro/diretoria.
-- --------------------------------------------------------------------------
CREATE POLICY "retornos_select"
  ON public.retornos FOR SELECT
  TO authenticated
  USING (public.get_user_role() IN ('financeiro', 'diretoria'));

CREATE POLICY "retornos_modify"
  ON public.retornos FOR ALL
  TO authenticated
  USING (public.get_user_role() IN ('financeiro', 'diretoria'))
  WITH CHECK (public.get_user_role() IN ('financeiro', 'diretoria'));

CREATE POLICY "retorno_itens_select"
  ON public.retorno_itens FOR SELECT
  TO authenticated
  USING (public.get_user_role() IN ('financeiro', 'diretoria'));

CREATE POLICY "retorno_itens_modify"
  ON public.retorno_itens FOR ALL
  TO authenticated
  USING (public.get_user_role() IN ('financeiro', 'diretoria'))
  WITH CHECK (public.get_user_role() IN ('financeiro', 'diretoria'));

-- --------------------------------------------------------------------------
-- contas_receber
-- Similar a contas_pagar:
-- Operacional: vê da sua BU.
-- Financeiro: vê e atualiza todos.
-- Gerente: vê da sua BU.
-- Diretoria: vê todos.
-- --------------------------------------------------------------------------
CREATE POLICY "cr_select"
  ON public.contas_receber FOR SELECT
  TO authenticated
  USING (
    CASE public.get_user_role()
      WHEN 'diretoria'   THEN true
      WHEN 'financeiro'  THEN true
      WHEN 'gerente'     THEN bu_id IN (SELECT public.get_user_bus())
      WHEN 'operacional' THEN bu_id IN (SELECT public.get_user_bus())
      ELSE false
    END
  );

CREATE POLICY "cr_insert"
  ON public.contas_receber FOR INSERT
  TO authenticated
  WITH CHECK (
    public.get_user_role() IN ('operacional', 'financeiro', 'gerente', 'diretoria')
  );

CREATE POLICY "cr_update"
  ON public.contas_receber FOR UPDATE
  TO authenticated
  USING (
    public.get_user_role() IN ('financeiro', 'gerente', 'diretoria')
  )
  WITH CHECK (
    public.get_user_role() IN ('financeiro', 'gerente', 'diretoria')
  );

-- --------------------------------------------------------------------------
-- notas_fiscais
-- Leitura: todos autenticados. Escrita: financeiro/diretoria.
-- --------------------------------------------------------------------------
CREATE POLICY "nf_select"
  ON public.notas_fiscais FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "nf_modify"
  ON public.notas_fiscais FOR ALL
  TO authenticated
  USING (public.get_user_role() IN ('financeiro', 'diretoria'))
  WITH CHECK (public.get_user_role() IN ('financeiro', 'diretoria'));

-- --------------------------------------------------------------------------
-- audit_log
-- Leitura: financeiro, gerente, diretoria.
-- Inserção: via service_role (triggers SECURITY DEFINER) — nenhuma policy de
-- insert é necessária para authenticated, pois os triggers usam SECURITY DEFINER.
-- --------------------------------------------------------------------------
CREATE POLICY "audit_log_select"
  ON public.audit_log FOR SELECT
  TO authenticated
  USING (
    public.get_user_role() IN ('financeiro', 'gerente', 'diretoria')
  );

-- Permitir inserção pelo service_role (usado pelos triggers)
CREATE POLICY "audit_log_insert_service"
  ON public.audit_log FOR INSERT
  TO service_role
  WITH CHECK (true);

-- --------------------------------------------------------------------------
-- configuracoes
-- Leitura: todos autenticados. Escrita: diretoria.
-- --------------------------------------------------------------------------
CREATE POLICY "config_select"
  ON public.configuracoes FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "config_modify"
  ON public.configuracoes FOR ALL
  TO authenticated
  USING (public.get_user_role() = 'diretoria')
  WITH CHECK (public.get_user_role() = 'diretoria');

-- ============================================================================
-- FIM DA MIGRAÇÃO INICIAL
-- ============================================================================
