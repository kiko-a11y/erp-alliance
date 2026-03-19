import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { ExtratoBancario, ExtratoLancamento, StatusConciliacao } from '@/types'

// ─── Interfaces ─────────────────────────────────────────

export interface ExtratoFilters {
  contaBancariaId?: string
  page: number
  pageSize: number
}

export interface LancamentoFilters {
  extratoId: string
  status?: StatusConciliacao | 'todos'
  tipo?: 'credito' | 'debito' | 'todos'
  busca?: string
}

interface ExtratoInsert {
  conta_bancaria_id: string
  periodo_inicio: string
  periodo_fim: string
  saldo_inicial?: number
  saldo_final?: number
  arquivo_nome?: string
  total_lancamentos: number
  importado_por: string
}

interface LancamentoInsert {
  extrato_id: string
  data: string
  descricao: string
  valor: number
  tipo: 'credito' | 'debito'
  identificador?: string
}

// ─── Queries ────────────────────────────────────────────

async function fetchExtratos(filters: ExtratoFilters) {
  const { page, pageSize, contaBancariaId } = filters
  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  let query = supabase
    .from('extratos_bancarios')
    .select('*, contas_bancarias(nome, banco_nome), users:importado_por(nome)', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to)

  if (contaBancariaId) {
    query = query.eq('conta_bancaria_id', contaBancariaId)
  }

  const { data, count, error } = await query
  if (error) throw error
  return { data: data as unknown as ExtratoBancario[], count: count ?? 0 }
}

async function fetchLancamentos(filters: LancamentoFilters) {
  let query = supabase
    .from('extrato_lancamentos')
    .select(
      `*,
      contas_pagar(descricao, valor, fornecedores(razao_social)),
      contas_receber(descricao, valor, clientes(razao_social))`
    )
    .eq('extrato_id', filters.extratoId)
    .order('data', { ascending: true })
    .order('created_at', { ascending: true })

  if (filters.status && filters.status !== 'todos') {
    query = query.eq('status', filters.status)
  }
  if (filters.tipo && filters.tipo !== 'todos') {
    query = query.eq('tipo', filters.tipo)
  }
  if (filters.busca) {
    query = query.ilike('descricao', `%${filters.busca}%`)
  }

  const { data, error } = await query
  if (error) throw error
  return data as unknown as ExtratoLancamento[]
}

async function fetchExtrato(id: string) {
  const { data, error } = await supabase
    .from('extratos_bancarios')
    .select('*, contas_bancarias(nome, banco_nome), users:importado_por(nome)')
    .eq('id', id)
    .single()

  if (error) throw error
  return data as unknown as ExtratoBancario
}

// ─── Mutations ──────────────────────────────────────────

async function importarExtrato(input: {
  extrato: ExtratoInsert
  lancamentos: LancamentoInsert[]
}) {
  // Insere extrato
  const { data: extrato, error: errExtrato } = await supabase
    .from('extratos_bancarios')
    .insert(input.extrato)
    .select()
    .single()

  if (errExtrato) throw errExtrato

  const extratoTyped = extrato as any

  // Insere lancamentos em batches de 500
  const batchSize = 500
  const lancamentosWithExtrato = input.lancamentos.map((l) => ({
    ...l,
    extrato_id: extratoTyped.id,
  }))

  for (let i = 0; i < lancamentosWithExtrato.length; i += batchSize) {
    const batch = lancamentosWithExtrato.slice(i, i + batchSize)
    const { error: errLanc } = await supabase.from('extrato_lancamentos').insert(batch as any)
    if (errLanc) throw errLanc
  }

  return extratoTyped as ExtratoBancario
}

