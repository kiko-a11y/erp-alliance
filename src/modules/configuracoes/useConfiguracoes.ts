import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import type { BusinessUnit, User, PlanoContasAdmin, TipoBU, UserRole } from '@/types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

// ═══════════════════════════════════════════════════════════
//  PROJETOS ATIVOS (para seletor de convidado)
// ═══════════════════════════════════════════════════════════

export interface ProjetoOption {
  id: string
  nome: string
  status: string
}

export function useProjetosAtivos() {
  return useQuery({
    queryKey: ['config-projetos-ativos'],
    queryFn: async () => {
      const { data, error } = await db
        .from('projetos')
        .select('id, nome, status')
        .in('status', ['em_orcamento', 'aprovado', 'em_execucao'])
        .order('nome')
      if (error) throw new Error(error.message)
      return data as ProjetoOption[]
    },
  })
}

// ═══════════════════════════════════════════════════════════
//  BUSINESS UNITS
// ═══════════════════════════════════════════════════════════

export function useBusinessUnits() {
  return useQuery({
    queryKey: ['config-bus'],
    queryFn: async () => {
      const { data, error } = await db
        .from('business_units')
        .select('*')
        .order('nome')
      if (error) throw new Error(error.message)
      return data as BusinessUnit[]
    },
  })
}

export interface BUInsert {
  nome: string
  tipo_bu: TipoBU
  cnpj?: string
  cidade?: string
  ativo?: boolean
}

export function useCreateBusinessUnit() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (bu: BUInsert) => {
      const { error } = await db.from('business_units').insert(bu)
      if (error) throw new Error(error.message)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['config-bus'] }),
  })
}

export function useUpdateBusinessUnit() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...fields }: Partial<BusinessUnit> & { id: string }) => {
      const { error } = await db.from('business_units').update(fields).eq('id', id)
      if (error) throw new Error(error.message)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['config-bus'] }),
  })
}

// ═══════════════════════════════════════════════════════════
//  USERS
// ═══════════════════════════════════════════════════════════

export interface ConfigUser extends User {
  business_units: Array<{ id: string; nome: string }>
  menus_ocultos: string[]
}

export function useConfigUsers() {
  return useQuery({
    queryKey: ['config-users'],
    queryFn: async () => {
      const { data, error } = await db
        .from('users')
        .select('id, email, nome, role, ativo, created_at, menus_ocultos, user_business_units(bu_id, business_units(id, nome))')
        .order('nome')
      if (error) throw new Error(error.message)

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return ((data || []) as any[]).map((u) => ({
        ...u,
        menus_ocultos: u.menus_ocultos ?? [],
        business_units: (u.user_business_units || []).map((ub: any) => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
          id: ub.business_units?.id,
          nome: ub.business_units?.nome,
        })).filter((b: any) => b.id), // eslint-disable-line @typescript-eslint/no-explicit-any
      })) as ConfigUser[]
    },
  })
}

export interface CreateUserInput {
  email: string
  nome: string
  role: UserRole
  password: string
  enviarConvite?: boolean
  buIds: string[]
  projetoIds?: string[] // apenas para convidado
}

export function useCreateUser() {
  const qc = useQueryClient()
  const { pauseAuthListener, resumeAuthListener } = useAuth()
  return useMutation({
    mutationFn: async (input: CreateUserInput) => {
      // Salvar sessao do admin antes de criar o novo usuario
      const { data: sessionData } = await supabase.auth.getSession()
      const adminSession = sessionData.session

      // Pausar listener de auth para evitar que o signUp troque o usuario logado
      pauseAuthListener()

      let userId: string

      try {
        // 1. Create auth user via signUp (isso troca a sessao para o novo usuario)
        const { data: authData, error: authError } = await supabase.auth.signUp({
          email: input.email,
          password: input.password,
        })

        if (authError) {
          if (authError.message.includes('already registered')) {
            const { data: existing } = await db
              .from('users')
              .select('id')
              .eq('email', input.email)
              .maybeSingle()
            if (existing) {
              throw new Error('Usuario ja cadastrado no sistema.')
            }
            // Auth existe mas users nao — buscar ID via signIn temporario
            const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
              email: input.email,
              password: input.password,
            })
            if (signInError) {
              // Restaurar sessao do admin antes de dar erro
              if (adminSession) await supabase.auth.setSession(adminSession)
              throw new Error('Usuario existe no auth mas nao foi possivel recuperar. Verifique a senha ou delete no Supabase Dashboard.')
            }
            userId = signInData.user.id
          } else {
            throw new Error(authError.message)
          }
        } else {
          if (!authData.user) throw new Error('Falha ao criar usuario no auth')
          userId = authData.user.id
        }

        // 2. Restaurar sessao do admin ANTES de fazer insert (para ter permissao)
        if (adminSession) {
          await supabase.auth.setSession(adminSession)
        }

        // 3. Insert into users table (upsert para evitar duplicatas)
        const { error: userError } = await db.from('users').upsert({
          id: userId,
          email: input.email,
          nome: input.nome,
          role: input.role,
          ativo: true,
        }, { onConflict: 'id' })
        if (userError) throw new Error(userError.message)

        // 4. Assign BUs (apenas para roles internos)
        if (input.buIds.length > 0 && input.role !== 'convidado') {
          const rows = input.buIds.map((buId) => ({ user_id: userId, bu_id: buId }))
          const { error: buError } = await db.from('user_business_units').upsert(rows, { onConflict: 'user_id,bu_id', ignoreDuplicates: true })
          if (buError) throw new Error(buError.message)
        }

        // 5. Assign projetos (apenas para convidado)
        if (input.role === 'convidado' && input.projetoIds && input.projetoIds.length > 0) {
          const rows = input.projetoIds.map((pid) => ({ user_id: userId, projeto_id: pid }))
          const { error: pcError } = await db.from('projeto_convidados').insert(rows)
          if (pcError) throw new Error(pcError.message)
        }

        // 6. Se enviarConvite, disparar email de reset de senha
        if (input.enviarConvite) {
          await supabase.auth.resetPasswordForEmail(input.email, {
            redirectTo: `${window.location.origin}/login`,
          })
        }

        return userId
      } finally {
        // Sempre retomar o listener, mesmo em caso de erro
        resumeAuthListener()
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['config-users'] }),
  })
}

