import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Escola, Turma, Aluno, AlunoParcela, TipoEscola, StatusTurma, StatusAluno, TipoParcela } from '@/types'
import toast from 'react-hot-toast'

// ────────────────────────────────────────────────────────────
// ESCOLAS
// ────────────────────────────────────────────────────────────

export function useEscolas() {
  return useQuery({
    queryKey: ['escolas'],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('escolas')
        .select('*, turmas(count)')
        .order('nome')
      if (error) throw error
      return (data ?? []).map((e: any) => ({
        ...e,
        turmas_count: e.turmas?.[0]?.count ?? 0,
      })) as Escola[]
    },
    staleTime: 30_000,
    refetchOnMount: 'always',
  })
}

export function useEscola(id?: string) {
  return useQuery({
    queryKey: ['escolas', id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('escolas')
        .select('*')
        .eq('id', id)
        .single()
      if (error) throw error
      return data as Escola
    },
    staleTime: 30_000,
  })
}

export function useCreateEscola() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      nome: string; tipo: TipoEscola; cidade?: string; estado?: string
      telefone?: string; email?: string; observacoes?: string
    }) => {
      const { data, error } = await (supabase as any).from('escolas').insert(payload).select().single()
      if (error) throw error
      return data as Escola
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['escolas'] }); toast.success('Escola criada!') },
    onError: () => toast.error('Erro ao criar escola'),
  })
}

export function useUpdateEscola() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...payload }: Partial<Escola> & { id: string }) => {
      const { data, error } = await (supabase as any).from('escolas').update(payload).eq('id', id).select().single()
      if (error) throw error
      return data as Escola
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['escolas'] })
      qc.invalidateQueries({ queryKey: ['escolas', vars.id] })
      toast.success('Escola atualizada!')
    },
    onError: () => toast.error('Erro ao atualizar escola'),
  })
}

export function useDeleteEscola() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from('escolas').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['escolas'] }); toast.success('Escola removida') },
    onError: () => toast.error('Erro ao remover escola'),
  })
}

// ────────────────────────────────────────────────────────────
// TURMAS
// ────────────────────────────────────────────────────────────

export function useTurmasByEscola(escolaId?: string) {
  return useQuery({
    queryKey: ['turmas', { escolaId }],
    enabled: !!escolaId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('turmas')
        .select('*, alunos(count)')
        .eq('escola_id', escolaId)
        .order('ano_formatura', { ascending: false })
        .order('nome')
      if (error) throw error
      return (data ?? []).map((t: any) => ({
        ...t,
        alunos_count: t.alunos?.[0]?.count ?? 0,
      })) as Turma[]
    },
    staleTime: 30_000,
    refetchOnMount: 'always',
  })
}

export function useTurma(id?: string) {
  return useQuery({
    queryKey: ['turmas', id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('turmas')
        .select('*, escola:escolas(id, nome, tipo)')
        .eq('id', id)
        .single()
      if (error) throw error
      return data as Turma
    },
    staleTime: 30_000,
  })
}

export function useCreateTurma() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      escola_id: string; nome: string; curso?: string
      ano_formatura?: number; data_cerimonia?: string
      local_cerimonia?: string; status?: StatusTurma; observacoes?: string
    }) => {
      const { data, error } = await (supabase as any).from('turmas').insert(payload).select().single()
      if (error) throw error
      return data as Turma
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['turmas', { escolaId: vars.escola_id }] })
      qc.invalidateQueries({ queryKey: ['escolas'] })
      toast.success('Turma criada!')
    },
    onError: () => toast.error('Erro ao criar turma'),
  })
}

export function useUpdateTurma() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...payload }: Partial<Turma> & { id: string }) => {
      const { data, error } = await (supabase as any).from('turmas').update(payload).eq('id', id).select().single()
      if (error) throw error
      return data as Turma
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['turmas'] })
      qc.invalidateQueries({ queryKey: ['escolas'] })
      toast.success('Turma atualizada!')
    },
    onError: () => toast.error('Erro ao atualizar turma'),
  })
}

export function useDeleteTurma() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from('turmas').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['turmas'] }); qc.invalidateQueries({ queryKey: ['escolas'] }); toast.success('Turma removida') },
    onError: () => toast.error('Erro ao remover turma'),
  })
}

// ────────────────────────────────────────────────────────────
// ALUNOS
// ────────────────────────────────────────────────────────────

export function useAlunosByTurma(turmaId?: string) {
  return useQuery({
    queryKey: ['alunos', { turmaId }],
    enabled: !!turmaId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('alunos')
        .select('*, aluno_parcelas(id, status, valor, data_vencimento)')
        .eq('turma_id', turmaId)
        .order('nome')
      if (error) throw error
      return (data ?? []).map((a: any) => {
        const parcelas: AlunoParcela[] = a.aluno_parcelas ?? []
        return {
          ...a,
          parcelas,
          total_pago: parcelas.filter(p => p.status === 'pago').reduce((s: number, p: any) => s + (p.valor_pago ?? p.valor), 0),
          total_pendente: parcelas.filter(p => p.status === 'pendente').reduce((s: number, p: any) => s + p.valor, 0),
          total_vencido: parcelas.filter(p => p.status === 'vencido').reduce((s: number, p: any) => s + p.valor, 0),
        }
      }) as Aluno[]
    },
    staleTime: 30_000,
    refetchOnMount: 'always',
  })
}

