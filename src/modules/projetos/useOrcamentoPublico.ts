import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { ProjetoItemOrcamento, ProjetoShareToken } from '@/types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Database type is placeholder
const db = supabase as any

// ---------- Tipos ----------

interface ProjetoPublico {
  id: string
  nome: string
  status: string
  fee_percentual: number | null
  imposto_percentual: number | null
  clientes: { razao_social: string } | null
  business_units: { nome: string; tipo_bu: string } | null
}

interface GrupoPublico {
  id: string
  numero: number
  nome: string
}

interface SubgrupoPublico {
  id: string
  nome: string
  grupo_id: string
}

// ---------- Fetch Share Token ----------

async function fetchShareToken(token: string): Promise<ProjetoShareToken | null> {
  const { data, error } = await db
    .from('projeto_share_tokens')
    .select('*')
    .eq('token', token)
    .eq('ativo', true)
    .single()

  if (error || !data) return null
  return data as ProjetoShareToken
}

// ---------- Fetch Projeto Público ----------

async function fetchProjetoPublico(projetoId: string): Promise<ProjetoPublico | null> {
  const { data, error } = await db
    .from('projetos')
    .select(`
      id, nome, status, fee_percentual, imposto_percentual,
      clientes(razao_social),
      business_units(nome, tipo_bu)
    `)
    .eq('id', projetoId)
    .single()

  if (error || !data) return null
  return data as ProjetoPublico
}

// ---------- Fetch Itens ----------

const ITENS_SELECT_PUBLICO = `
  id, projeto_id, grupo_id, subgrupo_id,
  descricao,
  qtd_orcado, dias_orcado, valor_unitario_orcado,
  qtd_realizado, dias_realizado, valor_unitario_realizado,
  forma_faturamento,
  observacao, ordem, created_at,
  responsavel:users!projeto_itens_orcamento_responsavel_id_fkey(nome),
  fornecedores(razao_social),
  projeto_subgrupos(nome)
`
// Nota: NÃO inclui bv_percentual, bv_valor (sigilosos)

async function fetchItensPublico(projetoId: string): Promise<ProjetoItemOrcamento[]> {
  const { data, error } = await db
    .from('projeto_itens_orcamento')
    .select(ITENS_SELECT_PUBLICO)
    .eq('projeto_id', projetoId)
    .order('grupo_id', { ascending: true })
    .order('ordem', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []) as ProjetoItemOrcamento[]
}

// ---------- Fetch Grupos ----------

async function fetchGruposPublico(projetoId: string): Promise<GrupoPublico[]> {
  const { data, error } = await db
    .from('projeto_grupos')
    .select('id, numero, nome')
    .eq('projeto_id', projetoId)
    .order('numero', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []) as GrupoPublico[]
}

// ---------- Fetch Subgrupos ----------

async function fetchSubgruposPublico(_projetoId: string): Promise<SubgrupoPublico[]> {
  const { data, error } = await db
    .from('projeto_subgrupos')
    .select('id, nome, grupo_id')
    .order('nome', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []) as SubgrupoPublico[]
}

// ---------- Hook Principal ----------

export function useOrcamentoPublico(token: string | undefined) {
  // 1. Buscar token
  const tokenQuery = useQuery({
    queryKey: ['share-token', token],
    queryFn: () => fetchShareToken(token!),
    enabled: !!token,
    staleTime: 5 * 60 * 1000,
  })

  const projetoId = tokenQuery.data?.projeto_id

  // 2. Buscar projeto
  const projetoQuery = useQuery({
    queryKey: ['projeto-publico', projetoId],
    queryFn: () => fetchProjetoPublico(projetoId!),
    enabled: !!projetoId,
    staleTime: 5 * 60 * 1000,
  })

  // 3. Buscar itens
  const itensQuery = useQuery({
    queryKey: ['orcamento-publico', projetoId],
    queryFn: () => fetchItensPublico(projetoId!),
    enabled: !!projetoId,
    staleTime: 60 * 1000,
  })

  // 4. Buscar grupos e subgrupos
  const gruposQuery = useQuery({
    queryKey: ['grupos-publico'],
    queryFn: () => fetchGruposPublico(projetoId!),
    enabled: !!projetoId,
    staleTime: 10 * 60 * 1000,
  })

  const subgruposQuery = useQuery({
    queryKey: ['subgrupos-publico', projetoId],
    queryFn: () => fetchSubgruposPublico(projetoId!),
    enabled: !!projetoId,
    staleTime: 10 * 60 * 1000,
  })

  const isLoading =
    tokenQuery.isLoading ||
    projetoQuery.isLoading ||
    itensQuery.isLoading ||
    gruposQuery.isLoading ||
    subgruposQuery.isLoading

  const isInvalid = tokenQuery.isFetched && !tokenQuery.data

  return {
    isLoading,
    isInvalid,
    projeto: projetoQuery.data ?? null,
    itens: itensQuery.data ?? [],
    grupos: gruposQuery.data ?? [],
    subgrupos: subgruposQuery.data ?? [],
  }
}
