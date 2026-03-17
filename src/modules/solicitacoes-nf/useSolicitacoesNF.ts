import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { SolicitacaoNF, StatusSolicitacaoNF } from '@/types'

// ---------- Types ----------

export interface SolicitacaoNFInsert {
  cliente_id?: string
  projeto_id?: string
  bu_id: string
  empresa_id?: string
  descricao: string
  valor_total: number // centavos
  observacao?: string
  created_by?: string
}

export interface ParcelaInsert {
  numero: number
  valor: number // centavos
  data_vencimento: string
  observacao?: string
}

export interface SolicitacaoNFFilters {
  busca?: string
  status?: StatusSolicitacaoNF | 'todos'
  bu_id?: string
  page: number
  pageSize: number
}

interface ListResult {
  data: SolicitacaoNF[]
  count: number
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

const SOL_NF_SELECT = `
  *,
  clientes(razao_social),
  projetos(nome),
  business_units(nome),
  empresas(razao_social, cnpj)
`

// ---------- Fetch functions ----------

async function fetchSolicitacoes(filters: SolicitacaoNFFilters): Promise<ListResult> {
  const { busca, status, bu_id, page, pageSize } = filters
  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  let query = db
    .from('solicitacoes_nf')
    .select(SOL_NF_SELECT, { count: 'exact' })

  if (busca) {
    query = query.or(`descricao.ilike.%${busca}%`)
  }
  if (status && status !== 'todos') {
    query = query.eq('status', status)
  }
  if (bu_id) {
    query = query.eq('bu_id', bu_id)
  }

  query = query.order('created_at', { ascending: false }).range(from, to)

  const { data, error, count } = await query
  if (error) throw new Error(error.message)

  // Buscar nomes dos criadores separadamente (FK aponta pra auth.users, não public.users)
  const creatorIds = [...new Set((data || []).map((s: any) => s.created_by).filter(Boolean))]
  let creatorMap: Record<string, string> = {}
  if (creatorIds.length > 0) {
    const { data: users } = await db.from('users').select('id, nome').in('id', creatorIds)
    for (const u of users || []) {
      creatorMap[u.id] = u.nome
    }
  }

  const enriched = (data || []).map((s: any) => ({
    ...s,
    users: s.created_by && creatorMap[s.created_by] ? { nome: creatorMap[s.created_by] } : null,
  }))

  return { data: enriched as SolicitacaoNF[], count: count ?? 0 }
}

async function fetchSolicitacao(id: string): Promise<SolicitacaoNF> {
  const { data: sol, error } = await db
    .from('solicitacoes_nf')
    .select(SOL_NF_SELECT)
    .eq('id', id)
    .single()

  if (error) throw new Error(error.message)

  // Buscar nome do criador separadamente
  let creatorName: string | null = null
  if (sol.created_by) {
    const { data: usr } = await db.from('users').select('nome').eq('id', sol.created_by).single()
    if (usr) creatorName = usr.nome
  }

  const { data: parcelas, error: errP } = await db
    .from('solicitacoes_nf_parcelas')
    .select('*')
    .eq('solicitacao_nf_id', id)
    .order('numero')

  if (errP) throw new Error(errP.message)

  return {
    ...sol,
    users: creatorName ? { nome: creatorName } : null,
    parcelas: parcelas ?? [],
  } as SolicitacaoNF
}

async function createSolicitacao(input: { solicitacao: SolicitacaoNFInsert; parcelas: ParcelaInsert[] }) {
  const { solicitacao, parcelas } = input

  // 1. Criar a solicitação já com status 'pendente'
  const { data: sol, error } = await db
    .from('solicitacoes_nf')
    .insert(solicitacao)
    .select('id')
    .single()

  if (error) throw new Error(error.message)

  // 2. Inserir parcelas da solicitação
  const parcelasInsert = parcelas.map((p) => ({
    solicitacao_nf_id: sol.id,
    numero: p.numero,
    valor: p.valor,
    data_vencimento: p.data_vencimento,
    observacao: p.observacao || null,
  }))

  const { data: parcelasData, error: errP } = await db
    .from('solicitacoes_nf_parcelas')
    .insert(parcelasInsert)
    .select('id, numero, valor, data_vencimento, observacao')

  if (errP) throw new Error(errP.message)

  // 3. Criar Conta a Receber para cada parcela (fluxo direto, sem etapa de "processar")
  const parcelasCriadas = parcelasData || parcelasInsert
  for (let i = 0; i < parcelasCriadas.length; i++) {
    const parcela = parcelasCriadas[i]
    const crInsert = {
      cliente_id: solicitacao.cliente_id || null,
      projeto_id: solicitacao.projeto_id || null,
      bu_id: solicitacao.bu_id,
      empresa_id: solicitacao.empresa_id || null,
      tipo_receita: 'Servicos',
      descricao: solicitacao.descricao + (parcelas.length > 1 ? ` (Parcela ${i + 1}/${parcelas.length})` : ''),
      valor: parcela.valor,
      data_prevista: parcela.data_vencimento,
      nf_emitida: false,
      parcela_numero: i + 1,
      parcela_total: parcelas.length,
      observacao: parcela.observacao || null,
      created_by: solicitacao.created_by || null,
    }

    const { data: cr, error: errCR } = await db
      .from('contas_receber')
      .insert(crInsert)
      .select('id')
      .single()

    if (errCR) throw new Error(errCR.message)

    // Vincular CR à parcela da solicitação
    if (parcela.id) {
      await db
        .from('solicitacoes_nf_parcelas')
        .update({ conta_receber_id: cr.id })
        .eq('id', parcela.id)
    }
  }

  return sol
}

async function processarSolicitacao(input: { id: string; userId: string }) {
  const { id, userId } = input

  // Buscar solicitação com parcelas
  const { data: sol, error: errSol } = await db
    .from('solicitacoes_nf')
    .select('*, solicitacoes_nf_parcelas(*)')
    .eq('id', id)
    .single()

  if (errSol) throw new Error(errSol.message)
  if (sol.status !== 'pendente' && sol.status !== 'em_andamento') {
    throw new Error('Solicitação não está pendente')
  }

  const parcelas = sol.solicitacoes_nf_parcelas || []

  // Criar uma Conta a Receber para cada parcela
  for (const parcela of parcelas) {
    const crInsert = {
      cliente_id: sol.cliente_id || null,
      projeto_id: sol.projeto_id || null,
      bu_id: sol.bu_id,
      empresa_id: sol.empresa_id || null,
      tipo_receita: 'Servicos',
      descricao: sol.descricao + (parcelas.length > 1 ? ` (Parcela ${parcela.numero}/${parcelas.length})` : ''),
      valor: parcela.valor,
      data_prevista: parcela.data_vencimento,
      nf_emitida: false,
      parcela_numero: parcela.numero,
      parcela_total: parcelas.length,
      observacao: parcela.observacao || null,
      created_by: userId,
    }

    const { data: cr, error: errCR } = await db
      .from('contas_receber')
      .insert(crInsert)
      .select('id')
      .single()

    if (errCR) throw new Error(errCR.message)

    // Vincular CR à parcela
    const { error: errUp } = await db
      .from('solicitacoes_nf_parcelas')
      .update({ conta_receber_id: cr.id })
      .eq('id', parcela.id)

    if (errUp) throw new Error(errUp.message)
  }

  // Atualizar status da solicitação
  const { error: errFinal } = await db
    .from('solicitacoes_nf')
    .update({
      status: 'emitida',
      processado_por: userId,
      processado_em: new Date().toISOString(),
    })
    .eq('id', id)

  if (errFinal) throw new Error(errFinal.message)
}

async function rejeitarSolicitacao(input: { id: string; userId: string; motivo: string }) {
  const { id, userId, motivo } = input

  const { error } = await db
    .from('solicitacoes_nf')
    .update({
      status: 'rejeitada',
      motivo_rejeicao: motivo,
      processado_por: userId,
      processado_em: new Date().toISOString(),
    })
    .eq('id', id)

  if (error) throw new Error(error.message)
}

async function cancelarSolicitacao(id: string) {
  const { error } = await db
    .from('solicitacoes_nf')
    .update({ status: 'cancelada' })
    .eq('id', id)

  if (error) throw new Error(error.message)
}

// ---------- Hooks ----------

export function useSolicitacoesNF(filters: SolicitacaoNFFilters) {
  return useQuery({
    queryKey: ['solicitacoes-nf', filters],
    queryFn: () => fetchSolicitacoes(filters),
  })
}

export function useSolicitacaoNF(id: string | undefined) {
  return useQuery({
    queryKey: ['solicitacao-nf', id],
    queryFn: () => fetchSolicitacao(id!),
    enabled: !!id,
  })
}

export function useCreateSolicitacaoNF() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createSolicitacao,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['solicitacoes-nf'] })
      queryClient.invalidateQueries({ queryKey: ['contas-receber'] })
    },
  })
}

