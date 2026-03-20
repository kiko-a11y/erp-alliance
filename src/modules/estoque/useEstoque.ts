import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type {
  Produto,
  ProdutoCategoria,
  EstoqueMovimentacao,
  EstoqueSaldo,
  CMVProjeto,
  TipoMovimentacaoEstoque,
  UnidadeMedida,
} from '@/types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

// ==================== CATEGORIAS ====================

export function useCategorias() {
  return useQuery<ProdutoCategoria[]>({
    queryKey: ['produto-categorias'],
    queryFn: async () => {
      const { data, error } = await db
        .from('produto_categorias')
        .select('*')
        .order('nome')
      if (error) throw error
      return data ?? []
    },
  })
}

export function useCriarCategoria() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (nome: string) => {
      const { data, error } = await db
        .from('produto_categorias')
        .insert({ nome })
        .select('*')
        .single()
      if (error) throw error
      return data as ProdutoCategoria
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['produto-categorias'] }),
  })
}

// ==================== PRODUTOS ====================

export interface ProdutoInsert {
  nome: string
  descricao?: string | null
  codigo?: string | null
  categoria_id?: string | null
  unidade: UnidadeMedida
  estoque_minimo?: number
  ativo?: boolean
  created_by?: string
}

export function useProdutos(apenasAtivos = true) {
  return useQuery<Produto[]>({
    queryKey: ['produtos', apenasAtivos],
    queryFn: async () => {
      let query = db
        .from('produtos')
        .select('*, produto_categorias(nome)')
        .order('nome')

      if (apenasAtivos) {
        query = query.eq('ativo', true)
      }

      const { data, error } = await query
      if (error) throw error
      return data ?? []
    },
  })
}

export function useProduto(id?: string) {
  return useQuery<Produto>({
    queryKey: ['produto', id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await db
        .from('produtos')
        .select('*, produto_categorias(nome)')
        .eq('id', id)
        .single()
      if (error) throw error
      return data
    },
  })
}

export function useCriarProduto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: ProdutoInsert) => {
      const { data, error } = await db
        .from('produtos')
        .insert(input)
        .select('*')
        .single()
      if (error) throw error
      return data as Produto
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['produtos'] }),
  })
}

export function useAtualizarProduto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...input }: Partial<ProdutoInsert> & { id: string }) => {
      const { data, error } = await db
        .from('produtos')
        .update(input)
        .eq('id', id)
        .select('*')
        .single()
      if (error) throw error
      return data as Produto
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['produtos'] })
    },
  })
}

// ==================== MOVIMENTACOES ====================

export interface MovimentacaoInsert {
  produto_id: string
  tipo: TipoMovimentacaoEstoque
  quantidade: number
  custo_unitario: number
  custo_total: number
  nota_fiscal?: string | null
  fornecedor_id?: string | null
  projeto_id?: string | null
  observacao?: string | null
  created_by?: string
}

export function useMovimentacoes(filtros?: {
  produto_id?: string
  tipo?: TipoMovimentacaoEstoque
  projeto_id?: string
  limit?: number
}) {
  return useQuery<EstoqueMovimentacao[]>({
    queryKey: ['estoque-movimentacoes', filtros],
    queryFn: async () => {
      let query = db
        .from('estoque_movimentacoes')
        .select(`
          *,
          produtos(nome, codigo, unidade),
          fornecedores(razao_social),
          projetos(nome)
        `)
        .order('created_at', { ascending: false })
        .limit(filtros?.limit ?? 200)

      if (filtros?.produto_id) query = query.eq('produto_id', filtros.produto_id)
      if (filtros?.tipo) query = query.eq('tipo', filtros.tipo)
      if (filtros?.projeto_id) query = query.eq('projeto_id', filtros.projeto_id)

      const { data, error } = await query
      if (error) throw error
      return data ?? []
    },
  })
}

export function useCriarMovimentacao() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: MovimentacaoInsert) => {
      const { data, error } = await db
        .from('estoque_movimentacoes')
        .insert(input)
        .select('*')
        .single()
      if (error) throw error
      return data as EstoqueMovimentacao
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['estoque-movimentacoes'] })
      qc.invalidateQueries({ queryKey: ['estoque-saldos'] })
      qc.invalidateQueries({ queryKey: ['cmv-projetos'] })
    },
  })
}

// ==================== SALDOS (View) ====================

export function useEstoqueSaldos() {
  return useQuery<EstoqueSaldo[]>({
    queryKey: ['estoque-saldos'],
    queryFn: async () => {
      const { data, error } = await db
        .from('estoque_saldos')
        .select('*')
        .order('produto_nome')
      if (error) throw error
      return data ?? []
    },
  })
}

// ==================== CMV POR PROJETO (View) ====================

export function useCMVProjetos() {
  return useQuery<CMVProjeto[]>({
    queryKey: ['cmv-projetos'],
    queryFn: async () => {
      const { data, error } = await db
        .from('cmv_por_projeto')
        .select('*')
        .order('cmv_total', { ascending: false })
      if (error) throw error
      return data ?? []
    },
  })
}

// ==================== DASHBOARD ESTOQUE ====================

