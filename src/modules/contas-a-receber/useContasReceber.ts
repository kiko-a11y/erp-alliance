import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { ContaReceber, Recebimento, StatusContaReceber, FormaRecebimento } from '@/types'

// ---------- Types ----------

export interface ContaReceberInsert {
  empresa_id?: string
  cliente_id?: string
  projeto_id?: string
  bu_id: string
  tipo_lancamento?: string
  plano_contas_admin_id?: string
  tipo_receita: string
  descricao: string
  valor: number // centavos
  data_prevista: string
  nf_emitida?: boolean
  numero_nf?: string
  parcela_numero?: number
  parcela_total?: number
  forma_recebimento?: FormaRecebimento
  observacao?: string
  // Retenções tributárias
  iss_retido?: boolean
  iss_valor?: number
  irrf_retido?: boolean
  irrf_valor?: number
  pis_retido?: boolean
  pis_valor?: number
  cofins_retido?: boolean
  cofins_valor?: number
  csll_retido?: boolean
  csll_valor?: number
  created_by?: string
}

export interface ContaReceberFilters {
  busca?: string
  status?: StatusContaReceber | 'todos' | 'inadimplente'
  bu_id?: string
  projeto_id?: string
  cliente_id?: string
  page: number
  pageSize: number
}

interface ContaReceberListResult {
  data: ContaReceber[]
  count: number
}

export interface RecebimentoInsert {
  conta_receber_id: string
  valor: number // centavos
  data_recebimento: string
  forma: FormaRecebimento
  conta_bancaria_id?: string
  comprovante_url?: string
  observacao?: string
  created_by?: string
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Database type is placeholder until generated via Supabase CLI
const db = supabase as any

const CONTAS_RECEBER_SELECT = `
  *,
  empresas(razao_social, cnpj),
  clientes(razao_social),
  projetos(nome),
  business_units(nome)
`

// ---------- API functions ----------

async function fetchContasReceber(filters: ContaReceberFilters): Promise<ContaReceberListResult> {
  const { busca, status, bu_id, projeto_id, cliente_id, page, pageSize } = filters

  let query = db
    .from('contas_receber')
    .select(CONTAS_RECEBER_SELECT, { count: 'exact' })

  if (busca) {
    query = query.or(
      `descricao.ilike.%${busca}%,numero_nf.ilike.%${busca}%`
    )
  }

  if (status && status !== 'todos') {
    if (status === 'inadimplente') {
      // Inadimplente = vencido e nao recebido/conciliado
      const hoje = new Date().toISOString().split('T')[0]
      query = query
        .in('status', ['a_faturar', 'faturado', 'a_receber'])
        .lt('data_prevista', hoje)
    } else {
      query = query.eq('status', status)
    }
  }

  if (bu_id) {
    query = query.eq('bu_id', bu_id)
  }

  if (projeto_id) {
    query = query.eq('projeto_id', projeto_id)
  }

  if (cliente_id) {
    query = query.eq('cliente_id', cliente_id)
  }

  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  query = query.order('data_prevista', { ascending: true }).range(from, to)

  const { data, error, count } = await query

  if (error) throw new Error(error.message)

  return {
    data: (data ?? []) as ContaReceber[],
    count: count ?? 0,
  }
}

async function fetchContaReceber(id: string): Promise<ContaReceber> {
  const { data, error } = await db
    .from('contas_receber')
    .select(CONTAS_RECEBER_SELECT)
    .eq('id', id)
    .single()

  if (error) throw new Error(error.message)
  return data as ContaReceber
}

async function createContaReceber(input: ContaReceberInsert): Promise<ContaReceber> {
  const { data, error } = await db
    .from('contas_receber')
    .insert(input)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as ContaReceber
}

export async function createContasReceberBatch(inputs: ContaReceberInsert[]): Promise<ContaReceber[]> {
  const { data, error } = await db
    .from('contas_receber')
    .insert(inputs)
    .select()

  if (error) throw new Error(error.message)
  return (data ?? []) as ContaReceber[]
}

async function updateContaReceber(id: string, input: Partial<ContaReceberInsert>): Promise<ContaReceber> {
  const { data, error } = await db
    .from('contas_receber')
    .update(input)
    .eq('id', id)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as ContaReceber
}

// ---------- Recebimentos ----------

async function fetchRecebimentos(contaReceberId: string): Promise<Recebimento[]> {
  const { data, error } = await db
    .from('recebimentos')
    .select('*')
    .eq('conta_receber_id', contaReceberId)
    .order('data_recebimento', { ascending: true })

  if (error) throw new Error(error.message)

  const rows = (data ?? []) as any[]

  // Buscar nomes de users e contas bancárias separadamente
  const userIds = [...new Set(rows.map((r) => r.created_by).filter(Boolean))]
  const cbIds = [...new Set(rows.map((r) => r.conta_bancaria_id).filter(Boolean))]

  let usersMap: Record<string, string> = {}
  let cbMap: Record<string, { nome: string; banco_nome: string }> = {}

  if (userIds.length > 0) {
    const { data: usersData } = await db
      .from('users')
      .select('id, nome')
      .in('id', userIds)
    for (const u of (usersData || [])) {
      usersMap[u.id] = u.nome
    }
  }

  if (cbIds.length > 0) {
    const { data: cbData } = await db
      .from('contas_bancarias')
      .select('id, nome, banco_nome')
      .in('id', cbIds)
    for (const cb of (cbData || [])) {
      cbMap[cb.id] = { nome: cb.nome, banco_nome: cb.banco_nome }
    }
  }

  return rows.map((r) => ({
    ...r,
    users: r.created_by ? { nome: usersMap[r.created_by] || null } : null,
    contas_bancarias: r.conta_bancaria_id ? cbMap[r.conta_bancaria_id] || null : null,
  })) as Recebimento[]
}

async function registrarRecebimento(input: RecebimentoInsert): Promise<Recebimento> {
  const { data, error } = await db
    .from('recebimentos')
    .insert(input)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as Recebimento
}

// ---------- Upload comprovante ----------

async function uploadComprovante(contaReceberId: string, file: File): Promise<string> {
  const ext = file.name.split('.').pop() || 'pdf'
  const path = `recebimentos/${contaReceberId}/${Date.now()}.${ext}`

  const { error: uploadError } = await supabase.storage
    .from('notas-fiscais')
    .upload(path, file, { upsert: true })

  if (uploadError) throw new Error(uploadError.message)

  return path
}

export async function getComprovanteUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from('notas-fiscais')
    .createSignedUrl(path, 3600)

