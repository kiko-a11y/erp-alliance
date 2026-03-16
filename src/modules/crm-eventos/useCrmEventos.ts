import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

// ---------- Types ----------

export interface CrmEventosFilters {
  busca?: string
  evento_ids?: string[]
  bu_id?: string
  sexo?: string
  data_inicio?: string
  data_fim?: string
  page: number
  pageSize: number
}

interface PublicoRow {
  id: string
  cpf: string
  nome: string
  email: string | null
  telefone: string | null
  sexo: string | null
  data_nascimento: string | null
  cidade: string | null
  estado: string | null
  tags: string[] | null
  total_ingressos: number
  total_gasto: number
  primeiro_evento_data: string | null
  ultimo_evento_data: string | null
  created_at: string
}

interface IngressoRow {
  id: string
  publico_id: string
  sympla_evento_id: string
  order_id: string
  order_date: string
  ticket_name: string | null
  ticket_price: number
  status: string | null
  checkin: boolean
  sympla_eventos: {
    nome: string
    start_date: string | null
  } | null
}

interface PublicoListResult {
  data: PublicoRow[]
  count: number
}

interface PublicoDetailResult {
  publico: PublicoRow
  ingressos: IngressoRow[]
}

interface BiKPIs {
  totalPublico: number
  ticketMedio: number
  taxaCheckin: number
  recorrenciaMedia: number
}

interface SexoDistribuicao {
  sexo: string
  count: number
}

interface FaixaEtaria {
  faixa: string
  count: number
}

interface EvolucaoMes {
  mes: string
  total: number
}

interface TopEvento {
  nome: string
  total: number
}

// ---------- Helpers ----------

function calcularIdade(dataNascimento: string): number {
  const hoje = new Date()
  const nasc = new Date(dataNascimento)
  let idade = hoje.getFullYear() - nasc.getFullYear()
  const mesAtual = hoje.getMonth()
  const mesNasc = nasc.getMonth()
  if (mesAtual < mesNasc || (mesAtual === mesNasc && hoje.getDate() < nasc.getDate())) {
    idade--
  }
  return idade
}

function getFaixaEtaria(idade: number): string {
  if (idade < 18) return '<18'
  if (idade <= 25) return '18-25'
  if (idade <= 35) return '26-35'
  if (idade <= 45) return '36-45'
  if (idade <= 55) return '46-55'
  return '56+'
}

async function resolvePublicoIdsByEventos(eventoIds: string[]): Promise<string[]> {
  const { data } = await db
    .from('publico_ingressos')
    .select('publico_id')
    .in('sympla_evento_id', eventoIds)

  if (!data || data.length === 0) return []
  const ids = [...new Set((data as Array<{ publico_id: string }>).map((r) => r.publico_id))]
  return ids
}

async function resolvePublicoIdsByBU(buId: string): Promise<string[]> {
  // Buscar eventos dessa BU
  const { data: eventos } = await db
    .from('sympla_eventos')
    .select('id')
    .eq('bu_id', buId)

  if (!eventos || eventos.length === 0) return []
  const eventoIds = (eventos as Array<{ id: string }>).map((e) => e.id)

  return resolvePublicoIdsByEventos(eventoIds)
}

// ---------- Fetch Functions ----------

