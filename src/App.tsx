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
    onError: (error) => {
      console.error('[Mutation Error]:', error instanceof Error ? error.message : error)
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2, // 2 minutos
      gcTime: 1000 * 60 * 10, // 10 minutos de cache
      retry: (failureCount, error) => {
        // Não retentar erros de auth
        if (error instanceof Error && /401|403|JWT|expired/i.test(error.message)) return false
        return failureCount < 2
      },
      refetchOnWindowFocus: true, // Refetch ao voltar pra aba (fix sessão travada)
      refetchOnMount: true,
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
