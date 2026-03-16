import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Cliente } from '@/types'

// ---------- Types ----------

export interface ClienteInsert {
  cnpj?: string
  cpf?: string
  razao_social: string
  nome_fantasia?: string
  contato?: Cliente['contato']
  ativo?: boolean
}

export interface ClienteFilters {
  busca?: string
  ativo?: boolean | 'todos'
  page?: number
  pageSize?: number
}

interface ClienteListResult {
  data: Cliente[]
  count: number
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Database type is placeholder until generated via Supabase CLI
const db = supabase as any

// ---------- API functions ----------

async function fetchClientes(filters: ClienteFilters): Promise<ClienteListResult> {
  const { busca, ativo, page = 1, pageSize = 20 } = filters

  let query = db
    .from('clientes')
    .select('*', { count: 'exact' })

  if (busca) {
    query = query.or(
      `razao_social.ilike.%${busca}%,nome_fantasia.ilike.%${busca}%,cnpj.ilike.%${busca}%,cpf.ilike.%${busca}%`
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
    data: (data ?? []) as Cliente[],
    count: count ?? 0,
  }
}

async function fetchCliente(id: string): Promise<Cliente> {
  const { data, error } = await db
    .from('clientes')
    .select('*')
    .eq('id', id)
    .single()

  if (error) throw new Error(error.message)
  return data as Cliente
}

async function createCliente(input: ClienteInsert): Promise<Cliente> {
  const { data, error } = await db
    .from('clientes')
    .insert(input)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as Cliente
}

async function updateCliente(id: string, input: Partial<ClienteInsert>): Promise<Cliente> {
  const { data, error } = await db
    .from('clientes')
    .update(input)
    .eq('id', id)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as Cliente
}

async function toggleClienteAtivo(id: string, ativo: boolean): Promise<void> {
  const { error } = await db
    .from('clientes')
    .update({ ativo })
    .eq('id', id)

  if (error) throw new Error(error.message)
}

// ---------- Hooks ----------

export function useClientes(filters: ClienteFilters) {
  return useQuery({
    queryKey: ['clientes', filters],
    queryFn: () => fetchClientes(filters),
  })
}

export function useCliente(id: string | undefined) {
  return useQuery({
    queryKey: ['cliente', id],
    queryFn: () => fetchCliente(id!),
    enabled: !!id,
  })
}

export function useCreateCliente() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createCliente,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clientes'] })
    },
  })
}

export function useUpdateCliente() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, ...data }: Partial<ClienteInsert> & { id: string }) =>
      updateCliente(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['clientes'] })
      queryClient.invalidateQueries({ queryKey: ['cliente', variables.id] })
    },
  })
}

export function useToggleClienteAtivo() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, ativo }: { id: string; ativo: boolean }) =>
      toggleClienteAtivo(id, ativo),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clientes'] })
    },
  })
}

// ---------- Direct insert (para importacao em massa, sem mutation queue) ----------

export async function createClienteDirect(input: ClienteInsert): Promise<Cliente> {
  const { data, error } = await db
    .from('clientes')
    .insert(input)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as Cliente
}
