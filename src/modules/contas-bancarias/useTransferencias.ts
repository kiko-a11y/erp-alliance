import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { TransferenciaBancaria } from '@/types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

const TRANSFERENCIA_SELECT = `
  *,
  conta_origem:contas_bancarias!conta_origem_id(nome, banco_nome),
  conta_destino:contas_bancarias!conta_destino_id(nome, banco_nome)
`

export interface TransferenciaInsert {
  conta_origem_id: string
  conta_destino_id: string
  valor: number
  data_transferencia: string
  descricao?: string
  created_by?: string
}

// ---------- API ----------

async function fetchTransferencias(): Promise<TransferenciaBancaria[]> {
  const { data, error } = await db
    .from('transferencias_bancarias')
    .select(TRANSFERENCIA_SELECT)
    .order('data_transferencia', { ascending: false })
    .limit(100)

  if (error) throw new Error(error.message)
  return (data ?? []) as TransferenciaBancaria[]
}

async function createTransferencia(input: TransferenciaInsert): Promise<TransferenciaBancaria> {
  const { data, error } = await db
    .from('transferencias_bancarias')
    .insert(input)
    .select(TRANSFERENCIA_SELECT)
    .single()

  if (error) throw new Error(error.message)
  return data as TransferenciaBancaria
}

async function updateTransferenciaStatus(
  id: string,
  status: 'realizada' | 'cancelada'
): Promise<TransferenciaBancaria> {
  const { data, error } = await db
    .from('transferencias_bancarias')
    .update({ status })
    .eq('id', id)
    .select(TRANSFERENCIA_SELECT)
    .single()

  if (error) throw new Error(error.message)
  return data as TransferenciaBancaria
}

// ---------- Hooks ----------

export function useTransferencias() {
  return useQuery({
    queryKey: ['transferencias-bancarias'],
    queryFn: fetchTransferencias,
  })
}

export function useCreateTransferencia() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createTransferencia,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transferencias-bancarias'] })
      queryClient.invalidateQueries({ queryKey: ['saldo-por-conta'] })
      queryClient.invalidateQueries({ queryKey: ['fluxo-caixa'] })
    },
  })
}

export function useUpdateTransferenciaStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'realizada' | 'cancelada' }) =>
      updateTransferenciaStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transferencias-bancarias'] })
      queryClient.invalidateQueries({ queryKey: ['saldo-por-conta'] })
      queryClient.invalidateQueries({ queryKey: ['fluxo-caixa'] })
    },
  })
}
