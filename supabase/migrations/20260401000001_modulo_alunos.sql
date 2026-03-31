-- ============================================================
-- ERP Alliance — Módulo Alunos
-- Escolas > Turmas > Alunos > Parcelas
-- ============================================================

-- Escolas / Faculdades
create table if not exists escolas (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null,
  tipo        text not null default 'faculdade', -- 'escola' | 'faculdade' | 'universidade' | 'outro'
  cidade      text,
  estado      text,
  telefone    text,
  email       text,
  ativo       boolean not null default true,
  observacoes text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Turmas
create table if not exists turmas (
  id             uuid primary key default gen_random_uuid(),
  escola_id      uuid not null references escolas(id) on delete cascade,
  nome           text not null,           -- ex: "Medicina 2025 — Manhã"
  curso          text,
  ano_formatura  int,
  data_cerimonia date,
  local_cerimonia text,
  status         text not null default 'ativa', -- 'ativa' | 'concluida' | 'cancelada'
  observacoes    text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- Alunos
create table if not exists alunos (
  id                    uuid primary key default gen_random_uuid(),
  turma_id              uuid not null references turmas(id) on delete cascade,
  nome                  text not null,
  cpf                   text,
  rg                    text,
  email                 text,
  telefone              text,
  data_nascimento       date,
  endereco              text,
  cidade                text,
  estado                text,
  cep                   text,
  -- Responsável financeiro
  responsavel_nome      text,
  responsavel_cpf       text,
  responsavel_email     text,
  responsavel_telefone  text,
  -- Contrato
  valor_pacote          bigint not null default 0, -- centavos
  desconto              bigint not null default 0, -- centavos
  valor_final           bigint not null default 0, -- centavos (calculado)
  status                text not null default 'ativo', -- 'ativo' | 'inativo' | 'cancelado' | 'formado'
  observacoes           text,
  -- Asaas (cliente criado no gateway)
  asaas_customer_id     text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

-- Parcelas do plano de pagamento
create table if not exists aluno_parcelas (
  id                  uuid primary key default gen_random_uuid(),
  aluno_id            uuid not null references alunos(id) on delete cascade,
  numero              int not null,
  descricao           text,             -- ex: "Parcela 1/12", "Entrada", "Foto extra"
  tipo                text not null default 'mensalidade', -- 'mensalidade' | 'entrada' | 'acessoria'
  valor               bigint not null,  -- centavos
  data_vencimento     date not null,
  status              text not null default 'pendente', -- 'pendente' | 'pago' | 'vencido' | 'cancelado'
  data_pagamento      date,
  valor_pago          bigint,           -- centavos
  -- Asaas
  asaas_charge_id     text,
  asaas_boleto_url    text,
  asaas_boleto_barcode text,
  asaas_pix_qrcode    text,
  asaas_pix_payload   text,
  asaas_status        text,             -- status raw do Asaas
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

-- Índices
create index if not exists idx_turmas_escola_id on turmas(escola_id);
create index if not exists idx_alunos_turma_id on alunos(turma_id);
create index if not exists idx_alunos_status on alunos(status);
create index if not exists idx_aluno_parcelas_aluno_id on aluno_parcelas(aluno_id);
create index if not exists idx_aluno_parcelas_status on aluno_parcelas(status);
create index if not exists idx_aluno_parcelas_vencimento on aluno_parcelas(data_vencimento);
create index if not exists idx_aluno_parcelas_asaas on aluno_parcelas(asaas_charge_id);

-- RLS
alter table escolas enable row level security;
alter table turmas enable row level security;
alter table alunos enable row level security;
alter table aluno_parcelas enable row level security;

-- Policies (usuários autenticados têm acesso total — mesmo padrão do naSala)
create policy "autenticados_escolas" on escolas for all to authenticated using (true) with check (true);
create policy "autenticados_turmas" on turmas for all to authenticated using (true) with check (true);
create policy "autenticados_alunos" on alunos for all to authenticated using (true) with check (true);
create policy "autenticados_parcelas" on aluno_parcelas for all to authenticated using (true) with check (true);

-- Triggers updated_at
create or replace function update_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

create trigger trg_escolas_updated before update on escolas for each row execute function update_updated_at();
create trigger trg_turmas_updated before update on turmas for each row execute function update_updated_at();
create trigger trg_alunos_updated before update on alunos for each row execute function update_updated_at();
create trigger trg_parcelas_updated before update on aluno_parcelas for each row execute function update_updated_at();
