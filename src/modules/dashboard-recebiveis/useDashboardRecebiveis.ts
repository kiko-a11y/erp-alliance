import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

// ---------- Types ----------

export interface ResumoRecebiveis {
  totalEmAberto: number
  qtdEmAberto: number
  totalVencendoSemana: number
  qtdVencendoSemana: number
  totalInadimplente: number
  qtdInadimplente: number
  totalRecebidoMes: number
  qtdRecebidoMes: number
  totalSemNota: number
  qtdSemNota: number
}

export interface RecebiveisVencendoRow {
  id: string
  descricao: string
  valor: number
  valor_recebido: number
  data_prevista: string
  status: string
  nf_emitida: boolean
  numero_nf: string | null
  parcela_numero: number | null
  parcela_total: number | null
  cliente_nome: string
  projeto_nome: string
  bu_nome: string
}

export interface InadimplenteRow {
  id: string
  descricao: string
  valor: number
  valor_recebido: number
  data_prevista: string
  status: string
  dias_atraso: number
  nf_emitida: boolean
  numero_nf: string | null
  cliente_nome: string
  projeto_nome: string
  bu_nome: string
}

export interface ClienteResumo {
  cliente_id: string
  cliente_nome: string
  total: number
  recebido: number
  inadimplente: number
  count: number
  count_inadimplente: number
}

export interface HistoricoRecebimentoRow {
  id: string
  descricao: string
  valor: number
  valor_recebido: number
  data_prevista: string
  status: string
  nf_emitida: boolean
  numero_nf: string | null
  cliente_nome: string
  projeto_nome: string
}

// ---------- Helpers ----------

function getInicioSemana(): string {
  const now = new Date()
  const day = now.getDay()
  const diff = day === 0 ? -6 : 1 - day // segunda-feira
  const monday = new Date(now)
  monday.setDate(now.getDate() + diff)
  return monday.toISOString().split('T')[0]
}

function getFimSemana(): string {
  const inicio = getInicioSemana()
  const sunday = new Date(inicio)
  sunday.setDate(sunday.getDate() + 6)
  return sunday.toISOString().split('T')[0]
}

function getInicioMes(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
}

function getFimMes(): string {
  const now = new Date()
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
}

// ---------- Fetch: Resumo ----------

async function fetchResumoRecebiveis(): Promise<ResumoRecebiveis> {
  const hoje = new Date().toISOString().split('T')[0]
  const fimSemana = getFimSemana()
  const inicioMes = getInicioMes()
  const fimMes = getFimMes()

  // Buscar tudo de uma vez
  const { data, error } = await db
    .from('contas_receber')
    .select('id, valor, valor_recebido, status, data_prevista, nf_emitida')

  if (error) throw new Error(error.message)

  const rows = (data || []) as Array<{
    id: string
    valor: number
    valor_recebido: number
    status: string
    data_prevista: string
    nf_emitida: boolean
  }>

  let totalEmAberto = 0
  let qtdEmAberto = 0
  let totalVencendoSemana = 0
  let qtdVencendoSemana = 0
  let totalInadimplente = 0
  let qtdInadimplente = 0
  let totalRecebidoMes = 0
  let qtdRecebidoMes = 0
  let totalSemNota = 0
  let qtdSemNota = 0

  for (const r of rows) {
    const val = r.valor || 0
    const recebido = r.valor_recebido || 0
    const saldo = val - recebido
    const naoFinalizado = !['recebido', 'conciliado'].includes(r.status)

    // Em aberto (não recebido/conciliado)
    if (naoFinalizado) {
      totalEmAberto += saldo
      qtdEmAberto++

      // Vencendo esta semana
      if (r.data_prevista >= hoje && r.data_prevista <= fimSemana) {
        totalVencendoSemana += saldo
        qtdVencendoSemana++
      }

      // Inadimplente (vencido)
      if (r.data_prevista < hoje) {
        totalInadimplente += saldo
        qtdInadimplente++
      }

      // Sem nota fiscal (em aberto e sem NF)
      if (!r.nf_emitida) {
        totalSemNota += saldo
        qtdSemNota++
      }
    }

    // Recebido este mês (status recebido ou conciliado com data no mês)
    if (['recebido', 'conciliado'].includes(r.status)) {
      if (r.data_prevista >= inicioMes && r.data_prevista <= fimMes) {
        totalRecebidoMes += recebido || val
        qtdRecebidoMes++
      }
    }
  }

  return {
    totalEmAberto,
    qtdEmAberto,
    totalVencendoSemana,
    qtdVencendoSemana,
    totalInadimplente,
    qtdInadimplente,
    totalRecebidoMes,
    qtdRecebidoMes,
    totalSemNota,
    qtdSemNota,
  }
}