async function fetchPublicoList(filters: CrmEventosFilters): Promise<PublicoListResult> {
  // Resolve indirect filters (evento_ids, bu_id)
  let publicoIdFilter: string[] | undefined

  if (filters.evento_ids && filters.evento_ids.length > 0) {
    publicoIdFilter = await resolvePublicoIdsByEventos(filters.evento_ids)
    if (publicoIdFilter.length === 0) return { data: [], count: 0 }
  }

  if (filters.bu_id) {
    const buPublicoIds = await resolvePublicoIdsByBU(filters.bu_id)
    if (buPublicoIds.length === 0) return { data: [], count: 0 }
    if (publicoIdFilter) {
      // Intersect with evento filter
      const set = new Set(buPublicoIds)
      publicoIdFilter = publicoIdFilter.filter((id) => set.has(id))
      if (publicoIdFilter.length === 0) return { data: [], count: 0 }
    } else {
      publicoIdFilter = buPublicoIds
    }
  }

  let query = db
    .from('publico')
    .select('*', { count: 'exact' })

  // Busca textual
  if (filters.busca) {
    const term = filters.busca.replace(/[%_]/g, '')
    query = query.or(
      `nome.ilike.%${term}%,cpf.ilike.%${term}%,email.ilike.%${term}%`
    )
  }

  // Filtro por publico IDs (evento/BU)
  if (publicoIdFilter) {
    query = query.in('id', publicoIdFilter)
  }

  // Filtro por sexo
  if (filters.sexo) {
    query = query.eq('sexo', filters.sexo)
  }

  // Filtro por data
  if (filters.data_inicio) {
    query = query.gte('ultimo_evento_data', filters.data_inicio)
  }
  if (filters.data_fim) {
    query = query.lte('ultimo_evento_data', filters.data_fim)
  }

  // Ordenacao
  query = query.order('ultimo_evento_data', { ascending: false, nullsFirst: false })

  // Paginacao
  const from = (filters.page - 1) * filters.pageSize
  const to = from + filters.pageSize - 1
  query = query.range(from, to)

  const { data, error, count } = await query
  if (error) throw new Error(error.message)

  return {
    data: (data ?? []) as PublicoRow[],
    count: count ?? 0,
  }
}

async function fetchPublicoDetail(cpf: string): Promise<PublicoDetailResult> {
  const { data: publico, error: pubError } = await db
    .from('publico')
    .select('*')
    .eq('cpf', cpf)
    .single()

  if (pubError) throw new Error(pubError.message)
  if (!publico) throw new Error('Pessoa nao encontrada')

  const { data: ingressos, error: ingError } = await db
    .from('publico_ingressos')
    .select('*, sympla_eventos(nome, start_date)')
    .eq('publico_id', (publico as PublicoRow).id)
    .order('order_date', { ascending: false })

  if (ingError) throw new Error(ingError.message)

  return {
    publico: publico as PublicoRow,
    ingressos: (ingressos ?? []) as IngressoRow[],
  }
}

async function fetchEventosSelect(): Promise<Array<{ id: string; nome: string; start_date: string | null }>> {
  const { data, error } = await db
    .from('sympla_eventos')
    .select('id, nome, start_date')
    .order('start_date', { ascending: false })

  if (error) throw new Error(error.message)
  return (data ?? []) as Array<{ id: string; nome: string; start_date: string | null }>
}

