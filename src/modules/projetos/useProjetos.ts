import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type {
  Projeto,
  StatusProjeto,
  ProjetoGrupo,
  ProjetoReceita,
  ProjetoData,
  ProjetoSocio,
  ReceitaTipoTemplate,
  ReceitaDetalhes,
  TipoSocio,
  ProjetoMembro,
  RoleMembro,
} from '@/types'
import { instanciarItensOrcamento } from './useOrcamento'

// Categorias de receitas com detalhamento especial
export const RECEITAS_PUBLICO = new Set([
  'Bilheteria', 'Venda Bar', 'Venda Food', 'Camarotes',
])

export const RECEITAS_PATROCINIO = new Set([
  'Patrocinio Verba Direta', 'Patrocinio Lei ICMS', 'Patrocinio Lei IR',
])

// ---------- Types ----------

export interface ProjetoInsert {
  nome: string
  cliente_id?: string
  bu_id: string
  data_inicio?: string
  data_fim?: string
  multiplas_datas?: boolean
  competencia?: string
  fechamento_operacional?: boolean
  fechamento_financeiro?: boolean
  orcamento_previsto?: number
  responsavel_id?: string
  tem_socios_externos?: boolean
  fee_percentual?: number | null
  imposto_percentual?: number | null
  imposto_real_percentual?: number | null
  created_by: string
}

export interface ProjetoFilters {
  busca?: string
  status?: StatusProjeto | 'todos'
  bu_id?: string
  page?: number
  pageSize?: number
}