  if (error) throw new Error(error.message)
  return data.signedUrl
}

// ---------- Notas Fiscais ----------

export async function insertNotaFiscal(input: {
  chave_acesso?: string
  emitente_cnpj?: string
  emitente_razao?: string
  destinatario_cnpj?: string
  valor?: number
  data_emissao?: string
  conta_receber_id: string
}): Promise<void> {
  const { error } = await db
    .from('notas_fiscais')
    .insert(input)

  if (error) throw new Error(error.message)
}

// ---------- Totais ----------

async function fetchContasReceberTotais(filters: Omit<ContaReceberFilters, 'page' | 'pageSize'>): Promise<{
  totalValor: number
  totalRecebido: number
  totalInadimplente: number
  quantidade: number
}> {
  const { busca, status, bu_id, projeto_id, cliente_id } = filters

  let query = db
    .from('contas_receber')
    .select('valor, valor_recebido, status, data_prevista')

  if (busca) {
    query = query.or(
      `descricao.ilike.%${busca}%,numero_nf.ilike.%${busca}%`
    )
  }

  // Para totais, nao filtramos por status inadimplente — calculamos separado
  if (status && status !== 'todos' && status !== 'inadimplente') {
    query = query.eq('status', status)
  }

  if (bu_id) query = query.eq('bu_id', bu_id)
  if (projeto_id) query = query.eq('projeto_id', projeto_id)
  if (cliente_id) query = query.eq('cliente_id', cliente_id)

  const { data, error } = await query

  if (error) throw new Error(error.message)

  const items = (data ?? []) as Array<{
    valor: number
    valor_recebido: number
    status: string
    data_prevista: string
  }>

  const hoje = new Date().toISOString().split('T')[0]
  let totalValor = 0
  let totalRecebido = 0
  let totalInadimplente = 0

  for (const item of items) {
    totalValor += item.valor || 0
    totalRecebido += item.valor_recebido || 0

    const vencido = item.data_prevista && item.data_prevista < hoje
    const naoRecebido = !['recebido', 'conciliado'].includes(item.status)
    if (vencido && naoRecebido) {
      totalInadimplente += (item.valor || 0) - (item.valor_recebido || 0)
    }
  }

  return {
    totalValor,
    totalRecebido,
    totalInadimplente,
    quantidade: items.length,
  }
}

