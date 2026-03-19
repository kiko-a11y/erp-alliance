import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Operacao, OperacaoTarefa, StatusOperacao, StatusTarefaOperacao, QuadroOperacao, EquipeOperacao } from '@/types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

// ---------- Types ----------

export interface OperacaoInsert {
  nome: string
  cliente_id?: string | null
  bu_id?: string | null
  responsavel_id?: string | null
  projeto_id?: string | null
  escritorio?: string
  cliente_nome?: string
  projeto_nome?: string
  descricao_extra?: string
  status?: StatusOperacao
  grupo?: string
  data_deadline?: string | null
  data_evento?: string | null
  observacao?: string
  ordem?: number
  quadro?: QuadroOperacao
  equipe?: EquipeOperacao
  link_drive?: string
  briefing?: string
  briefing_arquivos?: Array<{ nome: string; url: string }>
  id_evento?: string
  data_apresentacao?: string | null
}

export interface TarefaInsert {
  operacao_id: string
  nome: string
  responsavel_id?: string | null
  status?: StatusTarefaOperacao
  data_prazo?: string | null
  observacao?: string
  grupo?: string
  ordem?: number
}

export interface OperacaoFilters {
  busca?: string
  status?: StatusOperacao | 'todos'
  statuses?: StatusOperacao[]
  responsavel_id?: string
  bu_id?: string
  grupo?: string
  quadro?: QuadroOperacao
  data_de?: string
  data_ate?: string
  page?: number
  pageSize?: number
}

interface OperacaoListResult {
  data: Operacao[]
  count: number
}

// ---------- Operacoes API ----------

// Supabase nao suporta join com auth.users diretamente via select,
// entao buscamos o responsavel_id e resolvemos os nomes separadamente
const OPERACAO_SELECT_SIMPLE = `
  *,
  clientes(razao_social, nome_fantasia),
  business_units(nome),
  operacao_tarefas(id, status)
`

async function fetchOperacoes(filters: OperacaoFilters): Promise<OperacaoListResult> {
  const { busca, status, statuses, responsavel_id, bu_id, grupo, quadro, data_de, data_ate, page = 1, pageSize = 50 } = filters

  let query = db
    .from('operacoes')
    .select(OPERACAO_SELECT_SIMPLE, { count: 'exact' })

  if (quadro) {
    query = query.eq('quadro', quadro)
  }

  if (busca) {
    query = query.or(
      `nome.ilike.%${busca}%,cliente_nome.ilike.%${busca}%,projeto_nome.ilike.%${busca}%`
    )
  }

  if (statuses && statuses.length > 0) {
    query = query.in('status', statuses)
  } else if (status && status !== 'todos') {
    query = query.eq('status', status)
  }

  if (responsavel_id) {
    query = query.eq('responsavel_id', responsavel_id)
  }

  if (bu_id) {
    query = query.eq('bu_id', bu_id)
  }

  if (grupo) {
    query = query.eq('grupo', grupo)
  }

  if (data_de) {
    query = query.gte('data_deadline', data_de)
  }

  if (data_ate) {
    query = query.lte('data_deadline', data_ate)
  }

  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  query = query.order('ordem', { ascending: true }).order('data_deadline', { ascending: true, nullsFirst: false }).range(from, to)

  const { data, error, count } = await query

  if (error) throw new Error(error.message)

  // Enrich with task counts
  const enriched = (data ?? []).map((op: any) => {
    const tarefas = op.operacao_tarefas || []
    return {
      ...op,
      tarefas_count: tarefas.length,
      tarefas_feitas: tarefas.filter((t: any) => t.status === 'feito').length,
    }
  }) as Operacao[]

  return { data: enriched, count: count ?? 0 }
}

async function fetchOperacao(id: string): Promise<Operacao> {
  const { data, error } = await db
    .from('operacoes')
    .select(`
      *,
      clientes(razao_social, nome_fantasia),
      business_units(nome),
      operacao_tarefas(*, responsavel:auth_users_view(raw_user_meta_data))
    `)
    .eq('id', id)
    .single()

  // Fallback: se o join com view falhar, busca sem join de responsavel nas tarefas
  if (error) {
    const { data: data2, error: error2 } = await db
      .from('operacoes')
      .select(`
        *,
        clientes(razao_social, nome_fantasia),
        business_units(nome),
        operacao_tarefas(*)
      `)
      .eq('id', id)
      .single()

    if (error2) throw new Error(error2.message)

    const tarefas = (data2 as any).operacao_tarefas || []
    return {
      ...data2,
      tarefas_count: tarefas.length,
      tarefas_feitas: tarefas.filter((t: any) => t.status === 'feito').length,
    } as Operacao
  }

  const tarefas = (data as any).operacao_tarefas || []
  return {
    ...data,
    tarefas_count: tarefas.length,
    tarefas_feitas: tarefas.filter((t: any) => t.status === 'feito').length,
  } as Operacao
}

async function createOperacao(input: OperacaoInsert): Promise<Operacao> {
  const { data, error } = await db
    .from('operacoes')
    .insert(input)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as Operacao
}

async function updateOperacao(id: string, input: Partial<OperacaoInsert>): Promise<Operacao> {
  const { data, error } = await db
    .from('operacoes')
    .update(input)
    .eq('id', id)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as Operacao
}

async function deleteOperacao(id: string): Promise<void> {
  const { error } = await db
    .from('operacoes')
    .delete()
    .eq('id', id)

  if (error) throw new Error(error.message)
}

// ---------- Tarefas API ----------