interface ProjetoListResult {
  data: Projeto[]
  count: number
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Database type is placeholder until generated via Supabase CLI
const db = supabase as any

// ---------- API functions ----------

async function fetchProjetos(filters: ProjetoFilters): Promise<ProjetoListResult> {
  const { busca, status, bu_id, page = 1, pageSize = 20 } = filters

  let query = db
    .from('projetos')
    .select(
      '*, clientes(razao_social), business_units(nome, tipo_bu), responsavel:users!projetos_responsavel_id_fkey(nome)',
      { count: 'exact' }
    )

  if (busca) {
    query = query.ilike('nome', `%${busca}%`)
  }

  if (status && status !== 'todos') {
    query = query.eq('status', status)
  }

  if (bu_id) {
    query = query.eq('bu_id', bu_id)
  }

  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  query = query.order('created_at', { ascending: false }).range(from, to)

  const { data, error, count } = await query

  if (error) throw new Error(error.message)

  return {
    data: (data ?? []) as Projeto[],
    count: count ?? 0,
  }
}

async function fetchProjeto(id: string): Promise<Projeto> {
  const { data, error } = await db
    .from('projetos')
    .select(
      '*, clientes(razao_social), business_units(nome, tipo_bu), responsavel:users!projetos_responsavel_id_fkey(nome)'
    )
    .eq('id', id)
    .single()

  if (error) throw new Error(error.message)
  return data as Projeto
}

async function createProjeto(input: ProjetoInsert): Promise<Projeto> {
  const { data, error } = await db
    .from('projetos')
    .insert(input)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as Projeto
}

async function updateProjeto(id: string, input: Partial<ProjetoInsert>): Promise<Projeto> {
  const { data, error } = await db
    .from('projetos')
    .update(input)
    .eq('id', id)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as Projeto
}

async function deleteProjeto(id: string): Promise<void> {
  const { error } = await db
    .from('projetos')
    .delete()
    .eq('id', id)

  if (error) throw new Error(error.message)
}

async function updateProjetoStatus(id: string, status: StatusProjeto): Promise<void> {
  const { error } = await db
    .from('projetos')
    .update({ status })
    .eq('id', id)

  if (error) throw new Error(error.message)
}

// ---------- Grupos / Subgrupos ----------

async function fetchProjetoGrupos(projetoId: string): Promise<ProjetoGrupo[]> {
  const { data, error } = await db
    .from('projeto_grupos')
    .select('*, subgrupos:projeto_subgrupos(id, grupo_id, nome, requer_descricao, ordem)')
    .eq('projeto_id', projetoId)
    .order('ordem', { ascending: true })

  if (error) throw new Error(error.message)

  // Ordenar subgrupos dentro de cada grupo
  const grupos = (data ?? []) as ProjetoGrupo[]
  for (const grupo of grupos) {
    if (grupo.subgrupos) {
      grupo.subgrupos.sort((a, b) => a.ordem - b.ordem)
    }
  }

  return grupos
}

async function updateProjetoGrupo(
  id: string,
  input: { orcamento_previsto: number }
): Promise<ProjetoGrupo> {
  const { data, error } = await db
    .from('projeto_grupos')
    .update(input)
    .eq('id', id)
    .select('*, subgrupos:projeto_subgrupos(id, grupo_id, nome, requer_descricao, ordem)')
    .single()

  if (error) throw new Error(error.message)
  return data as ProjetoGrupo
}

async function fetchReceitaTipoTemplates(tipoBu: string): Promise<ReceitaTipoTemplate[]> {
  const { data, error } = await db
    .from('receita_tipo_template')
    .select('*')
    .eq('tipo_bu', tipoBu)
    .order('ordem', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []) as ReceitaTipoTemplate[]
}

/**
 * Instancia templates de receitas para um projeto.
 * Chamado apos a criacao do projeto.
 *
 * NOTA: Grupos e subgrupos sao criados automaticamente pelo trigger
 * `trg_projetos_generate_plano_contas` no banco de dados, por isso
 * esta funcao cuida apenas das receitas.
 */
async function instanciarTemplates(projetoId: string, tipoBu: string): Promise<void> {
  // Instanciar receitas a partir do template
  const receitaTemplates = await fetchReceitaTipoTemplates(tipoBu)

  if (receitaTemplates.length > 0) {
    const receitasInsert = receitaTemplates.map((tpl) => ({
      projeto_id: projetoId,
      tipo_receita: tpl.nome,
      valor_previsto: 0,
      valor_realizado: 0,
    }))

    const { error: recErr } = await db
      .from('projeto_receitas')
      .insert(receitasInsert)

    if (recErr) throw new Error(recErr.message)
  }
}

// ---------- Receitas ----------

async function fetchProjetoReceitas(projetoId: string): Promise<ProjetoReceita[]> {
  const { data, error } = await db
    .from('projeto_receitas')
    .select('*')
    .eq('projeto_id', projetoId)
    .order('created_at', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []) as ProjetoReceita[]
}

async function createProjetoReceita(input: {
  projeto_id: string
  tipo_receita: string
  descricao?: string
  valor_previsto?: number
  valor_realizado?: number
  detalhes?: ReceitaDetalhes | null
}): Promise<ProjetoReceita> {
  const { data, error } = await db
    .from('projeto_receitas')
    .insert(input)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as ProjetoReceita
}

async function updateProjetoReceita(
  id: string,
  input: Partial<{
    tipo_receita: string
    descricao: string
    valor_previsto: number
    valor_realizado: number
    detalhes: ReceitaDetalhes | null
  }>
): Promise<ProjetoReceita> {
  const { data, error } = await db
    .from('projeto_receitas')
    .update(input)
    .eq('id', id)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as ProjetoReceita
}

async function deleteProjetoReceita(id: string): Promise<void> {
  const { error } = await db
    .from('projeto_receitas')
    .delete()
    .eq('id', id)

  if (error) throw new Error(error.message)
}

// ---------- Datas do Projeto ----------

async function fetchProjetoDatas(projetoId: string): Promise<ProjetoData[]> {
  const { data, error } = await db
    .from('projeto_datas')
    .select('id, projeto_id, data, ordem')
    .eq('projeto_id', projetoId)
    .order('data', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []) as ProjetoData[]
}

async function syncProjetoDatas(
  projetoId: string,
  datas: string[]
): Promise<void> {
  // Deletar datas existentes
  const { error: delErr } = await db
    .from('projeto_datas')
    .delete()
    .eq('projeto_id', projetoId)

  if (delErr) throw new Error(delErr.message)

  // Inserir novas datas
  if (datas.length > 0) {
    const sorted = [...datas].sort()
    const insert = sorted.map((d, i) => ({
      projeto_id: projetoId,
      data: d,
      ordem: i,
    }))

    const { error: insErr } = await db
      .from('projeto_datas')
      .insert(insert)

    if (insErr) throw new Error(insErr.message)
  }
}

// ---------- Sócios do Projeto ----------

async function fetchProjetoSocios(projetoId: string): Promise<ProjetoSocio[]> {
  const { data, error } = await db
    .from('projeto_socios')
    .select('*')
    .eq('projeto_id', projetoId)
    .order('ordem', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []) as ProjetoSocio[]
}

export async function syncProjetoSocios(
  projetoId: string,
  socios: Array<{ nome: string; tipo: TipoSocio; percentual: number }>
): Promise<void> {
  // Deletar sócios existentes
  const { error: delErr } = await db
    .from('projeto_socios')
    .delete()
    .eq('projeto_id', projetoId)

  if (delErr) throw new Error(delErr.message)

  // Inserir novos
  if (socios.length > 0) {
    const insert = socios.map((s, i) => ({
      projeto_id: projetoId,
      nome: s.nome,
      tipo: s.tipo,
      percentual: s.percentual,
      ordem: i,
    }))

    const { error: insErr } = await db
      .from('projeto_socios')
      .insert(insert)

    if (insErr) throw new Error(insErr.message)
  }
}

// ---------- Dados de referencia ----------

async function fetchBusinessUnits(): Promise<Array<{ id: string; nome: string; tipo_bu: string; fluxo?: string | null }>> {
  const { data, error } = await db
    .from('business_units')
    .select('id, nome, tipo_bu, fluxo')
    .eq('ativo', true)
    .order('nome', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []) as Array<{ id: string; nome: string; tipo_bu: string; fluxo?: string | null }>
}

async function fetchUsers(): Promise<Array<{ id: string; nome: string }>> {
  const { data, error } = await db
    .from('users')
    .select('id, nome')
    .eq('ativo', true)
    .order('nome', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []) as Array<{ id: string; nome: string }>
}

async function fetchClientesSelect(): Promise<Array<{ id: string; razao_social: string }>> {
  const { data, error } = await db
    .from('clientes')
    .select('id, razao_social')
    .eq('ativo', true)
    .order('razao_social', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []) as Array<{ id: string; razao_social: string }>
}

// ---------- Hooks ----------

export function useProjetos(filters: ProjetoFilters) {
  return useQuery({
    queryKey: ['projetos', filters],
    queryFn: () => fetchProjetos(filters),
  })
}

export function useProjeto(id: string | undefined) {
  return useQuery({
    queryKey: ['projeto', id],
    queryFn: () => fetchProjeto(id!),
    enabled: !!id,
  })
}

export function useCreateProjeto() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: ProjetoInsert & {
      tipo_bu_valor: string
      datas?: string[]
      socios?: Array<{ nome: string; tipo: TipoSocio; percentual: number }>
    }) => {
      const { tipo_bu_valor, datas, socios, ...projetoData } = input
      const projeto = await createProjeto(projetoData)
      // Instanciar templates automaticamente (receitas)
      await instanciarTemplates(projeto.id, tipo_bu_valor)
      // Instanciar itens de orcamento a partir dos templates
      await instanciarItensOrcamento(projeto.id, tipo_bu_valor, projetoData.created_by)
      // Salvar datas do projeto (se multiplas datas)
      if (datas && datas.length > 0) {
        await syncProjetoDatas(projeto.id, datas)
      }
      // Salvar sócios do projeto
      if (socios && socios.length > 0) {
        await syncProjetoSocios(projeto.id, socios)
      }
      return projeto
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projetos'] })
    },
  })
}

