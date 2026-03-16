import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { AuditLog, AuditAcao } from '@/types'

// ---------- Types ----------

export interface AuditLogFilters {
  tabela?: string
  user_id?: string
  dateFrom?: string
  dateTo?: string
  page: number
  pageSize: number
}

interface AuditLogListResult {
  data: AuditLog[]
  count: number
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

// ---------- Labels ----------

export const TABELA_LABELS: Record<string, string> = {
  contas_pagar: 'Contas a Pagar',
  contas_receber: 'Contas a Receber',
  projetos: 'Projetos',
  fornecedores: 'Fornecedores',
  aprovacoes: 'Aprovacoes',
}

export const ACAO_LABELS: Record<AuditAcao, string> = {
  INSERT: 'Criou',
  UPDATE: 'Alterou',
  DELETE: 'Excluiu',
}

export const ACAO_COLORS: Record<AuditAcao, 'success' | 'warning' | 'destructive'> = {
  INSERT: 'success',
  UPDATE: 'warning',
  DELETE: 'destructive',
}

// Campos monetários (em centavos) para formatar como BRL
const CAMPOS_MONETARIOS = new Set([
  'valor', 'valor_total', 'valor_original', 'valor_pago', 'valor_recebido',
  'valor_liquido', 'valor_bruto', 'saldo',
])

// Campos a ignorar no diff (metadados internos)
const CAMPOS_IGNORADOS = new Set([
  'id', 'created_at', 'updated_at', 'created_by',
])

export function isCampoMonetario(campo: string): boolean {
  return CAMPOS_MONETARIOS.has(campo)
}

export function isCampoIgnorado(campo: string): boolean {
  return CAMPOS_IGNORADOS.has(campo)
}

// Nomes amigáveis para campos comuns
export const CAMPO_LABELS: Record<string, string> = {
  descricao: 'Descricao',
  valor: 'Valor',
  valor_total: 'Valor Total',
  valor_original: 'Valor Original',
  valor_pago: 'Valor Pago',
  valor_recebido: 'Valor Recebido',
  status: 'Status',
  data_vencimento: 'Vencimento',
  data_prevista: 'Data Prevista',
  data_emissao: 'Data Emissao',
  data_pagamento: 'Data Pagamento',
  bu_id: 'BU',
  empresa_id: 'Empresa',
  cliente_id: 'Cliente',
  projeto_id: 'Projeto',
  fornecedor_id: 'Fornecedor',
  razao_social: 'Razao Social',
  nome: 'Nome',
  nome_fantasia: 'Nome Fantasia',
  cnpj: 'CNPJ',
  observacao: 'Observacao',
  forma_pagamento: 'Forma Pagamento',
  conta_bancaria_id: 'Conta Bancaria',
  tipo_receita: 'Tipo Receita',
  nf_emitida: 'NF Emitida',
  numero_nf: 'Numero NF',
  acao: 'Acao',
  nivel: 'Nivel',
  justificativa: 'Justificativa',
}

// ---------- Fetch ----------

async function fetchAuditLogs(filters: AuditLogFilters): Promise<AuditLogListResult> {
  const { tabela, user_id, dateFrom, dateTo, page, pageSize } = filters
  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  let query = db
    .from('audit_log')
    .select('*, users:user_id(nome, email)', { count: 'exact' })

  if (tabela) query = query.eq('tabela', tabela)
  if (user_id) query = query.eq('user_id', user_id)
  if (dateFrom) query = query.gte('created_at', `${dateFrom}T00:00:00`)
  if (dateTo) query = query.lte('created_at', `${dateTo}T23:59:59`)

  query = query.order('created_at', { ascending: false }).range(from, to)

  const { data, error, count } = await query
  if (error) throw new Error(error.message)
  return { data: (data ?? []) as AuditLog[], count: count ?? 0 }
}

async function fetchAuditUsers(): Promise<{ id: string; nome: string }[]> {
  const { data, error } = await db
    .from('audit_log')
    .select('user_id, users:user_id(nome)')
    .not('user_id', 'is', null)
    .limit(1000)

  if (error) throw new Error(error.message)

  // Deduplicate
  const map = new Map<string, string>()
  for (const row of (data ?? []) as { user_id: string; users: { nome: string } | null }[]) {
    if (row.user_id && row.users?.nome && !map.has(row.user_id)) {
      map.set(row.user_id, row.users.nome)
    }
  }

  return Array.from(map.entries())
    .map(([id, nome]) => ({ id, nome }))
    .sort((a, b) => a.nome.localeCompare(b.nome))
}

// ---------- Hooks ----------

export function useAuditLog(filters: AuditLogFilters) {
  return useQuery({
    queryKey: ['audit-log', filters],
    queryFn: () => fetchAuditLogs(filters),
  })
}

export function useAuditUsers() {
  return useQuery({
    queryKey: ['audit-users'],
    queryFn: fetchAuditUsers,
    staleTime: 5 * 60 * 1000,
  })
}

// ---------- Diff helpers ----------

export interface FieldChange {
  campo: string
  label: string
  anterior: unknown
  novo: unknown
  monetario: boolean
}

export function computeDiff(
  anterior: Record<string, unknown> | null,
  novo: Record<string, unknown> | null,
): FieldChange[] {
  if (!anterior && !novo) return []

  const changes: FieldChange[] = []
  const allKeys = new Set([
    ...Object.keys(anterior || {}),
    ...Object.keys(novo || {}),
  ])

  for (const key of allKeys) {
    if (isCampoIgnorado(key)) continue

    const oldVal = anterior?.[key]
    const newVal = novo?.[key]

    if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
      changes.push({
        campo: key,
        label: CAMPO_LABELS[key] || key,
        anterior: oldVal,
        novo: newVal,
        monetario: isCampoMonetario(key),
      })
    }
  }

  return changes
}
