import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

// ─── Types ──────────────────────────────────────────────

export type Agrupamento = 'semanal' | 'mensal'

export interface FluxoFiltros {
  dataInicio: string  // YYYY-MM-DD
  dataFim: string     // YYYY-MM-DD
  agrupamento: Agrupamento
  buId?: string
  projetoId?: string
  contaBancariaId?: string
  empresaId?: string
}

export interface PeriodoFluxo {
  chave: string           // "2026-W11" ou "2026-03"
  label: string           // "10-16 Mar" ou "Mar 2026"
  entradasPrevistas: number  // centavos
  entradasRealizadas: number
  saidasPrevistas: number
  saidasRealizadas: number
  saldoPeriodo: number
  saldoAcumulado: number
}

export interface FluxoResumo {
  totalEntradasPrevistas: number
  totalEntradasRealizadas: number
  totalSaidasPrevistas: number
  totalSaidasRealizadas: number
  saldoLiquido: number
  inadimplente: number  // vencido e não recebido
}

export interface LancamentoFluxo {
  id: string
  data: string
  tipo: 'entrada' | 'saida'
  descricao: string
  entidade: string  // fornecedor ou cliente
  projeto?: string
  bu?: string
  valor: number
  valorRealizado: number
  status: string
}

// ─── Status constants ───────────────────────────────────

const STATUS_SAIDA_PREVISTO = ['pendente', 'aprovado_gerente', 'aprovado_diretoria', 'processado']
const STATUS_SAIDA_REALIZADO = ['pago', 'parcial', 'conciliado']
const STATUS_ENTRADA_PREVISTO = ['a_faturar', 'faturado', 'a_receber']
const STATUS_ENTRADA_REALIZADO = ['recebido', 'conciliado']

// ─── Helpers ────────────────────────────────────────────