export function useUpdateProjeto() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, datas, socios, ...data }: Partial<ProjetoInsert> & {
      id: string
      datas?: string[]
      socios?: Array<{ nome: string; tipo: TipoSocio; percentual: number }>
    }) => {
      const projeto = await updateProjeto(id, data)
      if (datas !== undefined) {
        await syncProjetoDatas(id, datas)
      }
      if (socios !== undefined) {
        await syncProjetoSocios(id, socios)
      }
      return projeto
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['projetos'] })
      queryClient.invalidateQueries({ queryKey: ['projeto', variables.id] })
      queryClient.invalidateQueries({ queryKey: ['projeto-datas', variables.id] })
      queryClient.invalidateQueries({ queryKey: ['projeto-socios', variables.id] })
    },
  })
}

export function useUpdateProjetoStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: StatusProjeto }) =>
      updateProjetoStatus(id, status),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['projetos'] })
      queryClient.invalidateQueries({ queryKey: ['projeto', variables.id] })
    },
  })
}

export function useToggleFechamento() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, campo, valor }: {
      id: string
      campo: 'fechamento_operacional' | 'fechamento_financeiro'
      valor: boolean
    }) => {
      const { error } = await db
        .from('projetos')
        .update({ [campo]: valor })
        .eq('id', id)

      if (error) throw new Error(error.message)
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['projetos'] })
      queryClient.invalidateQueries({ queryKey: ['projeto', variables.id] })
    },
  })
}

