import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { ContaBancaria } from '@/types'

// ---------- Types ----------

export interface ContaBancariaInsert {
  empresa_id?: string
  nome: string
  banco_codigo: string
  banco_nome: string
  agencia: string
  conta: string
  tipo_conta?: 'corrente' | 'poupanca'
  pix?: string
  tipo_pix?: 'cpf' | 'cnpj' | 'email' | 'telefone' | 'aleatoria'
  saldo_inicial?: number
  data_saldo_inicial?: string
  ativa?: boolean
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Database type is placeholder until generated via Supabase CLI
const db = supabase as any

// ---------- API functions ----------

async function fetchContasBancarias(): Promise<ContaBancaria[]> {
  const { data, error } = await db
    .from('contas_bancarias')
    .select('*')
    .order('nome', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []) as ContaBancaria[]
}

async function fetchContaBancaria(id: string): Promise<ContaBancaria> {
  const { data, error } = await db
    .from('contas_bancarias')
    .select('*')
    .eq('id', id)
    .single()

  if (error) throw new Error(error.message)
  return data as ContaBancaria
}

async function createContaBancaria(input: ContaBancariaInsert): Promise<ContaBancaria> {
  const { data, error } = await db
    .from('contas_bancarias')
    .insert(input)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as ContaBancaria
}

async function updateContaBancaria(id: string, input: Partial<ContaBancariaInsert>): Promise<ContaBancaria> {
  const { data, error } = await db
    .from('contas_bancarias')
    .update(input)
    .eq('id', id)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data as ContaBancaria
}

// ---------- Hooks ----------

export function useContasBancarias() {
  return useQuery({
    queryKey: ['contas-bancarias'],
    queryFn: fetchContasBancarias,
    staleTime: 5 * 60 * 1000,
  })
}

export function useContaBancaria(id: string | undefined) {
  return useQuery({
    queryKey: ['conta-bancaria', id],
    queryFn: () => fetchContaBancaria(id!),
    enabled: !!id,
  })
}

export function useCreateContaBancaria() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createContaBancaria,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contas-bancarias'] })
    },
  })
}

export function useUpdateContaBancaria() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...data }: Partial<ContaBancariaInsert> & { id: string }) =>
      updateContaBancaria(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['contas-bancarias'] })
      queryClient.invalidateQueries({ queryKey: ['conta-bancaria', variables.id] })
    },
  })
}

// Hook para dropdowns (so contas ativas, campos leves)
export function useContasBancariasSelect() {
  return useQuery({
    queryKey: ['contas-bancarias-select'],
    queryFn: async () => {
      const { data, error } = await db
        .from('contas_bancarias')
        .select('id, nome, banco_nome')
        .eq('ativa', true)
        .order('nome', { ascending: true })

      if (error) throw new Error(error.message)
      return (data ?? []) as Array<{ id: string; nome: string; banco_nome: string }>
    },
    staleTime: 5 * 60 * 1000,
  })
}

// ---------- Constantes ----------

export const BANCOS_COMUNS: Array<{ codigo: string; nome: string }> = [
  { codigo: '001', nome: 'Banco do Brasil' },
  { codigo: '033', nome: 'Santander' },
  { codigo: '104', nome: 'Caixa Economica Federal' },
  { codigo: '237', nome: 'Bradesco' },
  { codigo: '341', nome: 'Itau Unibanco' },
  { codigo: '756', nome: 'Sicoob' },
  { codigo: '748', nome: 'Sicredi' },
  { codigo: '077', nome: 'Inter' },
  { codigo: '260', nome: 'Nubank' },
  { codigo: '336', nome: 'C6 Bank' },
]

export const TIPO_CONTA_LABELS: Record<string, string> = {
  corrente: 'Conta Corrente',
  poupanca: 'Conta Poupanca',
}

export const TIPO_PIX_LABELS: Record<string, string> = {
  cpf: 'CPF',
  cnpj: 'CNPJ',
  email: 'E-mail',
  telefone: 'Telefone',
  aleatoria: 'Chave Aleatoria',
}
