import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type {
  PatrocinioAnual,
  PatrocinioParcela,
  PatrocinioApropriacao,
  TipoPatrocinio,
  StatusPatrocinioAnual,
} from '@/types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

// ---------- Constants ----------

export const TIPO_PATROCINIO_OPTIONS: { value: TipoPatrocinio; label: string }[] = [
  { value: 'Verba Direta', label: 'Verba Direta' },
  { value: 'Lei ICMS', label: 'Lei ICMS' },
  { value: 'Lei IR', label: 'Lei IR' },
]

export const STATUS_PATROCINIO_LABELS: Record<StatusPatrocinioAnual, string> = {
  ativo: 'Ativo',
  encerrado: 'Encerrado',
  cancelado: 'Cancelado',
}

export const STATUS_PATROCINIO_COLORS: Record<StatusPatrocinioAnual, 'success' | 'secondary' | 'destructive'> = {
  ativo: 'success',
  encerrado: 'secondary',
  cancelado: 'destructive',
}

// ---------- Types ----------

export interface PatrocinioFilters {
  busca?: string
  tipo?: TipoPatrocinio | 'todos'
  status?: StatusPatrocinioAnual | 'todos'
  page: number
  pageSize: number
}

interface PatrocinioListResult {
  data: PatrocinioAnual[]
  count: number
}

export interface ParcelaInput {
  valor: number       // centavos
  data_prevista: string
}

export interface PatrocinioCreateInput {
  empresa: string
  tipo_patrocinio: TipoPatrocinio
  valor_total: number // centavos
  data_inicio: string
  data_fim: string
  observacao?: string
  parcelas: ParcelaInput[]
}

export interface ApropriacaoInput {
  patrocinio_id: string
  projeto_id: string
  valor: number       // centavos
  observacao?: string
}

// ---------- Fetch ----------

async function fetchPatrocinios(filters: PatrocinioFilters): Promise<PatrocinioListResult> {
  const { busca, tipo, status, page, pageSize } = filters
  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  let query = db
    .from('patrocinios_anuais')
    .select('*', { count: 'exact' })

  if (busca) {
    query = query.ilike('empresa', `%${busca}%`)
  }
  if (tipo && tipo !== 'todos') {
    query = query.eq('tipo_patrocinio', tipo)
  }
  if (status && status !== 'todos') {
    query = query.eq('status', status)
  }

  query = query.order('created_at', { ascending: false }).range(from, to)

  const { data, error, count } = await query
  if (error) throw new Error(error.message)
  return { data: (data ?? []) as PatrocinioAnual[], count: count ?? 0 }
}

async function fetchPatrocinio(id: string): Promise<PatrocinioAnual> {
  const { data, error } = await db
    .from('patrocinios_anuais')
    .select('*')
    .eq('id', id)
    .single()
  if (error) throw new Error(error.message)
  return data as PatrocinioAnual
}

async function fetchParcelas(patrocinioId: string): Promise<PatrocinioParcela[]> {
  const { data, error } = await db
    .from('patrocinio_parcelas')
    .select('*, contas_receber(status, valor_recebido)')
    .eq('patrocinio_id', patrocinioId)
    .order('parcela_numero', { ascending: true })
  if (error) throw new Error(error.message)
  return (data ?? []) as PatrocinioParcela[]
}

