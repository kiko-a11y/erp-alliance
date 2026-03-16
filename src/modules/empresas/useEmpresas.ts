import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Empresa } from '@/types'

// Lista todas as empresas
export function useEmpresas() {
  return useQuery({
    queryKey: ['empresas'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('empresas')
        .select('*')
        .order('razao_social')
      if (error) throw error
      return data as Empresa[]
    },
  })
}

// Lista para dropdowns (apenas ativas)
export function useEmpresasSelect() {
  return useQuery({
    queryKey: ['empresas-select'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('empresas')
        .select('id, razao_social, nome_fantasia, cnpj, regime_tributario')
        .eq('ativa', true)
        .order('razao_social')
      if (error) throw error
      return data as Pick<Empresa, 'id' | 'razao_social' | 'nome_fantasia' | 'cnpj' | 'regime_tributario'>[]
    },
  })
}

// Criar empresa
export function useCreateEmpresa() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (data: Omit<Empresa, 'id' | 'created_at' | 'updated_at'>) => {
      const { error } = await supabase.from('empresas').insert(data)
      if (error) throw error
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['empresas'] })
      qc.invalidateQueries({ queryKey: ['empresas-select'] })
    },
  })
}

// Atualizar empresa
export function useUpdateEmpresa() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<Empresa> & { id: string }) => {
      const { error } = await supabase.from('empresas').update(data).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['empresas'] })
      qc.invalidateQueries({ queryKey: ['empresas-select'] })
    },
  })
}

// Labels para regime tributário
export const REGIME_LABELS: Record<string, string> = {
  simples: 'Simples Nacional',
  presumido: 'Lucro Presumido',
  lucro_real: 'Lucro Real',
}