export function useDeleteProjeto() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => deleteProjeto(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projetos'] })
    },
  })
}

// Datas do projeto
export function useProjetoDatas(projetoId: string | undefined) {
  return useQuery({
    queryKey: ['projeto-datas', projetoId],
    queryFn: () => fetchProjetoDatas(projetoId!),
    enabled: !!projetoId,
  })
}

// Sócios do projeto
export function useProjetoSocios(projetoId: string | undefined) {
  return useQuery({
    queryKey: ['projeto-socios', projetoId],
    queryFn: () => fetchProjetoSocios(projetoId!),
    enabled: !!projetoId,
  })
}

// Grupos e subgrupos do projeto
export function useProjetoGrupos(projetoId: string | undefined) {
  return useQuery({
    queryKey: ['projeto-grupos', projetoId],
    queryFn: () => fetchProjetoGrupos(projetoId!),
    enabled: !!projetoId,
  })
}

export function useUpdateProjetoGrupo() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, projetoId, ...data }: { id: string; projetoId: string; orcamento_previsto: number }) =>
      updateProjetoGrupo(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['projeto-grupos', variables.projetoId] })
    },
  })
}

// Receitas do projeto
export function useProjetoReceitas(projetoId: string | undefined) {
  return useQuery({
    queryKey: ['projeto-receitas', projetoId],
    queryFn: () => fetchProjetoReceitas(projetoId!),
    enabled: !!projetoId,
  })
}

export function useCreateProjetoReceita() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createProjetoReceita,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['projeto-receitas', data.projeto_id] })
    },
  })
}

export function useUpdateProjetoReceita() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, projetoId, ...data }: { id: string; projetoId: string } & Partial<{
      tipo_receita: string
      descricao: string
      valor_previsto: number
      valor_realizado: number
      detalhes: ReceitaDetalhes | null
    }>) => updateProjetoReceita(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['projeto-receitas', variables.projetoId] })
    },
  })
}

export function useDeleteProjetoReceita() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id }: { id: string; projetoId: string }) =>
      deleteProjetoReceita(id),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['projeto-receitas', variables.projetoId] })
    },
  })
}

// ---------- Totais Programados (contratado por projeto) ----------

