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
    .select('*, contas_bancarias(nome, banco_nome), importado_por', { count: 'exact' })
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
    .select('*, contas_bancarias(nome, banco_nome), importado_por')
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
    // Busca contas a pagar com status 'pago' (ainda não conciliado).
    // Compara tanto data_pagamento (data real de saída) quanto data_pagamento_desejada,
    // pois pagamentos frequentemente saem em data diferente da planejada.
    const { data: contas, error } = await supabase
      .from('contas_pagar')
      .select('id, descricao, valor, data_pagamento_desejada, data_pagamento, fornecedores(razao_social), projetos(nome)')
      .eq('status', 'pago')
      .gte('valor', valorMin)
      .lte('valor', valorMax)
      .or(`and(data_pagamento_desejada.gte.${dataMin},data_pagamento_desejada.lte.${dataMax}),and(data_pagamento.gte.${dataMin},data_pagamento.lte.${dataMax})`)
      .limit(50)

    if (error) throw error

    return (contas || []).map((c: any) => ({
      id: c.id,
      descricao: c.descricao,
      valor: c.valor,
      // Usa data real de pagamento quando disponível (mais próxima da data do extrato)
      data: c.data_pagamento || c.data_pagamento_desejada,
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
      .limit(50)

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
  // Busca lançamentos pendentes do extrato
  const { data: lancamentos, error } = await supabase
    .from('extrato_lancamentos')
    .select('id, data, valor, tipo')
    .eq('extrato_id', input.extratoId)
    .eq('status', 'pendente')

  if (error) throw error
  if (!lancamentos || lancamentos.length === 0) return { conciliados: 0, pendentes: 0 }

  // Calcula janela de datas de todo o extrato para busca em lote
  const TOLERANCE_DAYS = 7
  const datas = lancamentos.map((l) => l.data).sort()
  const dataMin = new Date(datas[0] + 'T12:00:00')
  dataMin.setDate(dataMin.getDate() - TOLERANCE_DAYS)
  const dataMax = new Date(datas[datas.length - 1] + 'T12:00:00')
  dataMax.setDate(dataMax.getDate() + TOLERANCE_DAYS)
  const dataMinStr = dataMin.toISOString().substring(0, 10)
  const dataMaxStr = dataMax.toISOString().substring(0, 10)

  // Busca candidatos em apenas 2 queries para todo o extrato (escalável)
  const [{ data: contasPagar }, { data: contasReceber }] = await Promise.all([
    supabase
      .from('contas_pagar')
      .select('id, descricao, valor, data_pagamento_desejada, data_pagamento, fornecedores(razao_social), projetos(nome)')
      .eq('status', 'pago')
      .or(`and(data_pagamento_desejada.gte.${dataMinStr},data_pagamento_desejada.lte.${dataMaxStr}),and(data_pagamento.gte.${dataMinStr},data_pagamento.lte.${dataMaxStr})`),
    supabase
      .from('contas_receber')
      .select('id, descricao, valor, data_prevista, status, clientes(razao_social), projetos(nome)')
      .in('status', ['recebido', 'a_receber'])
      .gte('data_prevista', dataMinStr)
      .lte('data_prevista', dataMaxStr),
  ])

  // Indexa candidatos por valor para lookup O(1)
  const pagarPorValor = new Map<number, any[]>()
  for (const c of (contasPagar || [])) {
    if (!pagarPorValor.has(c.valor)) pagarPorValor.set(c.valor, [])
    pagarPorValor.get(c.valor)!.push(c)
  }
  const receberPorValor = new Map<number, any[]>()
  for (const c of (contasReceber || [])) {
    if (!receberPorValor.has(c.valor)) receberPorValor.set(c.valor, [])
    receberPorValor.get(c.valor)!.push(c)
  }

  let conciliados = 0
  const usados = new Set<string>() // Evita usar a mesma conta em dois lançamentos

  for (const lanc of lancamentos) {
    const pool = lanc.tipo === 'debito' ? pagarPorValor : receberPorValor
    const candidatosDoValor = pool.get(lanc.valor) || []

    const lancData = new Date(lanc.data + 'T12:00:00')
    const windowMin = new Date(lancData.getTime() - TOLERANCE_DAYS * 86400000)
    const windowMax = new Date(lancData.getTime() + TOLERANCE_DAYS * 86400000)

    const matches = candidatosDoValor.filter((c) => {
      if (usados.has(c.id)) return false
      const dataRef = c.data_pagamento || c.data_pagamento_desejada || c.data_prevista
      if (!dataRef) return false
      const d = new Date(dataRef + 'T12:00:00')
      return d >= windowMin && d <= windowMax
    })

    // Só concilia se encontrou exatamente 1 match — evita ambiguidade
    if (matches.length === 1) {
      const match = matches[0]
      usados.add(match.id)
      await conciliarLancamento({
        lancamentoId: lanc.id,
        contaPagarId: lanc.tipo === 'debito' ? match.id : undefined,
        contaReceberId: lanc.tipo === 'credito' ? match.id : undefined,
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
