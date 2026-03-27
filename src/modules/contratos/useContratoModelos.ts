import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { ContratoModelo, CampoVariavel, TipoContratoDoc } from '@/types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

// ---------- Types ----------

export interface ContratoModeloInsert {
  nome: string
  descricao?: string
  tipo: TipoContratoDoc
  conteudo_html?: string
  arquivo_docx_url?: string
  campos_variaveis?: CampoVariavel[]
  bu_id?: string | null
  ativo?: boolean
  created_by?: string
}

export interface ContratoModeloFilters {
  busca?: string
  tipo?: TipoContratoDoc | ''
  bu_id?: string | ''
  ativo?: boolean | 'todos'
  page?: number
  pageSize?: number
}

interface ModeloListResult {
  data: ContratoModelo[]
  count: number
}

// ---------- API functions ----------

async function fetchModelos(filters: ContratoModeloFilters): Promise<ModeloListResult> {
  const { busca, tipo, bu_id, ativo, page = 1, pageSize = 20 } = filters

  let query = db
    .from('contrato_modelos')
    .select('*, business_unit:business_units(nome)', { count: 'exact' })

  if (busca) {
    query = query.or(`nome.ilike.%${busca}%,descricao.ilike.%${busca}%`)
  }

  if (tipo) {
    query = query.eq('tipo', tipo)
  }

  if (bu_id) {
    query = query.eq('bu_id', bu_id)
  }

  if (ativo !== undefined && ativo !== 'todos') {
    query = query.eq('ativo', ativo)
  }

  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  query = query.order('nome', { ascending: true }).range(from, to)

  const { data, error, count } = await query

  if (error) throw new Error(error.message)

  return {
    data: (data ?? []) as ContratoModelo[],
    count: count ?? 0,
  }
}

async function fetchModelo(id: string): Promise<ContratoModelo> {
  const { data, error } = await db
    .from('contrato_modelos')
    .select('*, business_unit:business_units(nome)')
    .eq('id', id)
    .single()

  if (error) throw new Error(error.message)
  return data as ContratoModelo
}

async function fetchModelosAtivos(): Promise<ContratoModelo[]> {
  const { data, error } = await db
    .from('contrato_modelos')
    .select('*, business_unit:business_units(nome)')
    .eq('ativo', true)
    .order('nome', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []) as ContratoModelo[]
}

async function createModelo(input: ContratoModeloInsert): Promise<ContratoModelo> {
  const { data, error } = await db
    .from('contrato_modelos')
    .insert(input)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as ContratoModelo
}

async function updateModelo(id: string, input: Partial<ContratoModeloInsert>): Promise<ContratoModelo> {
  const { data, error } = await db
    .from('contrato_modelos')
    .update(input)
    .eq('id', id)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as ContratoModelo
}

async function toggleModeloAtivo(id: string, ativo: boolean): Promise<void> {
  const { error } = await db
    .from('contrato_modelos')
    .update({ ativo })
    .eq('id', id)

  if (error) throw new Error(error.message)
}

// ---------- Hooks ----------

export function useContratoModelos(filters: ContratoModeloFilters) {
  return useQuery({
    queryKey: ['contrato-modelos', filters],
    queryFn: () => fetchModelos(filters),
  })
}

export function useContratoModelo(id: string | undefined) {
  return useQuery({
    queryKey: ['contrato-modelo', id],
    queryFn: () => fetchModelo(id!),
    enabled: !!id,
  })
}

export function useContratoModelosAtivos() {
  return useQuery({
    queryKey: ['contrato-modelos-ativos'],
    queryFn: fetchModelosAtivos,
  })
}

export function useCreateContratoModelo() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createModelo,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contrato-modelos'] })
    },
  })
}

export function useUpdateContratoModelo() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, ...data }: Partial<ContratoModeloInsert> & { id: string }) =>
      updateModelo(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['contrato-modelos'] })
      queryClient.invalidateQueries({ queryKey: ['contrato-modelo', variables.id] })
    },
  })
}

export function useToggleContratoModeloAtivo() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, ativo }: { id: string; ativo: boolean }) =>
      toggleModeloAtivo(id, ativo),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contrato-modelos'] })
    },
  })
}
