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