async function fetchBiKPIs(
  filters: Omit<CrmEventosFilters, 'page' | 'pageSize'>
): Promise<BiKPIs> {
  // Resolve publico IDs para filtro
  let publicoIdFilter: string[] | undefined

  if (filters.evento_ids && filters.evento_ids.length > 0) {
    publicoIdFilter = await resolvePublicoIdsByEventos(filters.evento_ids)
    if (publicoIdFilter.length === 0) {
      return { totalPublico: 0, ticketMedio: 0, taxaCheckin: 0, recorrenciaMedia: 0 }
    }
  }

  if (filters.bu_id) {
    const buPublicoIds = await resolvePublicoIdsByBU(filters.bu_id)
    if (buPublicoIds.length === 0) {
      return { totalPublico: 0, ticketMedio: 0, taxaCheckin: 0, recorrenciaMedia: 0 }
    }
    if (publicoIdFilter) {
      const set = new Set(buPublicoIds)
      publicoIdFilter = publicoIdFilter.filter((id) => set.has(id))
      if (publicoIdFilter.length === 0) {
        return { totalPublico: 0, ticketMedio: 0, taxaCheckin: 0, recorrenciaMedia: 0 }
      }
    } else {
      publicoIdFilter = buPublicoIds
    }
  }

  // Buscar ingressos
  let ingressosQuery = db
    .from('publico_ingressos')
    .select('publico_id, ticket_price, checkin')
    .limit(10000)

  if (publicoIdFilter) {
    ingressosQuery = ingressosQuery.in('publico_id', publicoIdFilter)
  }

  if (filters.data_inicio) {
    ingressosQuery = ingressosQuery.gte('order_date', filters.data_inicio)
  }
  if (filters.data_fim) {
    ingressosQuery = ingressosQuery.lte('order_date', filters.data_fim)
  }

  const { data: ingressos, error: ingErr } = await ingressosQuery
  if (ingErr) throw new Error(ingErr.message)

  const rows = (ingressos ?? []) as Array<{ publico_id: string; ticket_price: number; checkin: boolean }>

  if (rows.length === 0) {
    return { totalPublico: 0, ticketMedio: 0, taxaCheckin: 0, recorrenciaMedia: 0 }
  }

  // Total publico unico
  const publicoIds = new Set(rows.map((r) => r.publico_id))
  const totalPublico = publicoIds.size

  // Ticket medio
  const totalTicket = rows.reduce((sum, r) => sum + (r.ticket_price || 0), 0)
  const ticketMedio = rows.length > 0 ? Math.round(totalTicket / rows.length) : 0

  // Taxa checkin
  const checkins = rows.filter((r) => r.checkin).length
  const taxaCheckin = rows.length > 0 ? Math.round((checkins / rows.length) * 1000) / 10 : 0

  // Recorrencia media - buscar do publico
  let publicoQuery = db
    .from('publico')
    .select('total_ingressos')
    .limit(10000)

  if (publicoIdFilter) {
    publicoQuery = publicoQuery.in('id', publicoIdFilter)
  }

  if (filters.sexo) {
    publicoQuery = publicoQuery.eq('sexo', filters.sexo)
  }

  if (filters.busca) {
    const term = filters.busca.replace(/[%_]/g, '')
    publicoQuery = publicoQuery.or(
      `nome.ilike.%${term}%,cpf.ilike.%${term}%,email.ilike.%${term}%`
    )
  }

  const { data: publicoRows, error: pubErr } = await publicoQuery
  if (pubErr) throw new Error(pubErr.message)

  const pubData = (publicoRows ?? []) as Array<{ total_ingressos: number }>
  const totalIngressos = pubData.reduce((sum, r) => sum + (r.total_ingressos || 0), 0)
  const recorrenciaMedia = pubData.length > 0
    ? Math.round((totalIngressos / pubData.length) * 10) / 10
    : 0

  return { totalPublico, ticketMedio, taxaCheckin, recorrenciaMedia }
}

async function fetchDistribuicaoSexo(
  filters: Omit<CrmEventosFilters, 'page' | 'pageSize'>
): Promise<SexoDistribuicao[]> {
  let publicoIdFilter: string[] | undefined

  if (filters.evento_ids && filters.evento_ids.length > 0) {
    publicoIdFilter = await resolvePublicoIdsByEventos(filters.evento_ids)
    if (publicoIdFilter.length === 0) return []
  }

  if (filters.bu_id) {
    const buPublicoIds = await resolvePublicoIdsByBU(filters.bu_id)
    if (buPublicoIds.length === 0) return []
    if (publicoIdFilter) {
      const set = new Set(buPublicoIds)
      publicoIdFilter = publicoIdFilter.filter((id) => set.has(id))
      if (publicoIdFilter.length === 0) return []
    } else {
      publicoIdFilter = buPublicoIds
    }
  }

  let query = db
    .from('publico')
    .select('sexo')
    .limit(10000)

  if (publicoIdFilter) query = query.in('id', publicoIdFilter)
  if (filters.sexo) query = query.eq('sexo', filters.sexo)
  if (filters.busca) {
    const term = filters.busca.replace(/[%_]/g, '')
    query = query.or(`nome.ilike.%${term}%,cpf.ilike.%${term}%,email.ilike.%${term}%`)
  }
  if (filters.data_inicio) query = query.gte('ultimo_evento_data', filters.data_inicio)
  if (filters.data_fim) query = query.lte('ultimo_evento_data', filters.data_fim)

  const { data, error } = await query
  if (error) throw new Error(error.message)

  const rows = (data ?? []) as Array<{ sexo: string | null }>
  const counts: Record<string, number> = {}
  for (const row of rows) {
    const s = row.sexo || 'NI'
    counts[s] = (counts[s] || 0) + 1
  }

  return Object.entries(counts).map(([sexo, count]) => ({ sexo, count }))
}

