import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Patrocinador } from '@/types'

// ---------- Types ----------

export interface PatrocinadorInsert {
  cnpj?: string
  razao_social: string
  contato?: Patrocinador['contato']
  cliente_id?: string
  ativo?: boolean
}

export interface PatrocinadorFilters {
  busca?: string
  ativo?: boolean | 'todos'
  page?: number
  pageSize?: number
}

interface PatrocinadorListResult {
  data: Patrocinador[]
  count: number
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

const PATROCINADOR_SELECT = `
  *,
  clientes(razao_social)
`

// ---------- API functions ----------

async function fetchPatrocinadores(filters: PatrocinadorFilters): Promise<PatrocinadorListResult> {
  const { busca, ativo, page = 1, pageSize = 20 } = filters

  let query = db
    .from('patrocinadores')
    .select(PATROCINADOR_SELECT, { count: 'exact' })

  if (busca) {
    query = query.or(
      `razao_social.ilike.%${busca}%,cnpj.ilike.%${busca}%`
    )
  }

  if (ativo !== undefined && ativo !== 'todos') {
    query = query.eq('ativo', ativo)
  }

  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  query = query.order('razao_social', { ascending: true }).range(from, to)

  const { data, error, count } = await query

  if (error) throw new Error(error.message)

  return {
    data: (data ?? []) as Patrocinador[],
    count: count ?? 0,
  }
}

async function fetchPatrocinador(id: string): Promise<Patrocinador> {
  const { data, error } = await db
    .from('patrocinadores')
    .select(PATROCINADOR_SELECT)
    .eq('id', id)
    .single()

  if (error) throw new Error(error.message)
  return data as Patrocinador
}

async function createPatrocinador(input: PatrocinadorInsert): Promise<Patrocinador> {
  const { data, error } = await db
    .from('patrocinadores')
    .insert(input)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as Patrocinador
}

async function updatePatrocinador(id: string, input: Partial<PatrocinadorInsert>): Promise<Patrocinador> {
  const { data, error } = await db
    .from('patrocinadores')
    .update(input)
    .eq('id', id)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as Patrocinador
}

// ---------- Hooks ----------

export function usePatrocinadores(filters: PatrocinadorFilters) {
  return useQuery({
    queryKey: ['patrocinadores', filters],
    queryFn: () => fetchPatrocinadores(filters),
  })
}

export function usePatrocinador(id: string | undefined) {
  return useQuery({
    queryKey: ['patrocinador', id],
    queryFn: () => fetchPatrocinador(id!),
    enabled: !!id,
  })
}

export function useCreatePatrocinador() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createPatrocinador,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['patrocinadores'] })
      queryClient.invalidateQueries({ queryKey: ['patrocinadores-select'] })
    },
  })
}

export function useUpdatePatrocinador() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, ...data }: Partial<PatrocinadorInsert> & { id: string }) =>
      updatePatrocinador(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['patrocinadores'] })
      queryClient.invalidateQueries({ queryKey: ['patrocinadores-select'] })
      queryClient.invalidateQueries({ queryKey: ['patrocinador', variables.id] })
    },
  })
}

// ---------- Select (para dropdowns) ----------

export function usePatrocinadoresSelect() {
  return useQuery({
    queryKey: ['patrocinadores-select'],
    queryFn: async () => {
      const { data, error } = await db
        .from('patrocinadores')
        .select('id, razao_social')
        .eq('ativo', true)
        .order('razao_social')

      if (error) throw new Error(error.message)
      return (data ?? []) as Array<{ id: string; razao_social: string }>
    },
  })
}