async function conciliarLancamento(input: {
  lancamentoId: string
  contaPagarId?: string
  contaReceberId?: string
  userId: string
}) {
  // Busca dados do lancamento para usar na criacao de recebimento
  const { data: lancData } = await supabase
    .from('extrato_lancamentos')
    .select('valor, data')
    .eq('id', input.lancamentoId)
    .single()

  // Atualiza lancamento do extrato
  const { error: errLanc } = await supabase
    .from('extrato_lancamentos')
    .update({
      status: 'conciliado' as const,
      conta_pagar_id: input.contaPagarId || null,
      conta_receber_id: input.contaReceberId || null,
      conciliado_por: input.userId,
      conciliado_em: new Date().toISOString(),
    })
    .eq('id', input.lancamentoId)

  if (errLanc) throw errLanc

  // Atualiza status da conta a pagar para 'conciliado'
  if (input.contaPagarId) {
    const { error: errCP } = await supabase
      .from('contas_pagar')
      .update({ status: 'conciliado' })
      .eq('id', input.contaPagarId)
    if (errCP) throw new Error(`Erro ao conciliar conta a pagar: ${errCP.message}`)
  }

  // Para contas a receber: se estava 'a_receber', cria recebimento automatico antes de conciliar
  if (input.contaReceberId) {
    const { data: cr } = await supabase
      .from('contas_receber')
      .select('status, valor')
      .eq('id', input.contaReceberId)
      .single()

    if (cr?.status === 'a_receber' && lancData) {
      // Cria recebimento automatico via conciliacao
      const { error: errRec } = await supabase.from('recebimentos').insert({
        conta_receber_id: input.contaReceberId,
        valor: lancData.valor || cr.valor,
        data_recebimento: lancData.data || new Date().toISOString().split('T')[0],
        forma: 'ted', // Default para conciliacao bancaria
        observacao: 'Recebimento registrado automaticamente via conciliacao bancaria',
        created_by: input.userId,
      })
      if (errRec) throw new Error(`Erro ao criar recebimento automatico: ${errRec.message}`)
    }

    // Atualiza para conciliado (trigger do recebimentos ja atualiza valor_recebido)
    const { error: errCR } = await supabase
      .from('contas_receber')
      .update({ status: 'conciliado' })
      .eq('id', input.contaReceberId)
    if (errCR) throw new Error(`Erro ao conciliar conta a receber: ${errCR.message}`)
  }
}

async function ignorarLancamento(lancamentoId: string) {
  const { error } = await supabase
    .from('extrato_lancamentos')
    .update({ status: 'ignorado' as const })
    .eq('id', lancamentoId)

  if (error) throw error
}

async function desfazerConciliacao(lancamentoId: string) {
  // Busca o lancamento para saber qual conta reverter
  const { data: lanc } = await supabase
    .from('extrato_lancamentos')
    .select('conta_pagar_id, conta_receber_id')
    .eq('id', lancamentoId)
    .single()

  // Reverte o lancamento
  const { error } = await supabase
    .from('extrato_lancamentos')
    .update({
      status: 'pendente' as const,
      conta_pagar_id: null,
      conta_receber_id: null,
      conciliado_por: null,
      conciliado_em: null,
    })
    .eq('id', lancamentoId)

  if (error) throw error

  // Reverte a conta a pagar/receber para 'pago'/'recebido'
  if (lanc?.conta_pagar_id) {
    const { data: updated } = await supabase
      .from('contas_pagar')
      .update({ status: 'pago' })
      .eq('id', lanc.conta_pagar_id)
      .eq('status', 'conciliado')
      .select('id')
    if (!updated || updated.length === 0) {
      console.warn('Conta a pagar nao revertida — status pode ter mudado desde a conciliacao.')
    }
  }

  if (lanc?.conta_receber_id) {
    const { data: updated } = await supabase
      .from('contas_receber')
      .update({ status: 'recebido' })
      .eq('id', lanc.conta_receber_id)
      .eq('status', 'conciliado')
      .select('id')
    if (!updated || updated.length === 0) {
      console.warn('Conta a receber nao revertida — status pode ter mudado desde a conciliacao.')
    }
  }
}

async function excluirExtrato(id: string) {
  // CASCADE deleta lancamentos
  const { error } = await supabase
    .from('extratos_bancarios')
    .delete()
    .eq('id', id)

  if (error) throw error
}

// ─── Auto-match ─────────────────────────────────────────

interface MatchCandidate {
  id: string
  descricao: string
  valor: number
  data: string
  tipo: 'pagar' | 'receber'
  fornecedor?: string
  cliente?: string
  projeto?: string
}

async function buscarCandidatos(input: {
  tipo: 'debito' | 'credito'
  valor: number
  data: string
  toleranciaDias?: number
  toleranciaValor?: number
}): Promise<MatchCandidate[]> {
  const { tipo, valor, data, toleranciaDias = 7, toleranciaValor = 0.1 } = input
  const valorMin = Math.round(valor * (1 - toleranciaValor))
  const valorMax = Math.round(valor * (1 + toleranciaValor))

  const dataObj = new Date(data + 'T12:00:00')
  const dataMin = new Date(dataObj.getTime() - toleranciaDias * 86400000).toISOString().substring(0, 10)
  const dataMax = new Date(dataObj.getTime() + toleranciaDias * 86400000).toISOString().substring(0, 10)

  if (tipo === 'debito') {
    // Busca contas a pagar com status 'pago' (ainda não conciliado)
    const { data: contas, error } = await supabase
      .from('contas_pagar')
      .select('id, descricao, valor, data_pagamento_desejada, fornecedores(razao_social), projetos(nome)')
      .eq('status', 'pago')
      .gte('valor', valorMin)
      .lte('valor', valorMax)
      .gte('data_pagamento_desejada', dataMin)
      .lte('data_pagamento_desejada', dataMax)
      .limit(20)

    if (error) throw error

    return (contas || []).map((c: any) => ({
      id: c.id,
      descricao: c.descricao,
      valor: c.valor,
      data: c.data_pagamento_desejada,
      tipo: 'pagar' as const,
      fornecedor: c.fornecedores?.razao_social,
      projeto: c.projetos?.nome,
    }))
  } else {
    // Busca contas a receber com status 'recebido' OU 'a_receber' (ainda não conciliado)
    const { data: contas, error } = await supabase
      .from('contas_receber')
      .select('id, descricao, valor, data_prevista, status, clientes(razao_social), projetos(nome)')
      .in('status', ['recebido', 'a_receber'])
      .gte('valor', valorMin)
      .lte('valor', valorMax)
      .gte('data_prevista', dataMin)
      .lte('data_prevista', dataMax)
      .limit(20)

    if (error) throw error

    return (contas || []).map((c: any) => ({
      id: c.id,
      descricao: c.descricao,
      valor: c.valor,
      data: c.data_prevista,
      tipo: 'receber' as const,
      cliente: c.clientes?.razao_social,
      projeto: c.projetos?.nome,
    }))
  }
}