async function fetchFaixaEtaria(
  filters: Omit<CrmEventosFilters, 'page' | 'pageSize'>
): Promise<FaixaEtaria[]> {
  let publicoIdFilter: string[] | undefined

  if (filters.evento_ids && filters.evento_ids.length > 0) {
    publicoIdFilter = await resolvePublicoIdsByEventos(filters.evento_ids)
    if (publicoIdFilter.length === 0) return []
  }

  if (filters.bu_id) {
    const buPublicoIds = await resolvePublicoIdsByBU(filters.bu_id)
    if (buPublicoIds.length === 0) return []
    if (publicoIdFilter) {
      const set = new Set(buPublicoIds)
      publicoIdFilter = publicoIdFilter.filter((id) => set.has(id))
      if (publicoIdFilter.length === 0) return []
    } else {
      publicoIdFilter = buPublicoIds
    }
  }

  let query = db
    .from('publico')
    .select('data_nascimento')
    .not('data_nascimento', 'is', null)
    .limit(10000)

  if (publicoIdFilter) query = query.in('id', publicoIdFilter)
  if (filters.sexo) query = query.eq('sexo', filters.sexo)
  if (filters.busca) {
    const term = filters.busca.replace(/[%_]/g, '')
    query = query.or(`nome.ilike.%${term}%,cpf.ilike.%${term}%,email.ilike.%${term}%`)
  }
  if (filters.data_inicio) query = query.gte('ultimo_evento_data', filters.data_inicio)
  if (filters.data_fim) query = query.lte('ultimo_evento_data', filters.data_fim)

  const { data, error } = await query
  if (error) throw new Error(error.message)

  const rows = (data ?? []) as Array<{ data_nascimento: string }>
  const faixas: Record<string, number> = {
    '<18': 0,
    '18-25': 0,
    '26-35': 0,
    '36-45': 0,
    '46-55': 0,
    '56+': 0,
  }

  for (const row of rows) {
    const idade = calcularIdade(row.data_nascimento)
    const faixa = getFaixaEtaria(idade)
    faixas[faixa] = (faixas[faixa] || 0) + 1
  }

  return Object.entries(faixas)
    .filter(([, count]) => count > 0)
    .map(([faixa, count]) => ({ faixa, count }))
}

async function fetchEvolucaoPublico(
  filters: Omit<CrmEventosFilters, 'page' | 'pageSize'>
): Promise<EvolucaoMes[]> {
  let publicoIdFilter: string[] | undefined

  if (filters.evento_ids && filters.evento_ids.length > 0) {
    publicoIdFilter = await resolvePublicoIdsByEventos(filters.evento_ids)
    if (publicoIdFilter.length === 0) return []
  }

  if (filters.bu_id) {
    const buPublicoIds = await resolvePublicoIdsByBU(filters.bu_id)
    if (buPublicoIds.length === 0) return []
    if (publicoIdFilter) {
      const set = new Set(buPublicoIds)
      publicoIdFilter = publicoIdFilter.filter((id) => set.has(id))
      if (publicoIdFilter.length === 0) return []
    } else {
      publicoIdFilter = buPublicoIds
    }
  }

  let query = db
    .from('publico_ingressos')
    .select('publico_id, order_date')
    .limit(10000)

  if (publicoIdFilter) query = query.in('publico_id', publicoIdFilter)
  if (filters.data_inicio) query = query.gte('order_date', filters.data_inicio)
  if (filters.data_fim) query = query.lte('order_date', filters.data_fim)

  const { data, error } = await query
  if (error) throw new Error(error.message)

  const rows = (data ?? []) as Array<{ publico_id: string; order_date: string }>

  // Agrupar por mes, contando publico_id distintos
  const mesMap: Record<string, Set<string>> = {}
  for (const row of rows) {
    if (!row.order_date) continue
    const mes = row.order_date.substring(0, 7) // YYYY-MM
    if (!mesMap[mes]) mesMap[mes] = new Set()
    mesMap[mes].add(row.publico_id)
  }

  return Object.entries(mesMap)
    .map(([mes, ids]) => ({ mes, total: ids.size }))
    .sort((a, b) => a.mes.localeCompare(b.mes))
}

