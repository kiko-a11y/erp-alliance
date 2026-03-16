import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

// ---------- Types ----------

export interface BiPagamentosFilters {
  busca?: string
  bu_id?: string
  cliente_id?: string
  projeto_id?: string
  fornecedor_id?: string
  grupo_nome?: string
  subgrupo_nome?: string
  mes?: string
  ano?: string
  data_inicio?: string
  data_fim?: string
  sortField?: string
  sortDirection?: 'asc' | 'desc'
  page: number
  pageSize: number
}

export interface BiPagamentoRow {
  id: string
  fornecedor_id: string
  bu_id: string
  projeto_id?: string
  projeto_subgrupo_id?: string
  descricao: string
  valor: number
  valor_pago: number
  numero_programacao?: string
  data_pagamento_desejada: string
  forma_pagamento: string
  status: string
  created_by: string
  fornecedores?: { razao_social: string; cnpj?: string; cpf?: string } | null
  projetos?: { nome: string; competencia?: string; cliente_id?: string; clientes?: { razao_social: string } | null } | null
  business_units?: { nome: string } | null
  projeto_subgrupos?: {
    nome: string
    grupo_id: string
    projeto_grupos: { id: string; nome: string; numero: number } | null
  } | null
  plano_contas_admin?: { codigo: string; nome: string } | null
  users?: { nome: string } | null
}

interface BiPagamentosResult {
  data: BiPagamentoRow[]
  count: number
}

interface BiTotals {
  totalValor: number
  totalPago: number
  count: number
}

// ---------- Constants ----------

const APPROVED_STATUSES = [
  'aprovado_gerente',
  'aprovado_diretoria',
  'processado',
  'pago',
  'parcial',
  'conciliado',
]

const BI_SELECT = `
  id, fornecedor_id, bu_id, projeto_id, projeto_subgrupo_id,
  descricao, valor, valor_pago, numero_programacao,
  data_pagamento_desejada, forma_pagamento, status, created_by,
  fornecedores(razao_social, cnpj, cpf),
  projetos(nome, competencia, cliente_id, clientes(razao_social)),
  business_units(nome),
  projeto_subgrupos(nome, grupo_id, projeto_grupos(id, nome, numero)),
  plano_contas_admin(codigo, nome),
  users:users!contas_pagar_created_by_fkey(nome)
`

// ---------- Helpers ----------

async function resolveSubgrupoIds(
  grupoNome?: string,
  subgrupoNome?: string
): Promise<string[] | undefined> {
  if (!grupoNome && !subgrupoNome) return undefined

  if (grupoNome) {
    const { data: grupoRows } = await db
      .from('projeto_grupos')
      .select('id')
      .eq('nome', grupoNome)

    if (!grupoRows || grupoRows.length === 0) return []

    const grupoIds = grupoRows.map((g: { id: string }) => g.id)

    let subQuery = db
      .from('projeto_subgrupos')
      .select('id')
      .in('grupo_id', grupoIds)

    if (subgrupoNome) {
      subQuery = subQuery.eq('nome', subgrupoNome)
    }

    const { data: subRows } = await subQuery
    if (!subRows || subRows.length === 0) return []
    return subRows.map((s: { id: string }) => s.id)
  }

  // Subgrupo sem grupo
  const { data: subRows } = await db
    .from('projeto_subgrupos')
    .select('id')
    .eq('nome', subgrupoNome)

  if (!subRows || subRows.length === 0) return []
  return subRows.map((s: { id: string }) => s.id)
}

async function resolveProjetoIds(
  clienteId?: string,
  mes?: string,
  ano?: string
): Promise<string[] | undefined> {
  if (!clienteId && !mes && !ano) return undefined

  let query = db.from('projetos').select('id')

  if (clienteId) {
    query = query.eq('cliente_id', clienteId)
  }

  if (ano && mes) {
    query = query.eq('competencia', `${ano}-${mes}`)
  } else if (ano) {
    query = query.like('competencia', `${ano}-%`)
  } else if (mes) {
    query = query.like('competencia', `%-${mes}`)
  }

  const { data } = await query
  if (!data || data.length === 0) return []
  return data.map((p: { id: string }) => p.id)
}

async function resolveFornecedorIds(busca: string): Promise<string[]> {
  const { data } = await db
    .from('fornecedores')
    .select('id')
    .or(`razao_social.ilike.%${busca}%,cnpj.ilike.%${busca}%,cpf.ilike.%${busca}%`)
    .limit(100)

  return (data ?? []).map((f: { id: string }) => f.id)
}