export function useAluno(id?: string) {
  return useQuery({
    queryKey: ['alunos', id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('alunos')
        .select('*, turma:turmas(id, nome, curso, escola:escolas(id, nome)), aluno_parcelas(*)')
        .eq('id', id)
        .single()
      if (error) throw error
      const parcelas: AlunoParcela[] = data.aluno_parcelas ?? []
      return {
        ...data,
        parcelas,
        total_pago: parcelas.filter(p => p.status === 'pago').reduce((s: number, p: any) => s + (p.valor_pago ?? p.valor), 0),
        total_pendente: parcelas.filter(p => p.status === 'pendente').reduce((s: number, p: any) => s + p.valor, 0),
        total_vencido: parcelas.filter(p => p.status === 'vencido').reduce((s: number, p: any) => s + p.valor, 0),
      } as Aluno
    },
    staleTime: 30_000,
    refetchOnMount: 'always',
  })
}

export function useCreateAluno() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      turma_id: string; nome: string; cpf?: string; rg?: string
      email?: string; telefone?: string; data_nascimento?: string
      endereco?: string; cidade?: string; estado?: string; cep?: string
      responsavel_nome?: string; responsavel_cpf?: string
      responsavel_email?: string; responsavel_telefone?: string
      valor_pacote: number; desconto?: number; valor_final: number
      status?: StatusAluno; observacoes?: string
    }) => {
      const { data, error } = await (supabase as any).from('alunos').insert({
        ...payload,
        desconto: payload.desconto ?? 0,
      }).select().single()
      if (error) throw error
      return data as Aluno
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['alunos', { turmaId: vars.turma_id }] })
      qc.invalidateQueries({ queryKey: ['turmas'] })
      toast.success('Aluno cadastrado!')
    },
    onError: () => toast.error('Erro ao cadastrar aluno'),
  })
}

export function useUpdateAluno() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...payload }: Partial<Aluno> & { id: string }) => {
      const { data, error } = await (supabase as any).from('alunos').update(payload).eq('id', id).select().single()
      if (error) throw error
      return data as Aluno
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['alunos', vars.id] })
      qc.invalidateQueries({ queryKey: ['alunos'] })
      toast.success('Aluno atualizado!')
    },
    onError: () => toast.error('Erro ao atualizar aluno'),
  })
}

export function useDeleteAluno() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from('alunos').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['alunos'] }); toast.success('Aluno removido') },
    onError: () => toast.error('Erro ao remover aluno'),
  })
}

// ────────────────────────────────────────────────────────────
// PARCELAS
// ────────────────────────────────────────────────────────────

export function useCreateParcelas() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (parcelas: {
      aluno_id: string; numero: number; descricao?: string
      tipo: TipoParcela; valor: number; data_vencimento: string
    }[]) => {
      const { data, error } = await (supabase as any).from('aluno_parcelas').insert(parcelas).select()
      if (error) throw error
      return data as AlunoParcela[]
    },
    onSuccess: (data) => {
      if (data?.[0]) qc.invalidateQueries({ queryKey: ['alunos', data[0].aluno_id] })
      toast.success('Parcelas geradas!')
    },
    onError: () => toast.error('Erro ao gerar parcelas'),
  })
}

export function useUpdateParcela() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...payload }: Partial<AlunoParcela> & { id: string }) => {
      const { data, error } = await (supabase as any).from('aluno_parcelas').update(payload).eq('id', id).select().single()
      if (error) throw error
      return data as AlunoParcela
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['alunos', data.aluno_id] })
      qc.invalidateQueries({ queryKey: ['alunos'] })
    },
    onError: () => toast.error('Erro ao atualizar parcela'),
  })
}

export function useDeleteParcela() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, alunoId }: { id: string; alunoId: string }) => {
      const { error } = await (supabase as any).from('aluno_parcelas').delete().eq('id', id)
      if (error) throw error
      return alunoId
    },
    onSuccess: (alunoId) => {
      qc.invalidateQueries({ queryKey: ['alunos', alunoId] })
      toast.success('Parcela removida')
    },
    onError: () => toast.error('Erro ao remover parcela'),
  })
}

// Dashboard de inadimplência
export function useInadimplenciaAlunos() {
  return useQuery({
    queryKey: ['inadimplencia-alunos'],
    queryFn: async () => {
      const hoje = new Date().toISOString().split('T')[0]
      const { data, error } = await (supabase as any)
        .from('aluno_parcelas')
        .select('*, aluno:alunos(id, nome, turma:turmas(id, nome, escola:escolas(id, nome)))')
        .eq('status', 'pendente')
        .lt('data_vencimento', hoje)
        .order('data_vencimento')
      if (error) throw error
      return data ?? []
    },
    staleTime: 30_000,
    refetchOnMount: 'always',
  })
}