function getWeekKey(dateStr: string): string {
  const d = new Date(dateStr + 'T12:00:00')
  // ISO week number
  const tmp = new Date(d.getTime())
  tmp.setDate(tmp.getDate() + 3 - ((tmp.getDay() + 6) % 7))
  const week1 = new Date(tmp.getFullYear(), 0, 4)
  const weekNum = 1 + Math.round(((tmp.getTime() - week1.getTime()) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7)
  return `${tmp.getFullYear()}-W${String(weekNum).padStart(2, '0')}`
}

function getMonthKey(dateStr: string): string {
  return dateStr.substring(0, 7) // YYYY-MM
}

function getWeekLabel(weekKey: string): string {
  // "2026-W11" → find Monday of that week
  const [yearStr, wStr] = weekKey.split('-W')
  const year = parseInt(yearStr)
  const week = parseInt(wStr)
  // Jan 4 is always in week 1
  const jan4 = new Date(year, 0, 4)
  const dayOfWeek = jan4.getDay() || 7 // Monday=1
  const monday = new Date(jan4.getTime())
  monday.setDate(jan4.getDate() - dayOfWeek + 1 + (week - 1) * 7)
  const sunday = new Date(monday.getTime())
  sunday.setDate(monday.getDate() + 6)

  const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
  const d1 = monday.getDate()
  const d2 = sunday.getDate()
  const m1 = meses[monday.getMonth()]
  const m2 = meses[sunday.getMonth()]

  if (m1 === m2) {
    return `${d1}-${d2} ${m1}`
  }
  return `${d1} ${m1} - ${d2} ${m2}`
}

function getMonthLabel(monthKey: string): string {
  const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
  const [year, month] = monthKey.split('-')
  return `${meses[parseInt(month) - 1]} ${year}`
}

function generatePeriodKeys(dataInicio: string, dataFim: string, agrupamento: Agrupamento): string[] {
  const keys: string[] = []
  const start = new Date(dataInicio + 'T12:00:00')
  const end = new Date(dataFim + 'T12:00:00')

  if (agrupamento === 'mensal') {
    const current = new Date(start.getFullYear(), start.getMonth(), 1)
    while (current <= end) {
      keys.push(`${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}`)
      current.setMonth(current.getMonth() + 1)
    }
  } else {
    // Semanal: iterate day by day, collect unique week keys
    const seen = new Set<string>()
    const current = new Date(start.getTime())
    while (current <= end) {
      const key = getWeekKey(current.toISOString().substring(0, 10))
      if (!seen.has(key)) {
        seen.add(key)
        keys.push(key)
      }
      current.setDate(current.getDate() + 1)
    }
  }

  return keys
}

// ─── Main data fetcher ──────────────────────────────────

async function fetchFluxoCaixa(filtros: FluxoFiltros): Promise<{
  periodos: PeriodoFluxo[]
  resumo: FluxoResumo
}> {
  const { dataInicio, dataFim, agrupamento, buId, projetoId, contaBancariaId, empresaId } = filtros

  // Fetch contas a pagar
  let qPagar = supabase
    .from('contas_pagar')
    .select('id, valor, valor_pago, data_pagamento_desejada, data_pagamento_real, status, conta_bancaria_id')
    .gte('data_pagamento_desejada', dataInicio)
    .lte('data_pagamento_desejada', dataFim)

  if (buId) qPagar = qPagar.eq('bu_id', buId)
  if (projetoId) qPagar = qPagar.eq('projeto_id', projetoId)
  if (contaBancariaId) qPagar = qPagar.eq('conta_bancaria_id', contaBancariaId)
  if (empresaId) qPagar = qPagar.eq('empresa_id', empresaId)

  // Fetch contas a receber (entradas não têm conta_bancaria_id direto, mas recebimentos sim)
  let qReceber = supabase
    .from('contas_receber')
    .select('id, valor, valor_recebido, data_prevista, data_recebimento, status')
    .gte('data_prevista', dataInicio)
    .lte('data_prevista', dataFim)

  if (buId) qReceber = qReceber.eq('bu_id', buId)
  if (projetoId) qReceber = qReceber.eq('projeto_id', projetoId)
  if (empresaId) qReceber = qReceber.eq('empresa_id', empresaId)

  // Fetch transferências realizadas no período (se filtrando por conta)
  let qTransf = supabase
    .from('transferencias_bancarias')
    .select('id, conta_origem_id, conta_destino_id, valor, data_transferencia, status')
    .eq('status', 'realizada')
    .gte('data_transferencia', dataInicio)
    .lte('data_transferencia', dataFim)

  const [resPagar, resReceber, resTransf] = await Promise.all([qPagar, qReceber, qTransf])

  if (resPagar.error) throw resPagar.error
  if (resReceber.error) throw resReceber.error
  if (resTransf.error) throw resTransf.error

  const contasPagar = resPagar.data || []
  const contasReceber = resReceber.data || []
  const transferencias = resTransf.data || []

  // Build period map
  const getKey = agrupamento === 'mensal' ? getMonthKey : getWeekKey
  const getLabel = agrupamento === 'mensal' ? getMonthLabel : getWeekLabel
  const periodKeys = generatePeriodKeys(dataInicio, dataFim, agrupamento)

  const periodMap = new Map<string, Omit<PeriodoFluxo, 'saldoAcumulado'>>()
  for (const key of periodKeys) {
    periodMap.set(key, {
      chave: key,
      label: getLabel(key),
      entradasPrevistas: 0,
      entradasRealizadas: 0,
      saidasPrevistas: 0,
      saidasRealizadas: 0,
      saldoPeriodo: 0,
    })
  }

  // Aggregate contas a pagar
  for (const cp of contasPagar) {
    // Usar data real de pagamento quando disponível, senão data desejada
    const dataEfetiva = (cp as any).data_pagamento_real || cp.data_pagamento_desejada
    const key = getKey(dataEfetiva)
    const period = periodMap.get(key)
    if (!period) continue

    if (STATUS_SAIDA_PREVISTO.includes(cp.status)) {
      period.saidasPrevistas += cp.valor
    } else if (STATUS_SAIDA_REALIZADO.includes(cp.status)) {
      period.saidasRealizadas += cp.valor_pago || cp.valor
    }
  }

  // Aggregate contas a receber
  for (const cr of contasReceber) {
    // Usar data real de recebimento quando disponível, senão data prevista
    const dataEfetiva = (cr as any).data_recebimento || cr.data_prevista
    const key = getKey(dataEfetiva)
    const period = periodMap.get(key)
    if (!period) continue

    if (STATUS_ENTRADA_PREVISTO.includes(cr.status)) {
      period.entradasPrevistas += cr.valor
    } else if (STATUS_ENTRADA_REALIZADO.includes(cr.status)) {
      period.entradasRealizadas += cr.valor_recebido || cr.valor
    }
  }

  // Aggregate transferências
  // Na visão consolidada (sem filtro de conta), transferências se anulam
  // Na visão por conta, transferência = saída na origem + entrada no destino
  if (contaBancariaId) {
    for (const t of transferencias) {
      const key = getKey(t.data_transferencia)
      const period = periodMap.get(key)
      if (!period) continue

      if (t.conta_origem_id === contaBancariaId) {
        period.saidasRealizadas += t.valor
      }
      if (t.conta_destino_id === contaBancariaId) {
        period.entradasRealizadas += t.valor
      }
    }
  }

  // Calculate saldo per period and accumulated
  let saldoAcumulado = 0
  const periodos: PeriodoFluxo[] = []

  for (const key of periodKeys) {
    const p = periodMap.get(key)!
    p.saldoPeriodo =
      (p.entradasPrevistas + p.entradasRealizadas) -
      (p.saidasPrevistas + p.saidasRealizadas)
    saldoAcumulado += p.saldoPeriodo
    periodos.push({ ...p, saldoAcumulado })
  }

  // Resumo
  const totalEntradasPrevistas = periodos.reduce((s, p) => s + p.entradasPrevistas, 0)
  const totalEntradasRealizadas = periodos.reduce((s, p) => s + p.entradasRealizadas, 0)
  const totalSaidasPrevistas = periodos.reduce((s, p) => s + p.saidasPrevistas, 0)
  const totalSaidasRealizadas = periodos.reduce((s, p) => s + p.saidasRealizadas, 0)

  // Inadimplência: contas a receber vencidas e não recebidas
  const hoje = new Date().toISOString().substring(0, 10)
  const inadimplente = contasReceber
    .filter((cr) => cr.data_prevista < hoje && STATUS_ENTRADA_PREVISTO.includes(cr.status))
    .reduce((s, cr) => s + (cr.valor - (cr.valor_recebido || 0)), 0)

  return {
    periodos,
    resumo: {
      totalEntradasPrevistas,
      totalEntradasRealizadas,
      totalSaidasPrevistas,
      totalSaidasRealizadas,
      saldoLiquido: (totalEntradasPrevistas + totalEntradasRealizadas) - (totalSaidasPrevistas + totalSaidasRealizadas),
      inadimplente,
    },
  }
}

// ─── Detalhes (lancamentos individuais) ─────────────────

async function fetchFluxoDetalhes(filtros: FluxoFiltros): Promise<LancamentoFluxo[]> {
  const { dataInicio, dataFim, buId, projetoId, contaBancariaId, empresaId } = filtros

  let qPagar = supabase
    .from('contas_pagar')
    .select('id, descricao, valor, valor_pago, data_pagamento_desejada, data_pagamento_real, status, fornecedores(razao_social), projetos(nome), business_units(nome)')
    .gte('data_pagamento_desejada', dataInicio)
    .lte('data_pagamento_desejada', dataFim)
    .order('data_pagamento_desejada', { ascending: true })

  if (buId) qPagar = qPagar.eq('bu_id', buId)
  if (projetoId) qPagar = qPagar.eq('projeto_id', projetoId)
  if (contaBancariaId) qPagar = qPagar.eq('conta_bancaria_id', contaBancariaId)
  if (empresaId) qPagar = qPagar.eq('empresa_id', empresaId)

  let qReceber = supabase
    .from('contas_receber')
    .select('id, descricao, valor, valor_recebido, data_prevista, data_recebimento, status, clientes(razao_social), projetos(nome), business_units(nome)')
    .gte('data_prevista', dataInicio)
    .lte('data_prevista', dataFim)
    .order('data_prevista', { ascending: true })

  if (buId) qReceber = qReceber.eq('bu_id', buId)
  if (projetoId) qReceber = qReceber.eq('projeto_id', projetoId)
  if (empresaId) qReceber = qReceber.eq('empresa_id', empresaId)

  const queries: Promise<any>[] = [qPagar as any, qReceber as any]

  // Buscar transferências se filtrando por conta
  if (contaBancariaId) {
    const qTransf = supabase
      .from('transferencias_bancarias')
      .select('id, conta_origem_id, conta_destino_id, valor, data_transferencia, descricao, status, conta_origem:contas_bancarias!conta_origem_id(nome), conta_destino:contas_bancarias!conta_destino_id(nome)')
      .eq('status', 'realizada')
      .gte('data_transferencia', dataInicio)
      .lte('data_transferencia', dataFim)
    queries.push(qTransf as any)
  }

  const results = await Promise.all(queries)

  const resPagar = results[0]
  const resReceber = results[1]

  if (resPagar.error) throw resPagar.error
  if (resReceber.error) throw resReceber.error

  const lancamentos: LancamentoFluxo[] = []

  for (const cp of (resPagar.data || []) as any[]) {
    lancamentos.push({
      id: cp.id,
      data: cp.data_pagamento_real || cp.data_pagamento_desejada,
      tipo: 'saida',
      descricao: cp.descricao,
      entidade: cp.fornecedores?.razao_social || '—',
      projeto: cp.projetos?.nome,
      bu: cp.business_units?.nome,
      valor: cp.valor,
      valorRealizado: cp.valor_pago || 0,
      status: cp.status,
    })
  }

  for (const cr of (resReceber.data || []) as any[]) {
    lancamentos.push({
      id: cr.id,
      data: cr.data_recebimento || cr.data_prevista,
      tipo: 'entrada',
      descricao: cr.descricao,
      entidade: cr.clientes?.razao_social || '—',
      projeto: cr.projetos?.nome,
      bu: cr.business_units?.nome,
      valor: cr.valor,
      valorRealizado: cr.valor_recebido || 0,
      status: cr.status,
    })
  }

  // Incluir transferências como lançamentos quando filtrando por conta
  if (contaBancariaId && results[2]) {
    const resTransf = results[2]
    if (resTransf.error) throw resTransf.error
    for (const t of (resTransf.data || []) as any[]) {
      if (t.conta_origem_id === contaBancariaId) {
        lancamentos.push({
          id: t.id,
          data: t.data_transferencia,
          tipo: 'saida',
          descricao: t.descricao || 'Transferencia entre contas',
          entidade: `→ ${t.conta_destino?.nome || 'Outra conta'}`,
          valor: t.valor,
          valorRealizado: t.valor,
          status: 'transferencia',
        })
      }
      if (t.conta_destino_id === contaBancariaId) {
        lancamentos.push({
          id: t.id + '-dest',
          data: t.data_transferencia,
          tipo: 'entrada',
          descricao: t.descricao || 'Transferencia entre contas',
          entidade: `← ${t.conta_origem?.nome || 'Outra conta'}`,
          valor: t.valor,
          valorRealizado: t.valor,
          status: 'transferencia',
        })
      }
    }
  }

  // Sort by date
  lancamentos.sort((a, b) => a.data.localeCompare(b.data))

  return lancamentos
}

// ─── Hooks ──────────────────────────────────────────────

export function useFluxoCaixa(filtros: FluxoFiltros) {
  return useQuery({
    queryKey: ['fluxo-caixa', filtros],
    queryFn: () => fetchFluxoCaixa(filtros),
    enabled: !!filtros.dataInicio && !!filtros.dataFim,
  })
}

export function useFluxoDetalhes(filtros: FluxoFiltros) {
  return useQuery({
    queryKey: ['fluxo-caixa-detalhes', filtros],
    queryFn: () => fetchFluxoDetalhes(filtros),
    enabled: !!filtros.dataInicio && !!filtros.dataFim,
  })
}

// ─── Saldo por conta bancária ────────────────────────────

export interface SaldoConta {
  contaId: string
  nome: string
  bancoNome: string
  saldo: number // centavos
}

async function fetchSaldoPorConta(): Promise<SaldoConta[]> {
  // Buscar contas ativas (incluindo saldo_inicial)
  const { data: contas, error: errContas } = await supabase
    .from('contas_bancarias')
    .select('id, nome, banco_nome, saldo_inicial')
    .eq('ativa', true)
    .order('nome')

  if (errContas) throw errContas
  if (!contas || contas.length === 0) return []

  // Buscar saídas realizadas (contas a pagar pagas/conciliadas)
  const { data: saidas, error: errSaidas } = await supabase
    .from('contas_pagar')
    .select('conta_bancaria_id, valor_pago, valor, status')
    .in('status', ['pago', 'conciliado'])
    .not('conta_bancaria_id', 'is', null)

  if (errSaidas) throw errSaidas

  // Buscar entradas realizadas (recebimentos)
  const { data: entradas, error: errEntradas } = await supabase
    .from('recebimentos')
    .select('conta_bancaria_id, valor')
    .not('conta_bancaria_id', 'is', null)

  if (errEntradas) throw errEntradas

  // Buscar transferências realizadas
  const { data: transferencias, error: errTransf } = await supabase
    .from('transferencias_bancarias')
    .select('conta_origem_id, conta_destino_id, valor')
    .eq('status', 'realizada')

  if (errTransf) throw errTransf

  // Calcular saldo por conta (partindo do saldo_inicial)
  const saldoMap = new Map<string, number>()
  for (const c of contas as Array<{ id: string; nome: string; banco_nome: string; saldo_inicial?: number }>) {
    saldoMap.set(c.id, c.saldo_inicial ?? 0)
  }

  // Saídas: diminuem saldo
  for (const s of (saidas || [])) {
    if (!s.conta_bancaria_id) continue
    const current = saldoMap.get(s.conta_bancaria_id) ?? 0
    saldoMap.set(s.conta_bancaria_id, current - (s.valor_pago || s.valor))
  }

  // Entradas: aumentam saldo
  for (const e of (entradas || [])) {
    if (!e.conta_bancaria_id) continue
    const current = saldoMap.get(e.conta_bancaria_id) ?? 0
    saldoMap.set(e.conta_bancaria_id, current + e.valor)
  }

  // Transferências: saída na origem, entrada no destino
  for (const t of (transferencias || [])) {
    const sOrigem = saldoMap.get(t.conta_origem_id)
    if (sOrigem !== undefined) saldoMap.set(t.conta_origem_id, sOrigem - t.valor)
    const sDestino = saldoMap.get(t.conta_destino_id)
    if (sDestino !== undefined) saldoMap.set(t.conta_destino_id, sDestino + t.valor)
  }

  return contas.map((c) => ({
    contaId: c.id,
    nome: c.nome,
    bancoNome: c.banco_nome,
    saldo: saldoMap.get(c.id) || 0,
  }))
}

export function useSaldoPorConta() {
  return useQuery({
    queryKey: ['saldo-por-conta'],
    queryFn: fetchSaldoPorConta,
  })
}
