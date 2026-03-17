import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

// ─── Types ──────────────────────────────────────────────

export interface MinhaContaPagarRow {
  id: string
  descricao: string
  valor: number
  data_pagamento_desejada: string | null
  status: string
  numero_programacao?: string
  fornecedor_nome: string
  projeto_nome: string
}

export interface MeuItemOrcamento {
  id: string
  projeto_id: string
  projeto_nome: string
  subgrupo_nome: string
  descricao: string
  qtd_orcado: number
  dias_orcado: number
  valor_unitario_orcado: number
  qtd_realizado: number
  dias_realizado: number
  valor_unitario_realizado: number
  status_item: string
}

export interface TopItem {
  nome: string
  valor: number
  count: number
}

export interface MeuPainelKPIs {
  totalProgramado: number
  totalProgramadoCount: number
  topGrupos: TopItem[]
  topFornecedores: TopItem[]
}

// ─── Helpers ────────────────────────────────────────────

function mesRange(mesAno: string): { inicio: string; fim: string } {
  const [year, month] = mesAno.split('-').map(Number)
  const inicio = `${year}-${String(month).padStart(2, '0')}-01`
  const lastDay = new Date(year, month, 0).getDate()
  const fim = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
  return { inicio, fim }
}

// ─── Fetch: Minhas Contas a Pagar ───────────────────────

async function fetchMinhasContas(userId: string, mesAno: string): Promise<MinhaContaPagarRow[]> {
  const { inicio, fim } = mesRange(mesAno)

  const { data, error } = await db
    .from('contas_pagar')
    .select(`
      id, descricao, valor, data_pagamento_desejada, status, numero_programacao,
      fornecedores(razao_social),
      projetos(nome)
    `)
    .eq('created_by', userId)
    .gte('data_pagamento_desejada', inicio)
    .lte('data_pagamento_desejada', fim)
    .order('data_pagamento_desejada', { ascending: true })

  if (error) throw new Error(error.message)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return ((data || []) as any[]).map((r) => ({
    id: r.id,
    descricao: r.descricao || '',
    valor: r.valor || 0,
    data_pagamento_desejada: r.data_pagamento_desejada,
    status: r.status,
    numero_programacao: r.numero_programacao,
    fornecedor_nome: r.fornecedores?.razao_social || '—',
    projeto_nome: r.projetos?.nome || '—',
  }))
}

export function useMinhasContasPagar(userId: string | undefined, mesAno: string) {
  return useQuery({
    queryKey: ['meu-painel-contas', userId, mesAno],
    queryFn: () => fetchMinhasContas(userId!, mesAno),
    enabled: !!userId,
  })
}

// ─── Fetch: Meus Itens de Orcamento ────────────────────

async function fetchMeusItens(userId: string): Promise<MeuItemOrcamento[]> {
  const { data, error } = await db
    .from('projeto_itens_orcamento')
    .select(`
      id, projeto_id, descricao,
      qtd_orcado, dias_orcado, valor_unitario_orcado,
      qtd_realizado, dias_realizado, valor_unitario_realizado,
      status_item,
      projeto_subgrupos(nome),
      projetos(nome)
    `)
    .eq('responsavel_id', userId)
    .eq('is_template_row', false)
    .order('projeto_id')
    .order('ordem', { ascending: true })

  if (error) throw new Error(error.message)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return ((data || []) as any[]).map((r) => ({
    id: r.id,
    projeto_id: r.projeto_id,
    projeto_nome: r.projetos?.nome || '—',
    subgrupo_nome: r.projeto_subgrupos?.nome || '—',
    descricao: r.descricao || '',
    qtd_orcado: r.qtd_orcado || 0,
    dias_orcado: r.dias_orcado || 0,
    valor_unitario_orcado: r.valor_unitario_orcado || 0,
    qtd_realizado: r.qtd_realizado || 0,
    dias_realizado: r.dias_realizado || 0,
    valor_unitario_realizado: r.valor_unitario_realizado || 0,
    status_item: r.status_item || 'orcando',
  }))
}

export function useMeusItensOrcamento(userId: string | undefined) {
  return useQuery({
    queryKey: ['meu-painel-itens', userId],
    queryFn: () => fetchMeusItens(userId!),
    enabled: !!userId,
  })
}

// ─── Fetch: KPIs Pessoais ──────────────────────────────

