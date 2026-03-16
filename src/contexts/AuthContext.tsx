import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from 'react'
import { supabase } from '@/lib/supabase'
import type { Session } from '@supabase/supabase-js'

// ---------- Types ----------

type UserRole = 'operacional' | 'financeiro' | 'gerente' | 'diretoria' | 'convidado'

interface BusinessUnitInfo {
  id: string
  nome: string
  tipo_bu: string
}

export interface AuthUser {
  id: string
  email: string
  nome: string
  role: UserRole
  ativo: boolean
  avatar_url?: string | null
  business_units: BusinessUnitInfo[]
  projeto_ids?: string[] // apenas para convidado: IDs dos projetos vinculados (não finalizados)
}

export interface AuthContextType {
  user: AuthUser | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>
  signOut: () => Promise<void>
}

// ---------- Context ----------

const AuthContext = createContext<AuthContextType | undefined>(undefined)

// ---------- Provider ----------

interface AuthProviderProps {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  /**
   * Busca perfil do usuário na tabela public.users e suas BUs associadas.
   * Nota: usa type assertions pois o tipo Database é placeholder até geração via Supabase CLI.
   */
  const fetchUserProfile = useCallback(
    async (session: Session): Promise<AuthUser | null> => {
      const userId = session.user.id

      // Buscar perfil
      const { data: profile, error: profileError } = await supabase
        .from('users' as string)
        .select('id, email, nome, role, ativo, avatar_url')
        .eq('id', userId)
        .single() as { data: { id: string; email: string; nome: string; role: string; ativo: boolean; avatar_url?: string | null } | null; error: { message: string } | null }

      if (profileError || !profile) {
        console.error('Erro ao buscar perfil do usuário:', JSON.stringify(profileError))
        return null
      }

      // Buscar BUs do usuário
      const { data: userBUs, error: busError } = await supabase
        .from('user_business_units' as string)
        .select(`
          business_unit:business_units (
            id,
            nome,
            tipo_bu
          )
        `)
        .eq('user_id', userId) as { data: Array<{ business_unit: BusinessUnitInfo | null }> | null; error: { message: string } | null }

      if (busError) {
        console.error('Erro ao buscar BUs do usuário:', busError)
      }

      const businessUnits: BusinessUnitInfo[] =
        userBUs
          ?.map((item) => item.business_unit)
          .filter((bu): bu is BusinessUnitInfo => bu !== null) ?? []

      // Para convidados, buscar projetos vinculados (não finalizados)
      let projetoIds: string[] | undefined
      if (profile.role === 'convidado') {
        const { data: pcRows } = await supabase
          .from('projeto_convidados' as string)
          .select('projeto_id, projetos:projetos!inner(status)')
          .eq('user_id', userId) as {
            data: Array<{ projeto_id: string; projetos: { status: string } }> | null
            error: { message: string } | null
          }
        projetoIds = (pcRows ?? [])
          .filter((r) => r.projetos?.status !== 'finalizado')
          .map((r) => r.projeto_id)
      }

      return {
        id: profile.id,
        email: profile.email,
        nome: profile.nome,
        role: profile.role as UserRole,
        ativo: profile.ativo,
        avatar_url: profile.avatar_url,
        business_units: businessUnits,
        projeto_ids: projetoIds,
      }
    },
    []
  )

  /**
   * Inicializa a sessão e escuta alterações de autenticação.
   */
  useEffect(() => {
    let mounted = true

    // Timeout de seguranca: se getSession travar (ex: lock corrompido), libera o loading
    const safetyTimeout = setTimeout(() => {
      if (mounted && loading) {
        console.warn('Auth: timeout de seguranca atingido, liberando loading')
        setLoading(false)
      }
    }, 5000)

    const initialize = async () => {
      try {
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession()

        if (sessionError) {
          console.warn('Auth: erro ao recuperar sessao, limpando dados corrompidos:', sessionError.message)
          // Limpa sessao corrompida automaticamente (evita ter que fazer localStorage.clear() manual)
          await supabase.auth.signOut({ scope: 'local' })
          if (mounted) setUser(null)
          return
        }

        if (session && mounted) {
          const profile = await fetchUserProfile(session)
          if (mounted) {
            if (profile) {
              setUser(profile)
            } else {
              // Perfil nao encontrado — sessao invalida, limpa
              console.warn('Auth: perfil nao encontrado, limpando sessao')
              await supabase.auth.signOut({ scope: 'local' })
              setUser(null)
            }
          }
        }
      } catch (err) {
        console.error('Erro ao inicializar sessão:', err)
        // Em caso de erro inesperado, limpa sessao para nao travar
        try {
          await supabase.auth.signOut({ scope: 'local' })
        } catch { /* ignora */ }
        if (mounted) setUser(null)
      } finally {
        clearTimeout(safetyTimeout)
        if (mounted) setLoading(false)
      }
    }

    initialize()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return

      if (event === 'SIGNED_IN' && session) {
        const profile = await fetchUserProfile(session)
        if (mounted) setUser(profile)
      } else if (event === 'SIGNED_OUT') {
        if (mounted) setUser(null)
      } else if (event === 'TOKEN_REFRESHED' && session) {
        const profile = await fetchUserProfile(session)
        if (mounted) setUser(profile)
      }
    })

    return () => {
      mounted = false
      clearTimeout(safetyTimeout)
      subscription.unsubscribe()
    }
  }, [fetchUserProfile])

  /**
   * Login com email e senha.
   */
  const signIn = useCallback(
    async (
      email: string,
      password: string
    ): Promise<{ error: Error | null }> => {
      try {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        })

        if (error) {
          return { error: new Error(error.message) }
        }

        return { error: null }
      } catch (err) {
        return {
          error:
            err instanceof Error
              ? err
              : new Error('Erro desconhecido ao fazer login'),
        }
      }
    },
    []
  )

  /**
   * Logout.
   */
  const signOut = useCallback(async () => {
    await supabase.auth.signOut({ scope: 'local' })
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

// ---------- Hook ----------

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth deve ser utilizado dentro de um AuthProvider')
  }
  return context
}
