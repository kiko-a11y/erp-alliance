import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Proponente } from '@/types'

// ---------- Types ----------

export interface ProponenteInsert {
  nome: string
  cnpj?: string
  contato?: Proponente['contato']
  ativo?: boolean
}

export interface ProponenteFilters {
  busca?: string
  ativo?: boolean | 'todos'
  page?: number
  pageSize?: number
}

interface ProponenteListResult {
  data: Proponente[]
  count: number
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

// ---------- API functions ----------

async function fetchProponentes(filters: ProponenteFilters): Promise<ProponenteListResult> {
  const { busca, ativo, page = 1, pageSize = 20 } = filters

  let query = db
    .from('proponentes')
    .select('*', { count: 'exact' })

  if (busca) {
    query = query.or(
      `nome.ilike.%${busca}%,cnpj.ilike.%${busca}%`
    )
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
    data: (data ?? []) as Proponente[],
    count: count ?? 0,
  }
}

async function fetchProponente(id: string): Promise<Proponente> {
  const { data, error } = await db
    .from('proponentes')
    .select('*')
    .eq('id', id)
    .single()

  if (error) throw new Error(error.message)
  return data as Proponente
}

async function createProponente(input: ProponenteInsert): Promise<Proponente> {
  const { data, error } = await db
    .from('proponentes')
    .insert(input)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as Proponente
}

async function updateProponente(id: string, input: Partial<ProponenteInsert>): Promise<Proponente> {
  const { data, error } = await db
    .from('proponentes')
    .update(input)
    .eq('id', id)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as Proponente
}

// ---------- Hooks ----------

export function useProponentes(filters: ProponenteFilters) {
  return useQuery({
    queryKey: ['proponentes', filters],
    queryFn: () => fetchProponentes(filters),
  })
}

export function useProponente(id: string | undefined) {
  return useQuery({
    queryKey: ['proponente', id],
    queryFn: () => fetchProponente(id!),
    enabled: !!id,
  })
}

export function useCreateProponente() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createProponente,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['proponentes'] })
      queryClient.invalidateQueries({ queryKey: ['proponentes-select'] })
    },
  })
}

export function useUpdateProponente() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, ...data }: Partial<ProponenteInsert> & { id: string }) =>
      updateProponente(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['proponentes'] })
      queryClient.invalidateQueries({ queryKey: ['proponentes-select'] })
      queryClient.invalidateQueries({ queryKey: ['proponente', variables.id] })
    },
  })
}

// ---------- Select (para dropdowns) ----------

export function useProponentesSelect() {
  return useQuery({
    queryKey: ['proponentes-select'],
    queryFn: async () => {
      const { data, error } = await db
        .from('proponentes')
        .select('id, nome')
        .eq('ativo', true)
        .order('nome')

      if (error) throw new Error(error.message)
      return (data ?? []) as Array<{ id: string; nome: string }>
    },
  })
}