async function fetchMeuPainelKPIs(userId: string, mesAno: string): Promise<MeuPainelKPIs> {
  const { inicio, fim } = mesRange(mesAno)

  const { data, error } = await db
    .from('contas_pagar')
    .select(`
      id, valor,
      fornecedores(razao_social),
      projeto_subgrupos(nome, grupo_id, projeto_grupos(nome))
    `)
    .eq('created_by', userId)
    .gte('data_pagamento_desejada', inicio)
    .lte('data_pagamento_desejada', fim)

  if (error) throw new Error(error.message)

  const rows = (data || []) as any[] // eslint-disable-line @typescript-eslint/no-explicit-any

  let totalProgramado = 0
  const grupoMap = new Map<string, { valor: number; count: number }>()
  const fornecedorMap = new Map<string, { valor: number; count: number }>()

  for (const r of rows) {
    const val = Number(r.valor) || 0
    totalProgramado += val

    // Grupo
    const grupoNome = r.projeto_subgrupos?.projeto_grupos?.nome || 'Sem grupo'
    const g = grupoMap.get(grupoNome) || { valor: 0, count: 0 }
    g.valor += val
    g.count += 1
    grupoMap.set(grupoNome, g)

    // Fornecedor
    const fornNome = r.fornecedores?.razao_social || 'Sem fornecedor'
    const f = fornecedorMap.get(fornNome) || { valor: 0, count: 0 }
    f.valor += val
    f.count += 1
    fornecedorMap.set(fornNome, f)
  }

  const topGrupos = [...grupoMap.entries()]
    .map(([nome, v]) => ({ nome, ...v }))
    .sort((a, b) => b.valor - a.valor)
    .slice(0, 8)

  const topFornecedores = [...fornecedorMap.entries()]
    .map(([nome, v]) => ({ nome, ...v }))
    .sort((a, b) => b.valor - a.valor)
    .slice(0, 8)

  return {
    totalProgramado,
    totalProgramadoCount: rows.length,
    topGrupos,
    topFornecedores,
  }
}

export function useMeuPainelKPIs(userId: string | undefined, mesAno: string) {
  return useQuery({
    queryKey: ['meu-painel-kpis', userId, mesAno],
    queryFn: () => fetchMeuPainelKPIs(userId!, mesAno),
    enabled: !!userId,
  })
}

// ─── Fetch: Meus Projetos (via projeto_membros) ────────

export interface MeuProjetoRow {
  id: string
  nome: string
  status: string
  data_inicio: string | null
  data_fim: string | null
  bu_nome: string
  roles: string[]
}

async function fetchMeusProjetos(userId: string): Promise<MeuProjetoRow[]> {
  const map = new Map<string, MeuProjetoRow>()

  // 1) Projetos via projeto_membros (roles explícitas)
  const { data: membrosData } = await db
    .from('projeto_membros')
    .select(`
      role,
      projetos(id, nome, status, data_inicio, data_fim, business_units(nome))
    `)
    .eq('user_id', userId)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const row of (membrosData || []) as any[]) {
    const p = row.projetos
    if (!p) continue
    const existing = map.get(p.id)
    if (existing) {
      existing.roles.push(row.role)
    } else {
      map.set(p.id, {
        id: p.id,
        nome: p.nome || '—',
        status: p.status || 'planejamento',
        data_inicio: p.data_inicio,
        data_fim: p.data_fim,
        bu_nome: p.business_units?.nome || '—',
        roles: [row.role],
      })
    }
  }

  // 2) Projetos onde o usuário é responsavel_id direto
  const { data: respData } = await db
    .from('projetos')
    .select('id, nome, status, data_inicio, data_fim, business_units(nome)')
    .eq('responsavel_id', userId)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const p of (respData || []) as any[]) {
    if (!map.has(p.id)) {
      map.set(p.id, {
        id: p.id,
        nome: p.nome || '—',
        status: p.status || 'planejamento',
        data_inicio: p.data_inicio,
        data_fim: p.data_fim,
        bu_nome: p.business_units?.nome || '—',
        roles: ['responsavel_geral'],
      })
    }
  }

  // 3) Operações onde o usuário é responsavel_id (que tenham projeto vinculado)
  const { data: opsData } = await db
    .from('operacoes')
    .select('projeto_id, projetos(id, nome, status, data_inicio, data_fim, business_units(nome))')
    .eq('responsavel_id', userId)
    .not('projeto_id', 'is', null)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const op of (opsData || []) as any[]) {
    const p = op.projetos
    if (!p || map.has(p.id)) continue
    map.set(p.id, {
      id: p.id,
      nome: p.nome || '—',
      status: p.status || 'planejamento',
      data_inicio: p.data_inicio,
      data_fim: p.data_fim,
      bu_nome: p.business_units?.nome || '—',
      roles: ['responsavel_geral'],
    })
  }

  return [...map.values()].sort((a, b) => a.nome.localeCompare(b.nome))
}

export function useMeusProjetos(userId: string | undefined) {
  return useQuery({
    queryKey: ['meu-painel-projetos', userId],
    queryFn: () => fetchMeusProjetos(userId!),
    enabled: !!userId,
  })
}

// ─── Fetch: Minhas Solicitações de NF ───────────────────

export interface MinhaSolicitacaoNF {
  id: string
  descricao: string
  valor_total: number
  status: string
  projeto_nome: string
  created_at: string
}

export function useMinhasSolicitacoesNF(userId: string | undefined) {
  return useQuery({
    queryKey: ['meu-painel-nfs', userId],
    queryFn: async () => {
      const { data, error } = await db
        .from('solicitacoes_nf')
        .select(`
          id, descricao, valor_total, status, created_at,
          projetos(nome)
        `)
        .eq('created_by', userId)
        .order('created_at', { ascending: false })
        .limit(50)

      if (error) throw new Error(error.message)

      return ((data || []) as any[]).map((r) => ({
        id: r.id,
        descricao: r.descricao || '',
        valor_total: r.valor_total || 0,
        status: r.status,
        projeto_nome: r.projetos?.nome || '—',
        created_at: r.created_at,
      }))
    },
    enabled: !!userId,
  })
}