async function fetchProjetosProgramado(projetoIds: string[]): Promise<Record<string, number>> {
  if (projetoIds.length === 0) return {}

  const { data, error } = await db
    .from('contas_pagar')
    .select('projeto_id, valor')
    .in('projeto_id', projetoIds)

  if (error) throw new Error(error.message)

  const totais: Record<string, number> = {}
  for (const row of (data ?? []) as Array<{ projeto_id: string; valor: number }>) {
    if (!row.projeto_id) continue
    totais[row.projeto_id] = (totais[row.projeto_id] || 0) + (row.valor || 0)
  }
  return totais
}

export function useProjetosProgramado(projetoIds: string[]) {
  return useQuery({
    queryKey: ['projetos-programado', projetoIds],
    queryFn: () => fetchProjetosProgramado(projetoIds),
    enabled: projetoIds.length > 0,
    staleTime: 30 * 1000,
  })
}

// ---------- Realizados (Previsto x Realizado) ----------

export interface RealizadoItem {
  pendente: number // centavos – aguardando aprovacao
  aprovado: number // centavos – aprovado/processado/pago
}

export type RealizadoMap = Record<string, RealizadoItem>

async function fetchProjetoRealizados(projetoId: string): Promise<RealizadoMap> {
  const { data, error } = await db
    .from('contas_pagar')
    .select('projeto_subgrupo_id, status, valor')
    .eq('projeto_id', projetoId)
    .not('projeto_subgrupo_id', 'is', null)

  if (error) throw new Error(error.message)

  const map: RealizadoMap = {}

  for (const item of (data ?? []) as Array<{ projeto_subgrupo_id: string; status: string; valor: number }>) {
    const subId = item.projeto_subgrupo_id
    if (!subId) continue

    if (!map[subId]) {
      map[subId] = { pendente: 0, aprovado: 0 }
    }

    const statusAprovado = ['aprovado_gerente', 'aprovado_diretoria', 'processado', 'pago', 'parcial', 'conciliado']
    if (statusAprovado.includes(item.status)) {
      map[subId].aprovado += item.valor
    } else {
      map[subId].pendente += item.valor
    }
  }

  return map
}

export function useProjetoRealizados(projetoId: string | undefined) {
  return useQuery({
    queryKey: ['projeto-realizados', projetoId],
    queryFn: () => fetchProjetoRealizados(projetoId!),
    enabled: !!projetoId,
  })
}

// Dados de referencia
export function useBusinessUnits() {
  return useQuery({
    queryKey: ['business-units'],
    queryFn: fetchBusinessUnits,
    staleTime: 5 * 60 * 1000,
  })
}

export function useUsers() {
  return useQuery({
    queryKey: ['users-select'],
    queryFn: fetchUsers,
    staleTime: 5 * 60 * 1000,
  })
}

export function useClientesSelect() {
  return useQuery({
    queryKey: ['clientes-select'],
    queryFn: fetchClientesSelect,
    staleTime: 5 * 60 * 1000,
  })
}

// ---------- Membros do Projeto ----------

async function fetchProjetoMembros(projetoId: string): Promise<ProjetoMembro[]> {
  const { data, error } = await db
    .from('projeto_membros')
    .select('id, projeto_id, user_id, role, created_at')
    .eq('projeto_id', projetoId)
    .order('role')

  if (error) throw new Error(error.message)
  return (data ?? []) as ProjetoMembro[]
}

export function useProjetoMembros(projetoId: string | undefined) {
  return useQuery({
    queryKey: ['projeto-membros', projetoId],
    queryFn: () => fetchProjetoMembros(projetoId!),
    enabled: !!projetoId,
  })
}

export function useAddProjetoMembro() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { projeto_id: string; user_id: string; role: RoleMembro }) => {
      const { error } = await db.from('projeto_membros').insert(input)
      if (error) throw new Error(error.message)
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['projeto-membros', vars.projeto_id] })
    },
  })
}

export function useRemoveProjetoMembro() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string; projeto_id: string }) => {
      const { error } = await db.from('projeto_membros').delete().eq('id', input.id)
      if (error) throw new Error(error.message)
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['projeto-membros', vars.projeto_id] })
    },
  })
}