export function useProcessarSolicitacaoNF() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: processarSolicitacao,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['solicitacoes-nf'] })
      queryClient.invalidateQueries({ queryKey: ['solicitacao-nf'] })
      queryClient.invalidateQueries({ queryKey: ['contas-receber'] })
    },
  })
}

export function useRejeitarSolicitacaoNF() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: rejeitarSolicitacao,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['solicitacoes-nf'] })
      queryClient.invalidateQueries({ queryKey: ['solicitacao-nf'] })
    },
  })
}

export function useCancelarSolicitacaoNF() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: cancelarSolicitacao,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['solicitacoes-nf'] })
      queryClient.invalidateQueries({ queryKey: ['solicitacao-nf'] })
    },
  })
}

// ---------- Labels ----------

export const STATUS_SOL_LABELS: Record<StatusSolicitacaoNF, string> = {
  pendente: 'Pendente',
  em_andamento: 'Em Andamento',
  emitida: 'Emitida',
  rejeitada: 'Rejeitada',
  cancelada: 'Cancelada',
}

export const STATUS_SOL_VARIANT: Record<StatusSolicitacaoNF, 'warning' | 'secondary' | 'default' | 'success' | 'destructive'> = {
  pendente: 'warning',
  em_andamento: 'secondary',
  emitida: 'success',
  rejeitada: 'destructive',
  cancelada: 'default',
}
