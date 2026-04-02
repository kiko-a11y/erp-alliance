import { QueryClient, QueryClientProvider, QueryCache, MutationCache } from '@tanstack/react-query'
import { AuthProvider } from '@/contexts/AuthContext'
import { TooltipProvider } from '@/components/ui/tooltip'
import AppRouter from '@/routes/AppRouter'
import { supabase } from '@/lib/supabase'

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => {
      console.error(
        `[Query Error] ${query.queryKey.join(' > ')}:`,
        error instanceof Error ? error.message : error
      )
      // Se erro de auth (401/403/JWT), forçar refresh da sessão
      if (error instanceof Error && /401|403|JWT|expired|invalid/i.test(error.message)) {
        supabase.auth.getUser().catch(() => {})
      }
    },
  }),
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      const isAbort = error instanceof DOMException && error.name === 'AbortError'
      const msg = isAbort
        ? 'Requisição expirou (timeout 30s). Verifique sua conexão e tente novamente.'
        : error instanceof Error ? error.message : 'Erro desconhecido'
      console.error('[Mutation Error]:', msg)
      // Se erro de auth, forçar refresh
      if (!isAbort && error instanceof Error && /401|403|JWT|expired|invalid/i.test(error.message)) {
        supabase.auth.getUser().catch(() => {})
      }
      // Mostrar erro ao usuário SE a mutation não tem onError próprio
      if (!mutation.options.onError) {
        alert(`Erro ao salvar: ${msg}`)
      }
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30, // 30 segundos — dados ficam frescos por 30s
      gcTime: 1000 * 60 * 3, // 3 minutos de cache após unmount
      retry: (failureCount, error) => {
        // Não retentar erros de auth
        if (error instanceof Error && /401|403|JWT|expired/i.test(error.message)) return false
        return failureCount < 2
      },
      refetchOnWindowFocus: true, // Refetch ao voltar pra aba
      refetchOnMount: 'always', // Sempre refetch ao montar componente
    },
  },
})

// Exportar queryClient para uso no AuthContext
export { queryClient }

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <AppRouter />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  )
}