async function fetchTopEventosFaturamento(
  filters: Omit<CrmEventosFilters, 'page' | 'pageSize'>
): Promise<TopEvento[]> {
  let query = db
    .from('publico_ingressos')
    .select('sympla_evento_id, ticket_price, sympla_eventos(nome)')
    .limit(10000)

  if (filters.evento_ids && filters.evento_ids.length > 0) {
    query = query.in('sympla_evento_id', filters.evento_ids)
  }

  if (filters.data_inicio) query = query.gte('order_date', filters.data_inicio)
  if (filters.data_fim) query = query.lte('order_date', filters.data_fim)

  const { data, error } = await query
  if (error) throw new Error(error.message)

  const rows = (data ?? []) as Array<{
    sympla_evento_id: string
    ticket_price: number
    sympla_eventos: { nome: string } | null
  }>

  // Filtrar por BU se necessario (via publico_ids)
  // Para top eventos, filtrar direto por evento_ids do BU
  let eventoIdsFromBU: string[] | undefined
  if (filters.bu_id) {
    const { data: eventos } = await db
      .from('sympla_eventos')
      .select('id')
      .eq('bu_id', filters.bu_id)

    if (!eventos || eventos.length === 0) return []
    eventoIdsFromBU = (eventos as Array<{ id: string }>).map((e) => e.id)
  }

  // Agrupar por evento
  const eventoMap: Record<string, { nome: string; total: number }> = {}
  for (const row of rows) {
    if (eventoIdsFromBU && !eventoIdsFromBU.includes(row.sympla_evento_id)) continue
    const key = row.sympla_evento_id
    if (!eventoMap[key]) {
      eventoMap[key] = {
        nome: row.sympla_eventos?.nome || 'Evento desconhecido',
        total: 0,
      }
    }
    eventoMap[key].total += row.ticket_price || 0
  }

  return Object.values(eventoMap)
    .sort((a, b) => b.total - a.total)
    .slice(0, 10)
}

// ---------- Hooks ----------

export function usePublicoList(filters: CrmEventosFilters) {
  return useQuery({
    queryKey: ['crm-publico', filters],
    queryFn: () => fetchPublicoList(filters),
  })
}

export function usePublicoDetail(cpf?: string) {
  return useQuery({
    queryKey: ['crm-publico-detail', cpf],
    queryFn: () => fetchPublicoDetail(cpf!),
    enabled: !!cpf,
  })
}

export function useEventosSelect() {
  return useQuery({
    queryKey: ['sympla-eventos-select'],
    queryFn: fetchEventosSelect,
    staleTime: 5 * 60 * 1000,
  })
}

export function useBiEventosKPIs(
  filters: Omit<CrmEventosFilters, 'page' | 'pageSize'>
) {
  return useQuery({
    queryKey: ['crm-bi-kpis', filters],
    queryFn: () => fetchBiKPIs(filters),
  })
}

export function useBiDistribuicaoSexo(
  filters: Omit<CrmEventosFilters, 'page' | 'pageSize'>
) {
  return useQuery({
    queryKey: ['crm-bi-sexo', filters],
    queryFn: () => fetchDistribuicaoSexo(filters),
  })
}

export function useBiFaixaEtaria(
  filters: Omit<CrmEventosFilters, 'page' | 'pageSize'>
) {
  return useQuery({
    queryKey: ['crm-bi-faixa-etaria', filters],
    queryFn: () => fetchFaixaEtaria(filters),
  })
}

export function useBiEvolucaoPublico(
  filters: Omit<CrmEventosFilters, 'page' | 'pageSize'>
) {
  return useQuery({
    queryKey: ['crm-bi-evolucao', filters],
    queryFn: () => fetchEvolucaoPublico(filters),
  })
}

export function useBiTopEventosFaturamento(
  filters: Omit<CrmEventosFilters, 'page' | 'pageSize'>
) {
  return useQuery({
    queryKey: ['crm-bi-top-eventos', filters],
    queryFn: () => fetchTopEventosFaturamento(filters),
  })
}