// ---------- Fetch Functions ----------

async function fetchBiPagamentos(filters: BiPagamentosFilters): Promise<BiPagamentosResult> {
  // Resolve indirect filters
  const subgrupoIds = await resolveSubgrupoIds(filters.grupo_nome, filters.subgrupo_nome)
  const projetoIds = await resolveProjetoIds(filters.cliente_id, filters.mes, filters.ano)

  // Short-circuit if indirect filters returned empty
  if (subgrupoIds && subgrupoIds.length === 0) return { data: [], count: 0 }
  if (projetoIds && projetoIds.length === 0) return { data: [], count: 0 }

  let query = db
    .from('contas_pagar')
    .select(BI_SELECT, { count: 'exact' })
    .in('status', APPROVED_STATUSES)

  // Direct filters
  if (filters.bu_id) query = query.eq('bu_id', filters.bu_id)
  if (filters.projeto_id) query = query.eq('projeto_id', filters.projeto_id)
  if (filters.fornecedor_id) query = query.eq('fornecedor_id', filters.fornecedor_id)
  if (filters.data_inicio) query = query.gte('data_pagamento_desejada', filters.data_inicio)
  if (filters.data_fim) query = query.lte('data_pagamento_desejada', filters.data_fim)

  // Indirect filters
  if (subgrupoIds) query = query.in('projeto_subgrupo_id', subgrupoIds)
  if (projetoIds) {
    if (filters.projeto_id) {
      // projeto_id already set, check if it's in the resolved list
      if (!projetoIds.includes(filters.projeto_id)) return { data: [], count: 0 }
    } else {
      query = query.in('projeto_id', projetoIds)
    }
  }

  // Busca por palavra-chave
  if (filters.busca) {
    const term = filters.busca.replace(/[%_(),.]/g, '')  // sanitize
    const fornecedorIds = await resolveFornecedorIds(filters.busca)
    if (fornecedorIds.length > 0) {
      query = query.or(
        `descricao.ilike.%${term}%,numero_programacao.ilike.%${term}%,fornecedor_id.in.(${fornecedorIds.join(',')})`
      )
    } else {
      query = query.or(
        `descricao.ilike.%${term}%,numero_programacao.ilike.%${term}%`
      )
    }
  }

  // Ordenacao
  const sortField = filters.sortField || 'data_pagamento_desejada'
  const ascending = (filters.sortDirection || 'desc') === 'asc'

  const sortMap: Record<string, string> = {
    data: 'data_pagamento_desejada',
    valor: 'valor',
    fornecedor: 'fornecedores(razao_social)',
    projeto: 'projetos(nome)',
    bu: 'business_units(nome)',
  }

  const orderCol = sortMap[sortField] || sortField
  query = query.order(orderCol, { ascending })

  // Paginacao
  const from = (filters.page - 1) * filters.pageSize
  const to = from + filters.pageSize - 1
  query = query.range(from, to)

  const { data, error, count } = await query
  if (error) throw new Error(error.message)

  return {
    data: (data ?? []) as BiPagamentoRow[],
    count: count ?? 0,
  }
}

async function fetchBiTotals(
  filters: Omit<BiPagamentosFilters, 'page' | 'pageSize' | 'sortField' | 'sortDirection'>
): Promise<BiTotals> {
  const subgrupoIds = await resolveSubgrupoIds(filters.grupo_nome, filters.subgrupo_nome)
  const projetoIds = await resolveProjetoIds(filters.cliente_id, filters.mes, filters.ano)

  if (subgrupoIds && subgrupoIds.length === 0) return { totalValor: 0, totalPago: 0, count: 0 }
  if (projetoIds && projetoIds.length === 0) return { totalValor: 0, totalPago: 0, count: 0 }

  let query = db
    .from('contas_pagar')
    .select('valor, valor_pago')
    .in('status', APPROVED_STATUSES)

  if (filters.bu_id) query = query.eq('bu_id', filters.bu_id)
  if (filters.projeto_id) query = query.eq('projeto_id', filters.projeto_id)
  if (filters.fornecedor_id) query = query.eq('fornecedor_id', filters.fornecedor_id)
  if (filters.data_inicio) query = query.gte('data_pagamento_desejada', filters.data_inicio)
  if (filters.data_fim) query = query.lte('data_pagamento_desejada', filters.data_fim)
  if (subgrupoIds) query = query.in('projeto_subgrupo_id', subgrupoIds)
  if (projetoIds) {
    if (filters.projeto_id) {
      if (!projetoIds.includes(filters.projeto_id)) return { totalValor: 0, totalPago: 0, count: 0 }
    } else {
      query = query.in('projeto_id', projetoIds)
    }
  }

  if (filters.busca) {
    const term = filters.busca
    const fornecedorIds = await resolveFornecedorIds(term)
    const fornecedorFilter = fornecedorIds.length > 0
      ? `,fornecedor_id.in.(${fornecedorIds.join(',')})`
      : ''
    query = query.or(
      `descricao.ilike.%${term}%,numero_programacao.ilike.%${term}%${fornecedorFilter}`
    )
  }

  const { data, error } = await query
  if (error) throw new Error(error.message)

  const items = (data ?? []) as Array<{ valor: number; valor_pago: number }>
  return {
    totalValor: items.reduce((sum, i) => sum + (i.valor || 0), 0),
    totalPago: items.reduce((sum, i) => sum + (i.valor_pago || 0), 0),
    count: items.length,
  }
}