// ---------- Fetch: Vencendo esta semana ----------

async function fetchRecebiveisVencendo(): Promise<RecebiveisVencendoRow[]> {
  const hoje = new Date().toISOString().split('T')[0]
  const fimSemana = getFimSemana()

  const { data, error } = await db
    .from('contas_receber')
    .select(`
      id, descricao, valor, valor_recebido, data_prevista, status, nf_emitida, numero_nf,
      parcela_numero, parcela_total,
      clientes(razao_social),
      projetos(nome),
      business_units(nome)
    `)
    .in('status', ['a_faturar', 'faturado', 'a_receber'])
    .gte('data_prevista', hoje)
    .lte('data_prevista', fimSemana)
    .order('data_prevista', { ascending: true })

  if (error) throw new Error(error.message)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return ((data || []) as any[]).map((r) => ({
    id: r.id,
    descricao: r.descricao || '',
    valor: r.valor || 0,
    valor_recebido: r.valor_recebido || 0,
    data_prevista: r.data_prevista,
    status: r.status,
    nf_emitida: r.nf_emitida || false,
    numero_nf: r.numero_nf || null,
    parcela_numero: r.parcela_numero,
    parcela_total: r.parcela_total,
    cliente_nome: r.clientes?.razao_social || '—',
    projeto_nome: r.projetos?.nome || '—',
    bu_nome: r.business_units?.nome || '—',
  }))
}

// ---------- Fetch: Inadimplentes ----------

async function fetchInadimplentes(): Promise<InadimplenteRow[]> {
  const hoje = new Date().toISOString().split('T')[0]

  const { data, error } = await db
    .from('contas_receber')
    .select(`
      id, descricao, valor, valor_recebido, data_prevista, status, nf_emitida, numero_nf,
      clientes(razao_social),
      projetos(nome),
      business_units(nome)
    `)
    .in('status', ['a_faturar', 'faturado', 'a_receber'])
    .lt('data_prevista', hoje)
    .order('data_prevista', { ascending: true })

  if (error) throw new Error(error.message)

  const hojeDate = new Date(hoje)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return ((data || []) as any[]).map((r) => {
    const dataVenc = new Date(r.data_prevista)
    const diffMs = hojeDate.getTime() - dataVenc.getTime()
    const diasAtraso = Math.floor(diffMs / (1000 * 60 * 60 * 24))

    return {
      id: r.id,
      descricao: r.descricao || '',
      valor: r.valor || 0,
      valor_recebido: r.valor_recebido || 0,
      data_prevista: r.data_prevista,
      status: r.status,
      dias_atraso: diasAtraso,
      nf_emitida: r.nf_emitida || false,
      numero_nf: r.numero_nf || null,
      cliente_nome: r.clientes?.razao_social || '—',
      projeto_nome: r.projetos?.nome || '—',
      bu_nome: r.business_units?.nome || '—',
    }
  })
}

// ---------- Fetch: Resumo por cliente ----------

async function fetchResumoPorCliente(): Promise<ClienteResumo[]> {
  const hoje = new Date().toISOString().split('T')[0]

  const { data, error } = await db
    .from('contas_receber')
    .select('valor, valor_recebido, status, data_prevista, cliente_id, clientes(razao_social)')

  if (error) throw new Error(error.message)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = (data || []) as any[]

  const clienteMap = new Map<string, ClienteResumo>()

  for (const r of rows) {
    const clienteId = r.cliente_id || '_sem_cliente'
    const clienteNome = r.clientes?.razao_social || 'Sem cliente'
    const val = r.valor || 0
    const rec = r.valor_recebido || 0
    const naoRecebido = !['recebido', 'conciliado'].includes(r.status)
    const vencido = r.data_prevista && r.data_prevista < hoje && naoRecebido

    const entry = clienteMap.get(clienteId) || {
      cliente_id: clienteId,
      cliente_nome: clienteNome,
      total: 0,
      recebido: 0,
      inadimplente: 0,
      count: 0,
      count_inadimplente: 0,
    }

    entry.total += val
    entry.recebido += rec
    entry.count++

    if (vencido) {
      entry.inadimplente += val - rec
      entry.count_inadimplente++
    }

    clienteMap.set(clienteId, entry)
  }

  return Array.from(clienteMap.values()).sort((a, b) => b.total - a.total)
}