// ---------- Dados de referencia ----------

async function fetchClientesSelect(): Promise<Array<{ id: string; razao_social: string }>> {
  const { data, error } = await db
    .from('clientes')
    .select('id, razao_social')
    .eq('ativo', true)
    .order('razao_social', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []) as Array<{ id: string; razao_social: string }>
}

async function fetchReceitaTipos(projetoId: string): Promise<Array<{ tipo_receita: string }>> {
  const { data, error } = await db
    .from('projeto_receitas')
    .select('tipo_receita')
    .eq('projeto_id', projetoId)

  if (error) throw new Error(error.message)
  return (data ?? []) as Array<{ tipo_receita: string }>
}

// ---------- Export ----------

export async function fetchContasReceberForExport(
  filters: Omit<ContaReceberFilters, 'page' | 'pageSize'>
): Promise<ContaReceber[]> {
  const { busca, status, bu_id, projeto_id, cliente_id } = filters

  let query = db
    .from('contas_receber')
    .select(CONTAS_RECEBER_SELECT)

  if (busca) {
    query = query.or(
      `descricao.ilike.%${busca}%,numero_nf.ilike.%${busca}%`
    )
  }

  if (status && status !== 'todos') {
    if (status === 'inadimplente') {
      const hoje = new Date().toISOString().split('T')[0]
      query = query
        .in('status', ['a_faturar', 'faturado', 'a_receber'])
        .lt('data_prevista', hoje)
    } else {
      query = query.eq('status', status)
    }
  }

  if (bu_id) query = query.eq('bu_id', bu_id)
  if (projeto_id) query = query.eq('projeto_id', projeto_id)
  if (cliente_id) query = query.eq('cliente_id', cliente_id)

  query = query.order('data_prevista', { ascending: true }).limit(5000)

  const { data, error } = await query

  if (error) throw new Error(error.message)
  return (data ?? []) as ContaReceber[]
}

// ---------- Hooks ----------

export function useContasReceber(filters: ContaReceberFilters) {
  return useQuery({
    queryKey: ['contas-receber', filters],
    queryFn: () => fetchContasReceber(filters),
  })
}

export function useContaReceber(id: string | undefined) {
  return useQuery({
    queryKey: ['conta-receber', id],
    queryFn: () => fetchContaReceber(id!),
    enabled: !!id,
  })
}

export function useCreateContaReceber() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createContaReceber,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contas-receber'] })
    },
  })
}

export function useCreateContasReceberBatch() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createContasReceberBatch,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contas-receber'] })
    },
  })
}

export function useUpdateContaReceber() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, ...data }: Partial<ContaReceberInsert> & { id: string }) =>
      updateContaReceber(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['contas-receber'] })
      queryClient.invalidateQueries({ queryKey: ['conta-receber', variables.id] })
    },
  })
}

export function useDeleteContaReceber() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      // Desvincular extrato_lancamentos
      await (supabase as any).from('extrato_lancamentos').update({ conta_receber_id: null }).eq('conta_receber_id', id)
      // Deletar recebimentos vinculados primeiro
      const { error: errRec } = await (supabase as any).from('recebimentos').delete().eq('conta_receber_id', id)
      if (errRec) throw new Error(`Erro ao deletar recebimentos: ${errRec.message}`)
      // Deletar a conta
      const { error } = await (supabase as any).from('contas_receber').delete().eq('id', id)
      if (error) throw new Error(error.message)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contas-receber'] })
      queryClient.invalidateQueries({ queryKey: ['contas-receber-totais'] })
    },
    onError: (err) => {
      alert(`Erro ao excluir: ${err instanceof Error ? err.message : 'Erro desconhecido'}`)
    },
  })
}

export function useRecebimentos(contaReceberId: string | undefined) {
  return useQuery({
    queryKey: ['recebimentos', contaReceberId],
    queryFn: () => fetchRecebimentos(contaReceberId!),
    enabled: !!contaReceberId,
  })
}

export function useRegistrarRecebimento() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: registrarRecebimento,
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['recebimentos', variables.conta_receber_id] })
      queryClient.invalidateQueries({ queryKey: ['conta-receber', variables.conta_receber_id] })
      queryClient.invalidateQueries({ queryKey: ['contas-receber'] })
    },
  })
}

