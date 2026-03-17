import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

// ---------- Types ----------

export interface DespesaRecorrenteInsert {
  nome: string
  tipo: 'fixa' | 'fixa_variavel' | 'variavel'
  plano_contas_admin_id: string
  bu_id: string
  fornecedor_id?: string
  empresa_id?: string
  valor_base: number
  dia_vencimento?: number
  forma_pagamento: string
  frequencia: string
  observacoes?: string
  created_by: string
  rateio_bus?: Record<string, number> | null // { bu_id: percentual } — soma = 100
}

export interface DespesaRecorrenteFilters {
  busca?: string
  bu_id?: string
  ativa?: boolean
  page: number
  pageSize: number
}

interface DespesaRecorrenteListResult {
  data: any[]
  count: number
}

interface GerarLancamentosInput {
  competencia: string
  itens: Array<{
    despesa_recorrente_id: string
    valor: number
    incluir: boolean
  }>
  userId: string
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Database type is placeholder until generated via Supabase CLI
const db = supabase as any

const DESPESA_RECORRENTE_SELECT = `
  *,
  plano_contas_admin(codigo, nome),
  business_units(nome),
  fornecedores(razao_social),
  empresas(razao_social)
`

// ---------- API functions ----------

async function fetchDespesasRecorrentes(filters: DespesaRecorrenteFilters): Promise<DespesaRecorrenteListResult> {
  const { busca, bu_id, ativa, page, pageSize } = filters

  let query = db
    .from('despesas_recorrentes')
    .select(DESPESA_RECORRENTE_SELECT, { count: 'exact' })

  if (busca) {
    query = query.or(
      `nome.ilike.%${busca}%,observacoes.ilike.%${busca}%`
    )
  }

  if (bu_id) {
    query = query.eq('bu_id', bu_id)
  }

  if (ativa !== undefined) {
    query = query.eq('ativa', ativa)
  }

  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  query = query.order('nome', { ascending: true }).range(from, to)

  const { data, error, count } = await query

  if (error) throw new Error(error.message)

  return {
    data: (data ?? []) as any[],
    count: count ?? 0,
  }
}

async function fetchDespesaRecorrente(id: string) {
  const { data, error } = await db
    .from('despesas_recorrentes')
    .select(DESPESA_RECORRENTE_SELECT)
    .eq('id', id)
    .single()

  if (error) throw new Error(error.message)
  return data
}

async function createDespesaRecorrente(input: DespesaRecorrenteInsert) {
  const { data, error } = await db
    .from('despesas_recorrentes')
    .insert(input)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

async function updateDespesaRecorrente(id: string, input: Partial<DespesaRecorrenteInsert & { ativa: boolean }>) {
  const { data, error } = await db
    .from('despesas_recorrentes')
    .update(input)
    .eq('id', id)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

async function deleteDespesaRecorrente(id: string): Promise<void> {
  const { error } = await db
    .from('despesas_recorrentes')
    .delete()
    .eq('id', id)

  if (error) throw new Error(error.message)
}

async function fetchGeracoesMensais() {
  const { data, error } = await db
    .from('geracao_mensal')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) throw new Error(error.message)
  return (data ?? []) as any[]
}

async function fetchDespesasRecorrentesAtivas(buId?: string) {
  let query = db
    .from('despesas_recorrentes')
    .select(DESPESA_RECORRENTE_SELECT)
    .eq('ativa', true)
    .order('nome', { ascending: true })

  if (buId) {
    query = query.eq('bu_id', buId)
  }

  const { data, error } = await query

  if (error) throw new Error(error.message)
  return (data ?? []) as any[]
}

async function gerarLancamentosMes(input: GerarLancamentosInput): Promise<void> {
  const { competencia, itens, userId } = input

  const { data: existing, error: checkError } = await db
    .from('geracao_mensal')
    .select('id')
    .eq('competencia', competencia)
    .maybeSingle()

  if (checkError) throw new Error(checkError.message)
  if (existing) throw new Error(`Lancamentos ja gerados para a competencia ${competencia}`)

  const itensIncluidos = itens.filter((i) => i.incluir)

  if (itensIncluidos.length === 0) {
    throw new Error('Nenhum item selecionado para geracao')
  }

  const despesaIds = itensIncluidos.map((i) => i.despesa_recorrente_id)

  const { data: despesas, error: despError } = await db
    .from('despesas_recorrentes')
    .select('id, nome, plano_contas_admin_id, bu_id, fornecedor_id, empresa_id, forma_pagamento, dia_vencimento, rateio_bus')
    .in('id', despesaIds)

  if (despError) throw new Error(despError.message)

  // Buscar fornecedor interno como fallback para despesas sem fornecedor
  const { data: fornecedorInterno, error: fornError } = await db
    .from('fornecedores')
    .select('id')
    .eq('is_interno', true)
    .limit(1)
    .single()

  if (fornError || !fornecedorInterno) throw new Error('Fornecedor interno nao encontrado. Cadastre um fornecedor com is_interno=true.')

  const despesaMap = new Map<string, any>()
  for (const d of despesas ?? []) {
    despesaMap.set(d.id, d)
  }

  const [ano, mes] = competencia.split('-').map(Number)
  const contasPagarInserts: any[] = []
  // Mapa para rastrear quais inserts pertencem a qual item (para geracao_mensal_itens)
  const insertItemMap: Array<{ despesa_recorrente_id: string; valor: number }> = []

  for (const item of itensIncluidos) {
    const despesa = despesaMap.get(item.despesa_recorrente_id)
    if (!despesa) continue

    const dia = despesa.dia_vencimento || 1
    const lastDay = new Date(ano, mes, 0).getDate()
    const diaReal = Math.min(dia, lastDay)
    const dataVencimento = `${ano}-${String(mes).padStart(2, '0')}-${String(diaReal).padStart(2, '0')}`

    const rateio = despesa.rateio_bus as Record<string, number> | null

    if (rateio && Object.keys(rateio).length > 0) {
      // Despesa com rateio: criar uma conta a pagar por BU
      const entries = Object.entries(rateio)
      for (const [buId, percentual] of entries) {
        const valorRateado = Math.round(item.valor * percentual / 100)
        if (valorRateado <= 0) continue

        contasPagarInserts.push({
          descricao: `${despesa.nome} (Rateio ${percentual}%)`,
          valor: valorRateado,
          plano_contas_admin_id: despesa.plano_contas_admin_id,
          bu_id: buId,
          fornecedor_id: despesa.fornecedor_id || fornecedorInterno.id,
          empresa_id: despesa.empresa_id || null,
          forma_pagamento: despesa.forma_pagamento,
          data_vencimento: dataVencimento,
          data_pagamento_desejada: dataVencimento,
          status: 'pendente',
          origem: 'recorrente',
          created_by: userId,
          quantidade: 1,
          valor_unitario: valorRateado,
        })
        insertItemMap.push({ despesa_recorrente_id: item.despesa_recorrente_id, valor: valorRateado })
      }
    } else {
      // Despesa sem rateio: 100% na BU cadastrada
      contasPagarInserts.push({
        descricao: despesa.nome,
        valor: item.valor,
        plano_contas_admin_id: despesa.plano_contas_admin_id,
        bu_id: despesa.bu_id,
        fornecedor_id: despesa.fornecedor_id || fornecedorInterno.id,
        empresa_id: despesa.empresa_id || null,
        forma_pagamento: despesa.forma_pagamento,
        data_vencimento: dataVencimento,
        data_pagamento_desejada: dataVencimento,
        status: 'pendente',
        origem: 'recorrente',
        created_by: userId,
        quantidade: 1,
        valor_unitario: item.valor,
      })
      insertItemMap.push({ despesa_recorrente_id: item.despesa_recorrente_id, valor: item.valor })
    }
  }

  const { data: contasCriadas, error: insertError } = await db
    .from('contas_pagar')
    .insert(contasPagarInserts)
    .select('id')

  if (insertError) throw new Error(insertError.message)

  const valorTotal = contasPagarInserts.reduce((sum: number, i: any) => sum + i.valor, 0)

  const { data: geracao, error: geracaoError } = await db
    .from('geracao_mensal')
    .insert({
      competencia,
      gerado_por: userId,
      total_lancamentos: contasPagarInserts.length,
      valor_total: valorTotal,
    })
    .select('id')
    .single()

  if (geracaoError) throw new Error(geracaoError.message)

  const contasCriadasArr = contasCriadas as any[] ?? []
  const geracaoItens = insertItemMap.map((item, index) => ({
    geracao_id: geracao.id,
    despesa_recorrente_id: item.despesa_recorrente_id,
    conta_pagar_id: contasCriadasArr[index]?.id || null,
    valor_original: item.valor,
    valor_ajustado: item.valor,
  }))

  const { error: itensError } = await db
    .from('geracao_mensal_itens')
    .insert(geracaoItens)

  if (itensError) throw new Error(itensError.message)
}

// ---------- Hooks ----------

export function useDespesasRecorrentes(filters: DespesaRecorrenteFilters) {
  return useQuery({
    queryKey: ['despesas-recorrentes', filters],
    queryFn: () => fetchDespesasRecorrentes(filters),
  })
}

export function useDespesaRecorrente(id: string | undefined) {
  return useQuery({
    queryKey: ['despesa-recorrente', id],
    queryFn: () => fetchDespesaRecorrente(id!),
    enabled: !!id,
  })
}

export function useCreateDespesaRecorrente() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createDespesaRecorrente,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['despesas-recorrentes'] })
      queryClient.invalidateQueries({ queryKey: ['despesas-recorrentes-ativas'] })
    },
  })
}

export function useUpdateDespesaRecorrente() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, ...data }: Partial<DespesaRecorrenteInsert & { ativa: boolean }> & { id: string }) =>
      updateDespesaRecorrente(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['despesas-recorrentes'] })
      queryClient.invalidateQueries({ queryKey: ['despesas-recorrentes-ativas'] })
      queryClient.invalidateQueries({ queryKey: ['despesa-recorrente', variables.id] })
    },
  })
}

export function useDeleteDespesaRecorrente() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: deleteDespesaRecorrente,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['despesas-recorrentes'] })
      queryClient.invalidateQueries({ queryKey: ['despesas-recorrentes-ativas'] })
    },
  })
}

export function useGeracoesMensais() {
  return useQuery({
    queryKey: ['geracoes-mensais'],
    queryFn: fetchGeracoesMensais,
  })
}

export function useGerarLancamentosMes() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: gerarLancamentosMes,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['geracoes-mensais'] })
      queryClient.invalidateQueries({ queryKey: ['contas-pagar'] })
    },
  })
}

export function useDespesasRecorrentesAtivas(buId?: string) {
  return useQuery({
    queryKey: ['despesas-recorrentes-ativas', buId],
    queryFn: () => fetchDespesasRecorrentesAtivas(buId),
  })
}