async function fetchTarefas(operacaoId: string): Promise<OperacaoTarefa[]> {
  const { data, error } = await db
    .from('operacao_tarefas')
    .select('*')
    .eq('operacao_id', operacaoId)
    .order('ordem', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []) as OperacaoTarefa[]
}

async function createTarefa(input: TarefaInsert): Promise<OperacaoTarefa> {
  const { data, error } = await db
    .from('operacao_tarefas')
    .insert(input)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as OperacaoTarefa
}

async function updateTarefa(id: string, input: Partial<TarefaInsert>): Promise<OperacaoTarefa> {
  const { data, error } = await db
    .from('operacao_tarefas')
    .update(input)
    .eq('id', id)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as OperacaoTarefa
}

async function deleteTarefa(id: string): Promise<void> {
  const { error } = await db
    .from('operacao_tarefas')
    .delete()
    .eq('id', id)

  if (error) throw new Error(error.message)
}

// ---------- Team members ----------

async function fetchTeamMembers(): Promise<{ id: string; nome: string }[]> {
  const { data, error } = await db
    .from('users')
    .select('id, nome, role')
    .neq('role', 'convidado')
    .order('nome')

  if (error) throw new Error(error.message)
  return (data ?? []).map((u: any) => ({ id: u.id, nome: u.nome || 'Sem nome' }))
}

// ---------- Stats ----------

async function fetchOperacoesStats(quadro?: QuadroOperacao): Promise<Record<string, number>> {
  let query = db.from('operacoes').select('status, data_deadline, data_evento, quadro')
  if (quadro) query = query.eq('quadro', quadro)

  const { data, error } = await query
  if (error) throw new Error(error.message)

  const rows = (data ?? []) as { status: string; data_deadline: string | null; data_evento: string | null; quadro: string }[]
  const today = new Date().toISOString().split('T')[0]

  const stats: Record<string, number> = { total: rows.length, atrasados: 0 }

  for (const r of rows) {
    stats[r.status] = (stats[r.status] || 0) + 1
    const deadline = r.data_deadline || r.data_evento
    const finished = ['concluido', 'cancelado', 'entregue'].includes(r.status)
    if (deadline && deadline < today && !finished) {
      stats.atrasados++
    }
  }

  return stats
}

// ---------- Hooks ----------

export function useOperacoes(filters: OperacaoFilters) {
  return useQuery({
    queryKey: ['operacoes', filters],
    queryFn: () => fetchOperacoes(filters),
  })
}

export function useOperacao(id: string | undefined) {
  return useQuery({
    queryKey: ['operacao', id],
    queryFn: () => fetchOperacao(id!),
    enabled: !!id,
  })
}

export function useCreateOperacao() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: createOperacao,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['operacoes'] })
      qc.invalidateQueries({ queryKey: ['operacoes-stats'] })
    },
  })
}

export function useUpdateOperacao() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...data }: Partial<OperacaoInsert> & { id: string }) =>
      updateOperacao(id, data),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['operacoes'] })
      qc.invalidateQueries({ queryKey: ['operacao', vars.id] })
      qc.invalidateQueries({ queryKey: ['operacoes-stats'] })
    },
  })
}

export function useDeleteOperacao() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: deleteOperacao,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['operacoes'] })
      qc.invalidateQueries({ queryKey: ['operacoes-stats'] })
    },
  })
}

export function useOperacaoTarefas(operacaoId: string | undefined) {
  return useQuery({
    queryKey: ['operacao-tarefas', operacaoId],
    queryFn: () => fetchTarefas(operacaoId!),
    enabled: !!operacaoId,
  })
}

export function useCreateTarefa() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: createTarefa,
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['operacao-tarefas', vars.operacao_id] })
      qc.invalidateQueries({ queryKey: ['operacao', vars.operacao_id] })
      qc.invalidateQueries({ queryKey: ['operacoes'] })
    },
  })
}

export function useUpdateTarefa() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, operacao_id, ...data }: Partial<TarefaInsert> & { id: string; operacao_id: string }) =>
      updateTarefa(id, data),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['operacao-tarefas', vars.operacao_id] })
      qc.invalidateQueries({ queryKey: ['operacao', vars.operacao_id] })
      qc.invalidateQueries({ queryKey: ['operacoes'] })
    },
  })
}

export function useDeleteTarefa() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, operacao_id: _operacao_id }: { id: string; operacao_id: string }) =>
      deleteTarefa(id),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['operacao-tarefas', vars.operacao_id] })
      qc.invalidateQueries({ queryKey: ['operacao', vars.operacao_id] })
      qc.invalidateQueries({ queryKey: ['operacoes'] })
    },
  })
}

export function useTeamMembers() {
  return useQuery({
    queryKey: ['team-members'],
    queryFn: fetchTeamMembers,
    staleTime: 5 * 60 * 1000,
  })
}

export function useOperacoesStats(quadro?: QuadroOperacao) {
  return useQuery({
    queryKey: ['operacoes-stats', quadro],
    queryFn: () => fetchOperacoesStats(quadro),
  })
}

// ---------- Direct insert for bulk import ----------

export async function createOperacaoDirect(input: OperacaoInsert): Promise<Operacao> {
  const { data, error } = await db
    .from('operacoes')
    .insert(input)
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data as Operacao
}

export async function createTarefaDirect(input: TarefaInsert): Promise<OperacaoTarefa> {
  const { data, error } = await db
    .from('operacao_tarefas')
    .insert(input)
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data as OperacaoTarefa
}