async function fetchApropriacoes(patrocinioId: string): Promise<PatrocinioApropriacao[]> {
  const { data, error } = await db
    .from('patrocinio_apropriacoes')
    .select('*, projetos(nome)')
    .eq('patrocinio_id', patrocinioId)
    .order('data_apropriacao', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as PatrocinioApropriacao[]
}

// ---------- Mutations ----------

async function createPatrocinio(input: PatrocinioCreateInput): Promise<string> {
  const { parcelas, ...patrocinioData } = input

  // 1. Criar patrocínio
  const { data: pat, error: patErr } = await db
    .from('patrocinios_anuais')
    .insert(patrocinioData)
    .select('id')
    .single()
  if (patErr) throw new Error(patErr.message)
  const patrocinioId = (pat as { id: string }).id

  // 2. Buscar uma BU para as CRs (primeira disponível)
  const { data: bus } = await db
    .from('business_units')
    .select('id')
    .limit(1)
    .single()
  const buId = bus?.id

  // 3. Para cada parcela, criar CR e parcela
  for (let i = 0; i < parcelas.length; i++) {
    const p = parcelas[i]

    // Criar CR
    const crData = {
      bu_id: buId,
      tipo_receita: `Patrocinio ${input.tipo_patrocinio}`,
      descricao: `${input.empresa} - Parcela ${i + 1}/${parcelas.length}`,
      valor: p.valor,
      data_prevista: p.data_prevista,
      parcela_numero: i + 1,
      parcela_total: parcelas.length,
      status: 'a_receber',
    }

    const { data: cr, error: crErr } = await db
      .from('contas_receber')
      .insert(crData)
      .select('id')
      .single()
    if (crErr) throw new Error(crErr.message)

    // Criar parcela vinculada
    const { error: parErr } = await db
      .from('patrocinio_parcelas')
      .insert({
        patrocinio_id: patrocinioId,
        parcela_numero: i + 1,
        valor: p.valor,
        data_prevista: p.data_prevista,
        conta_receber_id: (cr as { id: string }).id,
      })
    if (parErr) throw new Error(parErr.message)
  }

  return patrocinioId
}

async function updatePatrocinio(
  id: string,
  data: Partial<Pick<PatrocinioAnual, 'empresa' | 'tipo_patrocinio' | 'valor_total' | 'data_inicio' | 'data_fim' | 'observacao' | 'status'>>,
): Promise<void> {
  const { error } = await db
    .from('patrocinios_anuais')
    .update({ ...data, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

async function deletePatrocinio(id: string): Promise<void> {
  const { error } = await db
    .from('patrocinios_anuais')
    .delete()
    .eq('id', id)
  if (error) throw new Error(error.message)
}

async function createApropriacao(input: ApropriacaoInput): Promise<void> {
  const { error } = await db
    .from('patrocinio_apropriacoes')
    .insert(input)
  if (error) throw new Error(error.message)
}

async function deleteApropriacao(id: string): Promise<void> {
  const { error } = await db
    .from('patrocinio_apropriacoes')
    .delete()
    .eq('id', id)
  if (error) throw new Error(error.message)
}

// ---------- Projetos para select ----------

export interface ProjetoOption {
  id: string
  nome: string
  bu_nome: string
}

async function fetchProjetosParaApropriacao(): Promise<ProjetoOption[]> {
  const { data, error } = await db
    .from('projetos')
    .select('id, nome, business_units(nome)')
    .order('nome', { ascending: true })
  if (error) throw new Error(error.message)
  return ((data ?? []) as { id: string; nome: string; business_units: { nome: string } | null }[]).map(p => ({
    id: p.id,
    nome: p.nome,
    bu_nome: p.business_units?.nome ?? '',
  }))
}

// ---------- Hooks ----------

export function usePatrociniosAnuais(filters: PatrocinioFilters) {
  return useQuery({
    queryKey: ['patrocinios-anuais', filters],
    queryFn: () => fetchPatrocinios(filters),
  })
}

export function usePatrocinioAnual(id: string | undefined) {
  return useQuery({
    queryKey: ['patrocinio-anual', id],
    queryFn: () => fetchPatrocinio(id!),
    enabled: !!id,
  })
}

export function usePatrocinioParcelas(patrocinioId: string | undefined) {
  return useQuery({
    queryKey: ['patrocinio-parcelas', patrocinioId],
    queryFn: () => fetchParcelas(patrocinioId!),
    enabled: !!patrocinioId,
  })
}

export function usePatrocinioApropriacoes(patrocinioId: string | undefined) {
  return useQuery({
    queryKey: ['patrocinio-apropriacoes', patrocinioId],
    queryFn: () => fetchApropriacoes(patrocinioId!),
    enabled: !!patrocinioId,
  })
}

export function useProjetosParaApropriacao() {
  return useQuery({
    queryKey: ['projetos-para-apropriacao'],
    queryFn: fetchProjetosParaApropriacao,
    staleTime: 2 * 60 * 1000,
  })
}

export function useCreatePatrocinioAnual() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: createPatrocinio,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['patrocinios-anuais'] })
      qc.invalidateQueries({ queryKey: ['contas-receber'] })
    },
  })
}

export function useUpdatePatrocinioAnual() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string } & Partial<Pick<PatrocinioAnual, 'empresa' | 'tipo_patrocinio' | 'valor_total' | 'data_inicio' | 'data_fim' | 'observacao' | 'status'>>) =>
      updatePatrocinio(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['patrocinios-anuais'] })
      qc.invalidateQueries({ queryKey: ['patrocinio-anual'] })
    },
  })
}

export function useDeletePatrocinioAnual() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: deletePatrocinio,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['patrocinios-anuais'] })
    },
  })
}

export function useCreateApropriacao() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: createApropriacao,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['patrocinio-apropriacoes'] })
      qc.invalidateQueries({ queryKey: ['patrocinio-anual'] })
      qc.invalidateQueries({ queryKey: ['patrocinios-anuais'] })
      qc.invalidateQueries({ queryKey: ['projeto-receitas'] })
    },
  })
}

export function useDeleteApropriacao() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: deleteApropriacao,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['patrocinio-apropriacoes'] })
      qc.invalidateQueries({ queryKey: ['patrocinio-anual'] })
      qc.invalidateQueries({ queryKey: ['patrocinios-anuais'] })
      qc.invalidateQueries({ queryKey: ['projeto-receitas'] })
    },
  })
}
