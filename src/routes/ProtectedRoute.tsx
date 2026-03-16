import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Skeleton } from '@/components/ui/skeleton'

export default function ProtectedRoute() {
  const { user, loading } = useAuth()

  // Enquanto carrega a sessão, mostra skeleton
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-4">
          <Skeleton className="h-10 w-10 rounded-full" />
          <Skeleton className="h-4 w-32" />
          <p className="text-sm text-slate-400">Carregando...</p>
        </div>
      </div>
    )
  }

  // Se não autenticado, redireciona para login
  if (!user) {
    return <Navigate to="/login" replace />
  }

  // Se o usuário está inativo, faz logout e redireciona
  if (!user.ativo) {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}
