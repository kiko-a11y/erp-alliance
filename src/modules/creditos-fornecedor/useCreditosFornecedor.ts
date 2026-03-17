import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

// ---------- Types ----------

export interface CreditoFornecedor {
  id: string
  fornecedor_id: string
  projeto_id: string
  item_orcamento_id: string | null
  bu_id: string | null
  valor: number
  valor_utilizado: number
  status: 'pendente' | 'parcial' | 'quitado'
  origem: string
  observacao: string | null
  created_by: string | null
  created_at: string
  // joins
  fornecedor_nome: string
  projeto_nome: string
  bu_nome: string | null
}

export interface CreditoMovimento {
  id: string
  credito_id: string
  valor: number
  tipo: 'recebimento_caixa' | 'desconto_pagamento'
  conta_pagar_id: string | null
  conta_bancaria_id: string | null
  data: string
  observacao: string | null
  created_by: string | null
  created_at: string
  // joins
  conta_bancaria_nome?: string | null
}

export interface ResumoCreditos {
  totalPendente: number
  totalQuitado: number
  totalCreditos: number
  qtdFornecedores: number
}

// ---------- Queries ----------

export function useCreditosFornecedor() {
  return useQuery({
    queryKey: ['creditos-fornecedor'],
    queryFn: async () => {
      const { data, error } = await db
        .from('creditos_fornecedor')
        .select(`
          *,
          fornecedores(razao_social),
          projetos(nome),
          business_units(nome)
        `)
        .order('created_at', { ascending: false })

      if (error) throw new Error(error.message)

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return ((data || []) as any[]).map((c) => ({
        ...c,
        fornecedor_nome: c.fornecedores?.razao_social || '',
        projeto_nome: c.projetos?.nome || '',
        bu_nome: c.business_units?.nome || null,
      })) as CreditoFornecedor[]
    },
  })
}

export function useResumoCreditos() {
  return useQuery({
    queryKey: ['creditos-fornecedor-resumo'],
    queryFn: async () => {
      const { data, error } = await db
        .from('creditos_fornecedor')
        .select('id, fornecedor_id, valor, valor_utilizado, status')

      if (error) throw new Error(error.message)

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rows = (data || []) as any[]
      const fornecedoresSet = new Set<string>()
      let totalPendente = 0
      let totalQuitado = 0

      for (const r of rows) {
        if (r.status !== 'quitado') {
          totalPendente += (r.valor - r.valor_utilizado)
          fornecedoresSet.add(r.fornecedor_id)
        } else {
          totalQuitado += r.valor
        }
      }

      return {
        totalPendente,
        totalQuitado,
        totalCreditos: rows.length,
        qtdFornecedores: fornecedoresSet.size,
      } as ResumoCreditos
    },
  })
}

export function useCreditoMovimentos(creditoId: string | null) {
  return useQuery({
    queryKey: ['credito-movimentos', creditoId],
    enabled: !!creditoId,
    queryFn: async () => {
      const { data, error } = await db
        .from('credito_fornecedor_movimentos')
        .select(`
          *,
          contas_bancarias(nome)
        `)
        .eq('credito_id', creditoId)
        .order('data', { ascending: false })

      if (error) throw new Error(error.message)

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return ((data || []) as any[]).map((m) => ({
        ...m,
        conta_bancaria_nome: m.contas_bancarias?.nome || null,
      })) as CreditoMovimento[]
    },
  })
}

// Para badge na sidebar
export function useCountCreditosPendentes(enabled: boolean) {
  return useQuery({
    queryKey: ['creditos-pendentes-count'],
    enabled,
    queryFn: async () => {
      const { count, error } = await db
        .from('creditos_fornecedor')
        .select('id', { count: 'exact', head: true })
        .in('status', ['pendente', 'parcial'])

      if (error) throw new Error(error.message)
      return count || 0
    },
    staleTime: 60_000,
  })
}

// ---------- Mutations ----------

export interface CreateCreditoInput {
  fornecedor_id: string
  projeto_id: string
  item_orcamento_id?: string
  bu_id?: string
  valor: number
  observacao?: string
  created_by: string
}

export function useCreateCredito() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: CreateCreditoInput) => {
      const { data, error } = await db
        .from('creditos_fornecedor')
        .insert({
          fornecedor_id: input.fornecedor_id,
          projeto_id: input.projeto_id,
          item_orcamento_id: input.item_orcamento_id || null,
          bu_id: input.bu_id || null,
          valor: input.valor,
          observacao: input.observacao || null,
          created_by: input.created_by,
          origem: 'saving_baixa_direta',
        })
        .select('id')
        .single()

      if (error) throw new Error(error.message)
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['creditos-fornecedor'] })
      qc.invalidateQueries({ queryKey: ['creditos-fornecedor-resumo'] })
      qc.invalidateQueries({ queryKey: ['creditos-pendentes-count'] })
    },
  })
}

export interface BaixaCreditoInput {
  credito_id: string
  valor: number
  tipo: 'recebimento_caixa' | 'desconto_pagamento'
  conta_pagar_id?: string
  conta_bancaria_id?: string
  data: string
  observacao?: string
  created_by: string
}

export function useBaixaCredito() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: BaixaCreditoInput) => {
      const { error } = await db
        .from('credito_fornecedor_movimentos')
        .insert({
          credito_id: input.credito_id,
          valor: input.valor,
          tipo: input.tipo,
          conta_pagar_id: input.conta_pagar_id || null,
          conta_bancaria_id: input.conta_bancaria_id || null,
          data: input.data,
          observacao: input.observacao || null,
          created_by: input.created_by,
        })

      if (error) throw new Error(error.message)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['creditos-fornecedor'] })
      qc.invalidateQueries({ queryKey: ['creditos-fornecedor-resumo'] })
      qc.invalidateQueries({ queryKey: ['creditos-pendentes-count'] })
      qc.invalidateQueries({ queryKey: ['credito-movimentos'] })
    },
  })
}

// Contas bancárias para select de recebimento
export function useContasBancariasSelect() {
  return useQuery({
    queryKey: ['contas-bancarias-select-creditos'],
    queryFn: async () => {
      const { data, error } = await db
        .from('contas_bancarias')
        .select('id, nome, banco')
        .eq('ativo', true)
        .order('nome')

      if (error) throw new Error(error.message)
      return data as Array<{ id: string; nome: string; banco: string }>
    },
    staleTime: 5 * 60_000,
  })
}

// Contas a pagar pendentes de um fornecedor (para desconto)
export function useContasPagarFornecedor(fornecedorId: string | null) {
  return useQuery({
    queryKey: ['contas-pagar-fornecedor-credito', fornecedorId],
    enabled: !!fornecedorId,
    queryFn: async () => {
      const { data, error } = await db
        .from('contas_pagar')
        .select('id, descricao, valor, data_pagamento_desejada')
        .eq('fornecedor_id', fornecedorId)
        .in('status', ['pendente', 'aprovado_gerente', 'aprovado_diretoria'])
        .order('data_pagamento_desejada')

      if (error) throw new Error(error.message)
      return data as Array<{ id: string; descricao: string; valor: number; data_pagamento_desejada: string }>
    },
  })
}