// ---------- Fetch: Historico de recebimentos ----------

async function fetchHistoricoRecebimentos(): Promise<HistoricoRecebimentoRow[]> {
  const { data, error } = await db
    .from('contas_receber')
    .select(`
      id, descricao, valor, valor_recebido, data_prevista, status, nf_emitida, numero_nf,
      clientes(razao_social),
      projetos(nome)
    `)
    .in('status', ['recebido', 'conciliado'])
    .order('data_prevista', { ascending: false })
    .limit(200)

  if (error) throw new Error(error.message)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return ((data || []) as any[]).map((r) => ({
    id: r.id,
    descricao: r.descricao || '',
    valor: r.valor || 0,
    valor_recebido: r.valor_recebido || 0,
    data_prevista: r.data_prevista,
    status: r.status,
    nf_emitida: r.nf_emitida || false,
    numero_nf: r.numero_nf || null,
    cliente_nome: r.clientes?.razao_social || '—',
    projeto_nome: r.projetos?.nome || '—',
  }))
}

// ---------- Fetch: Sem Nota Fiscal ----------

async function fetchSemNotaFiscal(): Promise<RecebiveisVencendoRow[]> {
  const { data, error } = await db
    .from('contas_receber')
    .select(`
      id, descricao, valor, valor_recebido, data_prevista, status, nf_emitida, numero_nf,
      parcela_numero, parcela_total,
      clientes(razao_social),
      projetos(nome),
      business_units(nome)
    `)
    .in('status', ['a_faturar', 'faturado', 'a_receber'])
    .eq('nf_emitida', false)
    .order('data_prevista', { ascending: true })

  if (error) throw new Error(error.message)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return ((data || []) as any[]).map((r) => ({
    id: r.id,
    descricao: r.descricao || '',
    valor: r.valor || 0,
    valor_recebido: r.valor_recebido || 0,
    data_prevista: r.data_prevista,
    status: r.status,
    nf_emitida: r.nf_emitida || false,
    numero_nf: r.numero_nf || null,
    parcela_numero: r.parcela_numero,
    parcela_total: r.parcela_total,
    cliente_nome: r.clientes?.razao_social || '—',
    projeto_nome: r.projetos?.nome || '—',
    bu_nome: r.business_units?.nome || '—',
  }))
}

// ---------- Hooks ----------

export function useResumoRecebiveis() {
  return useQuery({
    queryKey: ['dashboard-recebiveis-resumo'],
    queryFn: fetchResumoRecebiveis,
    staleTime: 1000 * 60 * 2,
  })
}

export function useRecebiveisVencendo() {
  return useQuery({
    queryKey: ['dashboard-recebiveis-vencendo'],
    queryFn: fetchRecebiveisVencendo,
    staleTime: 1000 * 60 * 2,
  })
}

export function useInadimplentes() {
  return useQuery({
    queryKey: ['dashboard-recebiveis-inadimplentes'],
    queryFn: fetchInadimplentes,
    staleTime: 1000 * 60 * 2,
  })
}

export function useResumoPorCliente() {
  return useQuery({
    queryKey: ['dashboard-recebiveis-por-cliente'],
    queryFn: fetchResumoPorCliente,
    staleTime: 1000 * 60 * 2,
  })
}

export function useHistoricoRecebimentos() {
  return useQuery({
    queryKey: ['dashboard-recebiveis-historico'],
    queryFn: fetchHistoricoRecebimentos,
    staleTime: 1000 * 60 * 2,
  })
}

export function useSemNotaFiscal() {
  return useQuery({
    queryKey: ['dashboard-recebiveis-sem-nf'],
    queryFn: fetchSemNotaFiscal,
    staleTime: 1000 * 60 * 2,
  })
}

// Badge count para sidebar
export function useCountInadimplentes(enabled = true) {
  return useQuery({
    queryKey: ['count-inadimplentes'],
    enabled,
    queryFn: async (): Promise<number> => {
      const hoje = new Date().toISOString().split('T')[0]
      const { count, error } = await db
        .from('contas_receber')
        .select('id', { count: 'exact', head: true })
        .in('status', ['a_faturar', 'faturado', 'a_receber'])
        .lt('data_prevista', hoje)

      if (error) throw new Error(error.message)
      return count || 0
    },
    staleTime: 1000 * 60 * 5,
  })
}