export interface EstoqueDashboardData {
  valorTotalEstoque: number
  qtdSkus: number
  entradasMes: { valor: number; qtd: number }
  saidasMes: { valor: number; qtd: number }
  abaixoMinimo: EstoqueSaldo[]
  ultimasMovimentacoes: EstoqueMovimentacao[]
  porCategoria: { categoria: string; qtdProdutos: number; valorTotal: number }[]
  topProdutos: { produto: string; qtdSaidas: number; valorSaidas: number }[]
}

export function useEstoqueDashboard() {
  return useQuery<EstoqueDashboardData>({
    queryKey: ['estoque-dashboard'],
    queryFn: async () => {
      // 1. Saldos
      const { data: saldos } = await db.from('estoque_saldos').select('*')
      const saldosList = (saldos ?? []) as EstoqueSaldo[]

      const valorTotalEstoque = saldosList.reduce(
        (s, item) => s + Math.round((item.saldo_quantidade || 0) * (item.custo_medio || 0)),
        0
      )
      const qtdSkus = saldosList.length
      const abaixoMinimo = saldosList.filter((s) => s.abaixo_minimo)

      // 2. Movimentações do mês
      const now = new Date()
      const inicioMes = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
      const { data: movsMes } = await db
        .from('estoque_movimentacoes')
        .select('tipo, custo_total, quantidade')
        .gte('created_at', inicioMes)
      const movsMesList = (movsMes ?? []) as any[]

      const entradasMes = { valor: 0, qtd: 0 }
      const saidasMes = { valor: 0, qtd: 0 }
      for (const m of movsMesList) {
        if (m.tipo === 'entrada') {
          entradasMes.valor += m.custo_total || 0
          entradasMes.qtd += 1
        } else if (m.tipo === 'saida') {
          saidasMes.valor += m.custo_total || 0
          saidasMes.qtd += 1
        }
      }

      // 3. Últimas 10 movimentações
      const { data: ultimas } = await db
        .from('estoque_movimentacoes')
        .select('*, produtos(nome, unidade), projetos(nome)')
        .order('created_at', { ascending: false })
        .limit(10)

      // 4. Por categoria
      const catMap = new Map<string, { qtd: number; valor: number }>()
      for (const s of saldosList) {
        const cat = s.categoria_nome || 'Sem categoria'
        const prev = catMap.get(cat) || { qtd: 0, valor: 0 }
        prev.qtd += 1
        prev.valor += Math.round((s.saldo_quantidade || 0) * (s.custo_medio || 0))
        catMap.set(cat, prev)
      }
      const porCategoria = [...catMap.entries()]
        .map(([categoria, v]) => ({ categoria, qtdProdutos: v.qtd, valorTotal: v.valor }))
        .sort((a, b) => b.valorTotal - a.valorTotal)

      // 5. Top 10 produtos mais movimentados (saídas)
      const { data: topData } = await db
        .from('estoque_movimentacoes')
        .select('produto_id, quantidade, custo_total, produtos(nome)')
        .eq('tipo', 'saida')
      const topMap = new Map<string, { produto: string; qtd: number; valor: number }>()
      for (const m of (topData ?? []) as any[]) {
        const pid = m.produto_id
        const prev = topMap.get(pid) || { produto: m.produtos?.nome || '—', qtd: 0, valor: 0 }
        prev.qtd += Number(m.quantidade) || 0
        prev.valor += m.custo_total || 0
        topMap.set(pid, prev)
      }
      const topProdutos = [...topMap.values()]
        .sort((a, b) => b.valor - a.valor)
        .slice(0, 10)
        .map((p) => ({ produto: p.produto, qtdSaidas: p.qtd, valorSaidas: p.valor }))

      return {
        valorTotalEstoque,
        qtdSkus,
        entradasMes,
        saidasMes,
        abaixoMinimo,
        ultimasMovimentacoes: (ultimas ?? []) as EstoqueMovimentacao[],
        porCategoria,
        topProdutos,
      }
    },
  })
}

// ==================== AJUSTE DE INVENTÁRIO ====================

export function useAjusteInventario() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      produto_id,
      quantidade,
      observacao,
      userId,
    }: {
      produto_id: string
      quantidade: number
      observacao: string
      userId: string
    }) => {
      const { error } = await db.from('estoque_movimentacoes').insert({
        produto_id,
        tipo: 'ajuste',
        quantidade,
        custo_unitario: 0,
        custo_total: 0,
        observacao,
        created_by: userId,
      })
      if (error) throw error
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['estoque-saldos'] })
      qc.invalidateQueries({ queryKey: ['estoque-dashboard'] })
      qc.invalidateQueries({ queryKey: ['estoque-movimentacoes'] })
    },
  })
}

// CMV detalhado de um projeto especifico
export function useCMVDetalheProjeto(projetoId?: string) {
  return useQuery<EstoqueMovimentacao[]>({
    queryKey: ['cmv-detalhe', projetoId],
    enabled: !!projetoId,
    queryFn: async () => {
      const { data, error } = await db
        .from('estoque_movimentacoes')
        .select(`
          *,
          produtos(nome, codigo, unidade)
        `)
        .eq('tipo', 'saida')
        .eq('projeto_id', projetoId)
        .order('created_at', { ascending: false })
      if (error) throw error
      return data ?? []
    },
  })
}