export function useUpdateUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, nome, role, ativo }: { id: string; nome?: string; role?: UserRole; ativo?: boolean }) => {
      const fields: Record<string, unknown> = {}
      if (nome !== undefined) fields.nome = nome
      if (role !== undefined) fields.role = role
      if (ativo !== undefined) fields.ativo = ativo
      const { error } = await db.from('users').update(fields).eq('id', id)
      if (error) throw new Error(error.message)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['config-users'] }),
  })
}

export function useAssignBU() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ userId, buId }: { userId: string; buId: string }) => {
      const { error } = await db.from('user_business_units').insert({ user_id: userId, bu_id: buId })
      if (error) throw new Error(error.message)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['config-users'] }),
  })
}

export function useRemoveBU() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ userId, buId }: { userId: string; buId: string }) => {
      const { error } = await db
        .from('user_business_units')
        .delete()
        .eq('user_id', userId)
        .eq('bu_id', buId)
      if (error) throw new Error(error.message)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['config-users'] }),
  })
}

export function useUpdateUserMenus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ userId, menusOcultos }: { userId: string; menusOcultos: string[] }) => {
      const { error } = await db.from('users').update({ menus_ocultos: menusOcultos }).eq('id', userId)
      if (error) throw new Error(error.message)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['config-users'] }),
  })
}

export function useResetPassword() {
  return useMutation({
    mutationFn: async (email: string) => {
      const { error } = await db.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/`,
      })
      if (error) throw new Error(error.message)
    },
  })
}

export function useDeleteUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (userId: string) => {
      // Remover associações de BU primeiro
      const { error: buError } = await db.from('user_business_units').delete().eq('user_id', userId)
      if (buError) throw new Error(buError.message)
      // Remover da tabela users
      const { error } = await db.from('users').delete().eq('id', userId)
      if (error) throw new Error(error.message)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['config-users'] }),
  })
}

// ═══════════════════════════════════════════════════════════
//  PLANO DE CONTAS ADMIN
// ═══════════════════════════════════════════════════════════

export function usePlanoContasAdmin() {
  return useQuery({
    queryKey: ['config-plano-contas'],
    queryFn: async () => {
      const { data, error } = await db
        .from('plano_contas_admin')
        .select('*')
        .order('grupo')
        .order('ordem')
      if (error) throw new Error(error.message)
      return data as PlanoContasAdmin[]
    },
  })
}

export interface PlanoContasInsert {
  codigo: string
  nome: string
  tipo: 'despesa' | 'receita'
  grupo?: string
  ordem: number
  ativo?: boolean
}

export function useCreatePlanoContas() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: PlanoContasInsert) => {
      const { error } = await db.from('plano_contas_admin').insert(input)
      if (error) throw new Error(error.message)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['config-plano-contas'] }),
  })
}

export function useUpdatePlanoContas() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...fields }: Partial<PlanoContasAdmin> & { id: string }) => {
      const { error } = await db.from('plano_contas_admin').update(fields).eq('id', id)
      if (error) throw new Error(error.message)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['config-plano-contas'] }),
  })
}

// ═══════════════════════════════════════════════════════════
//  CONFIGURAÇÕES GERAIS
// ═══════════════════════════════════════════════════════════

export interface ConfigItem {
  id: string
  chave: string
  valor: Record<string, unknown>
  descricao?: string
}

export function useConfigGeral() {
  return useQuery({
    queryKey: ['config-geral'],
    queryFn: async () => {
      const { data, error } = await db
        .from('configuracoes')
        .select('*')
        .order('chave')
      if (error) throw new Error(error.message)
      return data as ConfigItem[]
    },
  })
}

export function useUpdateConfigGeral() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ chave, valor }: { chave: string; valor: Record<string, unknown> }) => {
      const { error } = await db
        .from('configuracoes')
        .update({ valor })
        .eq('chave', chave)
      if (error) throw new Error(error.message)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['config-geral'] }),
  })
}