export function useUploadComprovante() {
  return useMutation({
    mutationFn: ({ contaReceberId, file }: { contaReceberId: string; file: File }) =>
      uploadComprovante(contaReceberId, file),
  })
}

export function useContasReceberTotais(filters: Omit<ContaReceberFilters, 'page' | 'pageSize'>) {
  return useQuery({
    queryKey: ['contas-receber-totais', filters],
    queryFn: () => fetchContasReceberTotais(filters),
  })
}

export function useClientesSelect() {
  return useQuery({
    queryKey: ['clientes-select'],
    queryFn: fetchClientesSelect,
    staleTime: 5 * 60 * 1000,
  })
}

export function useReceitaTipos(projetoId: string | undefined) {
  return useQuery({
    queryKey: ['receita-tipos', projetoId],
    queryFn: () => fetchReceitaTipos(projetoId!),
    enabled: !!projetoId,
  })
}

// ---------- Totais por BU ----------

export interface TotaisReceberPorBU {
  totalGeral: number
  totalRecebido: number
  totalInadimplente: number
  quantidade: number
  porBU: Array<{
    buId: string
    buNome: string
    total: number
    recebido: number
    inadimplente: number
    count: number
  }>
}

export function useTotaisReceberPorBU(filters: Omit<ContaReceberFilters, 'page' | 'pageSize'>) {
  return useQuery({
    queryKey: ['contas-receber-totais-bu', filters],
    queryFn: async (): Promise<TotaisReceberPorBU> => {
      const { busca, status, bu_id, projeto_id, cliente_id } = filters

      let query = db
        .from('contas_receber')
        .select('valor, valor_recebido, status, data_prevista, bu_id, business_units(nome)')

      if (busca) {
        query = query.or(`descricao.ilike.%${busca}%,numero_nf.ilike.%${busca}%`)
      }

      if (status && status !== 'todos' && status !== 'inadimplente') {
        query = query.eq('status', status)
      }

      if (bu_id) query = query.eq('bu_id', bu_id)
      if (projeto_id) query = query.eq('projeto_id', projeto_id)
      if (cliente_id) query = query.eq('cliente_id', cliente_id)

      const { data, error } = await query
      if (error) throw new Error(error.message)

      const items = (data ?? []) as any[]
      const hoje = new Date().toISOString().split('T')[0]
      let totalGeral = 0
      let totalRecebido = 0
      let totalInadimplente = 0

      const buMap = new Map<string, {
        buNome: string; total: number; recebido: number; inadimplente: number; count: number
      }>()

      for (const item of items) {
        const valor = item.valor || 0
        const recebido = item.valor_recebido || 0
        totalGeral += valor
        totalRecebido += recebido

        const vencido = item.data_prevista && item.data_prevista < hoje
        const naoRecebido = !['recebido', 'conciliado'].includes(item.status)
        const inadimplente = vencido && naoRecebido ? valor - recebido : 0
        totalInadimplente += inadimplente

        const buId = item.bu_id || '_sem_bu'
        const buNome = item.business_units?.nome || 'Sem BU'
        const entry = buMap.get(buId) || { buNome, total: 0, recebido: 0, inadimplente: 0, count: 0 }
        entry.total += valor
        entry.recebido += recebido
        entry.inadimplente += inadimplente
        entry.count++
        buMap.set(buId, entry)
      }

      return {
        totalGeral,
        totalRecebido,
        totalInadimplente,
        quantidade: items.length,
        porBU: Array.from(buMap.entries())
          .map(([buId, v]) => ({ buId, ...v }))
          .sort((a, b) => b.total - a.total),
      }
    },
  })
}

// ---------- Constantes ----------

export const STATUS_CR_LABELS: Record<string, string> = {
  a_faturar: 'A Faturar',
  faturado: 'Faturado',
  a_receber: 'A Receber',
  recebido: 'Recebido',
  conciliado: 'Conciliado',
}

export const STATUS_CR_VARIANT: Record<string, 'warning' | 'secondary' | 'default' | 'success' | 'destructive'> = {
  a_faturar: 'secondary',
  faturado: 'warning',
  a_receber: 'default',
  recebido: 'success',
  conciliado: 'success',
}

export const FORMA_RECEBIMENTO_LABELS: Record<string, string> = {
  boleto: 'Boleto',
  ted: 'TED',
  pix: 'PIX',
  cartao: 'Cartao',
  deposito: 'Deposito',
  outro: 'Outro',
}
