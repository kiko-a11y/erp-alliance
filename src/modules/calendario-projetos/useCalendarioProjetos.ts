import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

// ---------- Types ----------

export interface ProjetoCalendario {
  id: string
  nome: string
  status: string
  bu_id: string
  bu_nome: string
  tipo_bu: string
  cliente: string | null
  responsavel: string | null
  /** Todas as datas deste projeto (de projeto_datas ou data_inicio/data_fim) */
  datas: string[]
}

export interface BUOption {
  id: string
  nome: string
  tipo_bu: string
}

export interface DiaCalendario {
  projetos: ProjetoCalendario[]
}

// ---------- Fetch ----------

async function fetchProjetosCalendario(
  mes: number,
  ano: number,
  buIds?: string[]
): Promise<Record<string, ProjetoCalendario[]>> {
  // Datas do mês
  const inicioMes = `${ano}-${String(mes).padStart(2, '0')}-01`
  const ultimoDia = new Date(ano, mes, 0).getDate()
  const fimMes = `${ano}-${String(mes).padStart(2, '0')}-${String(ultimoDia).padStart(2, '0')}`

  // 1) Buscar projetos com multiplas_datas que têm datas neste mês
  const { data: datasMulti, error: errMulti } = await db
    .from('projeto_datas')
    .select(`
      data,
      projeto:projetos(
        id, nome, status, bu_id, multiplas_datas,
        clientes(razao_social),
        business_units(nome, tipo_bu),
        responsavel:users!projetos_responsavel_id_fkey(nome)
      )
    `)
    .gte('data', inicioMes)
    .lte('data', fimMes)
    .order('data', { ascending: true })

  if (errMulti) throw errMulti

  // 2) Buscar projetos single-date (data_inicio ou data_fim dentro do mês)
  // Usa OR: data_inicio está no range OU data_fim está no range
  let querySingle = db
    .from('projetos')
    .select(`
      id, nome, status, bu_id, data_inicio, data_fim, multiplas_datas,
      clientes(razao_social),
      business_units(nome, tipo_bu),
      responsavel:users!projetos_responsavel_id_fkey(nome)
    `)
    .eq('multiplas_datas', false)
    .or(
      `and(data_inicio.gte.${inicioMes},data_inicio.lte.${fimMes}),and(data_fim.gte.${inicioMes},data_fim.lte.${fimMes})`
    )

  if (buIds && buIds.length > 0) {
    querySingle = querySingle.in('bu_id', buIds)
  }

  const { data: projetosSingle, error: errSingle } = await querySingle

  if (errSingle) throw errSingle

  // Mapear projetos por data
  const resultado: Record<string, ProjetoCalendario[]> = {}

  const addToDia = (dataStr: string, proj: ProjetoCalendario) => {
    if (!resultado[dataStr]) resultado[dataStr] = []
    // Evitar duplicata
    if (!resultado[dataStr].some((p) => p.id === proj.id)) {
      resultado[dataStr].push(proj)
    }
  }

  // Coletar IDs de projetos multi-data para buscar todas as datas
  const projetoIdsMulti = new Set<string>()
  for (const item of (datasMulti || []) as any[]) {
    if (item.projeto?.id) {
      if (buIds && buIds.length > 0 && !buIds.includes(item.projeto.bu_id)) continue
      projetoIdsMulti.add(item.projeto.id)
    }
  }

  // Buscar TODAS as datas desses projetos (para mostrar no painel lateral)
  let todasDatasMulti: Record<string, string[]> = {}
  if (projetoIdsMulti.size > 0) {
    const { data: allDatas } = await db
      .from('projeto_datas')
      .select('projeto_id, data')
      .in('projeto_id', Array.from(projetoIdsMulti))
      .order('data', { ascending: true })

    for (const d of (allDatas || []) as any[]) {
      if (!todasDatasMulti[d.projeto_id]) todasDatasMulti[d.projeto_id] = []
      todasDatasMulti[d.projeto_id].push(d.data)
    }
  }

  // Processar multi-datas
  for (const item of (datasMulti || []) as any[]) {
    const proj = item.projeto
    if (!proj) continue

    // Filtrar por BU se especificado
    if (buIds && buIds.length > 0 && !buIds.includes(proj.bu_id)) continue

    const projetoCal: ProjetoCalendario = {
      id: proj.id,
      nome: proj.nome,
      status: proj.status,
      bu_id: proj.bu_id,
      bu_nome: proj.business_units?.nome || '',
      tipo_bu: proj.business_units?.tipo_bu || '',
      cliente: proj.clientes?.razao_social || null,
      responsavel: proj.responsavel?.nome || null,
      datas: todasDatasMulti[proj.id] || [item.data],
    }

    addToDia(item.data, projetoCal)
  }

  // Processar single-date
  for (const proj of (projetosSingle || []) as any[]) {
    const projetoCal: ProjetoCalendario = {
      id: proj.id,
      nome: proj.nome,
      status: proj.status,
      bu_id: proj.bu_id,
      bu_nome: proj.business_units?.nome || '',
      tipo_bu: proj.business_units?.tipo_bu || '',
      cliente: proj.clientes?.razao_social || null,
      responsavel: proj.responsavel?.nome || null,
      datas: [proj.data_inicio, proj.data_fim].filter(Boolean),
    }

    // data_inicio
    if (proj.data_inicio && proj.data_inicio >= inicioMes && proj.data_inicio <= fimMes) {
      addToDia(proj.data_inicio, projetoCal)
    }

    // data_fim (se diferente de data_inicio)
    if (proj.data_fim && proj.data_fim >= inicioMes && proj.data_fim <= fimMes && proj.data_fim !== proj.data_inicio) {
      addToDia(proj.data_fim, projetoCal)
    }
  }

  return resultado
}

async function fetchBUs(): Promise<BUOption[]> {
  const { data, error } = await db
    .from('business_units')
    .select('id, nome, tipo_bu')
    .eq('ativo', true)
    .order('nome', { ascending: true })

  if (error) throw error
  return (data || []) as BUOption[]
}

// ---------- Hooks ----------

export function useCalendarioProjetos(mes: number, ano: number, buIds?: string[]) {
  return useQuery({
    queryKey: ['calendario-projetos', mes, ano, buIds],
    queryFn: () => fetchProjetosCalendario(mes, ano, buIds),
  })
}

export function useBUsAtivas() {
  return useQuery({
    queryKey: ['business-units-ativas'],
    queryFn: fetchBUs,
    staleTime: 5 * 60 * 1000,
  })
}