async function autoMatch(input: {
  extratoId: string
  userId: string
}): Promise<{ conciliados: number; pendentes: number }> {
  // Busca lancamentos pendentes do extrato
  const { data: lancamentos, error } = await supabase
    .from('extrato_lancamentos')
    .select('id, data, valor, tipo')
    .eq('extrato_id', input.extratoId)
    .eq('status', 'pendente')

  if (error) throw error
  if (!lancamentos || lancamentos.length === 0) return { conciliados: 0, pendentes: 0 }

  let conciliados = 0

  for (const lanc of lancamentos) {
    const candidatos = await buscarCandidatos({
      tipo: lanc.tipo as 'debito' | 'credito',
      valor: lanc.valor,
      data: lanc.data,
      toleranciaDias: 3,
      toleranciaValor: 0, // Match exato para auto-match
    })

    // Só concilia automaticamente se encontrou EXATAMENTE 1 match com valor exato
    const matchesExatos = candidatos.filter((c) => c.valor === lanc.valor)

    if (matchesExatos.length === 1) {
      const match = matchesExatos[0]
      await conciliarLancamento({
        lancamentoId: lanc.id,
        contaPagarId: match.tipo === 'pagar' ? match.id : undefined,
        contaReceberId: match.tipo === 'receber' ? match.id : undefined,
        userId: input.userId,
      })
      conciliados++
    }
  }

  return {
    conciliados,
    pendentes: lancamentos.length - conciliados,
  }
}

// ─── Hooks ──────────────────────────────────────────────

export function useExtratos(filters: ExtratoFilters) {
  return useQuery({
    queryKey: ['extratos', filters],
    queryFn: () => fetchExtratos(filters),
  })
}

export function useExtrato(id: string | undefined) {
  return useQuery({
    queryKey: ['extrato', id],
    queryFn: () => fetchExtrato(id!),
    enabled: !!id,
  })
}

export function useLancamentos(filters: LancamentoFilters) {
  return useQuery({
    queryKey: ['extrato-lancamentos', filters],
    queryFn: () => fetchLancamentos(filters),
    enabled: !!filters.extratoId,
  })
}

export function useImportarExtrato() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: importarExtrato,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['extratos'] })
    },
  })
}

export function useConciliarLancamento() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: conciliarLancamento,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['extrato-lancamentos'] })
      qc.invalidateQueries({ queryKey: ['extratos'] })
      qc.invalidateQueries({ queryKey: ['contas-pagar'] })
      qc.invalidateQueries({ queryKey: ['contas-receber'] })
    },
  })
}

export function useIgnorarLancamento() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ignorarLancamento,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['extrato-lancamentos'] })
    },
  })
}

export function useDesfazerConciliacao() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: desfazerConciliacao,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['extrato-lancamentos'] })
      qc.invalidateQueries({ queryKey: ['extratos'] })
      qc.invalidateQueries({ queryKey: ['contas-pagar'] })
      qc.invalidateQueries({ queryKey: ['contas-receber'] })
    },
  })
}

export function useAutoMatch() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: autoMatch,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['extrato-lancamentos'] })
      qc.invalidateQueries({ queryKey: ['extratos'] })
      qc.invalidateQueries({ queryKey: ['contas-pagar'] })
      qc.invalidateQueries({ queryKey: ['contas-receber'] })
    },
  })
}

export function useBuscarCandidatos() {
  return useMutation({
    mutationFn: buscarCandidatos,
  })
}

export function useExcluirExtrato() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: excluirExtrato,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['extratos'] })
    },
  })
}