// ---------- Hooks ----------

export function useBiPagamentos(filters: BiPagamentosFilters) {
  return useQuery({
    queryKey: ['bi-pagamentos', filters],
    queryFn: () => fetchBiPagamentos(filters),
  })
}

export function useBiTotals(
  filters: Omit<BiPagamentosFilters, 'page' | 'pageSize' | 'sortField' | 'sortDirection'>
) {
  return useQuery({
    queryKey: ['bi-pagamentos-totals', filters],
    queryFn: () => fetchBiTotals(filters),
  })
}

export function useGrupoNamesSelect() {
  return useQuery({
    queryKey: ['grupo-names-select'],
    queryFn: async () => {
      const { data, error } = await db
        .from('projeto_grupo_template')
        .select('nome')
        .order('ordem', { ascending: true })

      if (error) throw new Error(error.message)
      const unique = [...new Set((data ?? []).map((g: { nome: string }) => g.nome))] as string[]
      return unique
    },
    staleTime: 10 * 60 * 1000,
  })
}

export function useSubgrupoNamesSelect(grupoNome?: string) {
  return useQuery({
    queryKey: ['subgrupo-names-select', grupoNome],
    queryFn: async (): Promise<string[]> => {
      if (grupoNome) {
        const { data: grupoTemplates } = await db
          .from('projeto_grupo_template')
          .select('id')
          .eq('nome', grupoNome)

        if (!grupoTemplates || grupoTemplates.length === 0) return []

        const templateIds = grupoTemplates.map((g: { id: string }) => g.id)
        const { data, error } = await db
          .from('projeto_subgrupo_template')
          .select('nome')
          .in('grupo_template_id', templateIds)
          .order('ordem', { ascending: true })

        if (error) throw new Error(error.message)
        return [...new Set((data ?? []).map((s: { nome: string }) => s.nome))] as string[]
      }

      const { data, error } = await db
        .from('projeto_subgrupo_template')
        .select('nome')
        .order('ordem', { ascending: true })

      if (error) throw new Error(error.message)
      return [...new Set((data ?? []).map((s: { nome: string }) => s.nome))] as string[]
    },
    staleTime: 10 * 60 * 1000,
  })
}

export function useClientesSelectBI() {
  return useQuery({
    queryKey: ['clientes-select-bi'],
    queryFn: async () => {
      const { data, error } = await db
        .from('clientes')
        .select('id, razao_social')
        .eq('ativo', true)
        .order('razao_social', { ascending: true })

      if (error) throw new Error(error.message)
      return (data ?? []) as Array<{ id: string; razao_social: string }>
    },
    staleTime: 5 * 60 * 1000,
  })
}

export function useAnosDisponiveis() {
  return useQuery({
    queryKey: ['anos-disponiveis'],
    queryFn: async () => {
      const { data, error } = await db
        .from('projetos')
        .select('competencia')
        .not('competencia', 'is', null)

      if (error) throw new Error(error.message)

      const anos = new Set<string>()
      for (const p of (data ?? []) as Array<{ competencia: string }>) {
        if (p.competencia) {
          const [ano] = p.competencia.split('-')
          if (ano) anos.add(ano)
        }
      }
      return [...anos].sort().reverse()
    },
    staleTime: 5 * 60 * 1000,
  })
}
