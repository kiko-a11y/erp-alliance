import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
  type ReactNode,
} from 'react'
import { supabase } from '@/lib/supabase'
import { useQueryClient } from '@tanstack/react-query'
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
  menus_ocultos: string[] // hrefs de menu ocultos para este usuário
}

export interface AuthContextType {
  user: AuthUser | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>
  signOut: () => Promise<void>
  /** Bloqueia o listener de auth durante criação de usuários pelo admin */
  pauseAuthListener: () => void
  resumeAuthListener: () => void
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
  const authListenerPaused = useRef(false)
  const queryClient = useQueryClient()

  /**
   * Busca perfil do usuário na tabela public.users e suas BUs associadas.
   * Usa maybeSingle() para evitar erro 406/PGRST116 quando o perfil não existe.
   */
  const fetchUserProfile = useCallback(
    async (session: Session): Promise<AuthUser | null> => {
      const userId = session.user.id

      // Timeout de 10s para evitar travamento infinito
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 10000)

      try {
      // Buscar perfil — maybeSingle retorna null sem erro quando não encontra
      const { data: profile, error: profileError } = await supabase
        .from('users' as string)
        .select('id, email, nome, role, ativo, avatar_url, menus_ocultos')
        .eq('id', userId)
        .maybeSingle() as { data: { id: string; email: string; nome: string; role: string; ativo: boolean; avatar_url?: string | null; menus_ocultos?: string[] | null } | null; error: { message: string } | null }

      if (profileError) {
        console.error('Erro ao buscar perfil do usuário:', JSON.stringify(profileError))
        return null
      }

      if (!profile) {
        console.warn('Auth: perfil nao encontrado na tabela users para userId:', userId)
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
        menus_ocultos: profile.menus_ocultos ?? [],
      }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          console.error('Auth: fetchUserProfile timeout (10s)')
        } else {
          console.error('Auth: fetchUserProfile error:', err)
        }
        return null
      } finally {
        clearTimeout(timeoutId)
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
      // Ignorar eventos de auth durante criação de usuários pelo admin
      if (authListenerPaused.current) return

      if (event === 'SIGNED_IN' && session) {
        const profile = await fetchUserProfile(session)
        if (mounted) setUser(profile)
      } else if (event === 'SIGNED_OUT') {
        if (mounted) setUser(null)
      } else if (event === 'TOKEN_REFRESHED' && session) {
        const profile = await fetchUserProfile(session)
        if (mounted) {
          setUser(profile)
          // Invalidar cache do React Query para refetch com o novo token
          queryClient.invalidateQueries()
        }
      }
    })

    // Quando o usuario volta a aba depois de muito tempo, valida sessao no servidor
    function handleVisibilityChange() {
      if (document.visibilityState === 'visible' && !authListenerPaused.current) {
        supabase.auth.getUser().then(({ data: { user: authUser }, error }) => {
          if (!mounted) return
          if (error || !authUser) {
            // Sessao expirou e nao conseguiu renovar
            console.warn('Auth: sessao expirada ao voltar a aba')
            setUser(null)
            return
          }
          // Sessao valida — invalidar queries pra refetch com dados frescos
          queryClient.invalidateQueries()
        })
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)

    // Intervalo de keep-alive: a cada 4 minutos verifica se a sessao ainda e valida
    // Isso garante que o token seja renovado antes de expirar (padrão Supabase: 3600s)
    const keepAliveInterval = setInterval(() => {
      if (!authListenerPaused.current) {
        supabase.auth.getSession()
      }
    }, 4 * 60 * 1000)

    return () => {
      mounted = false
      clearTimeout(safetyTimeout)
      subscription.unsubscribe()
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      clearInterval(keepAliveInterval)
    }
  }, [fetchUserProfile, queryClient])

  /**
   * Login com email e senha.
   * Busca o perfil diretamente após login para garantir que o user state é atualizado,
   * sem depender apenas do onAuthStateChange (que pode ter race conditions).
   */
  const signIn = useCallback(
    async (
      email: string,
      password: string
    ): Promise<{ error: Error | null }> => {
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        })

        if (error) {
          return { error: new Error(error.message) }
        }

        // Buscar perfil diretamente após login bem-sucedido
        // (não depender apenas do onAuthStateChange que é async e pode falhar)
        if (data.session) {
          const profile = await fetchUserProfile(data.session)
          if (profile) {
            setUser(profile)
          } else {
            // Login OK mas perfil não existe na tabela users
            await supabase.auth.signOut({ scope: 'local' })
            return { error: new Error('Perfil de usuário não encontrado. Contate o administrador.') }
          }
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
    [fetchUserProfile]
  )

  /**
   * Logout.
   */
  const signOut = useCallback(async () => {
    await supabase.auth.signOut({ scope: 'local' })
    setUser(null)
  }, [])

  const pauseAuthListener = useCallback(() => {
    authListenerPaused.current = true
  }, [])

  const resumeAuthListener = useCallback(() => {
    authListenerPaused.current = false
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signOut, pauseAuthListener, resumeAuthListener }}>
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
