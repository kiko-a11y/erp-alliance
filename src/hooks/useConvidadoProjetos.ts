import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

export interface ConvidadoProjeto {
  id: string
  nome: string
  status: string
}

/**
 * Busca projetos vinculados ao convidado (não finalizados).
 * Usado na Sidebar para listar os projetos acessíveis.
 */
export function useConvidadoProjetos(projetoIds: string[]) {
  return useQuery({
    queryKey: ['convidado-projetos', projetoIds],
    queryFn: async () => {
      if (projetoIds.length === 0) return []
      const { data, error } = await db
        .from('projetos')
        .select('id, nome, status')
        .in('id', projetoIds)
        .neq('status', 'finalizado')
        .order('nome')
      if (error) throw new Error(error.message)
      return data as ConvidadoProjeto[]
    },
    enabled: projetoIds.length > 0,
  })
}
