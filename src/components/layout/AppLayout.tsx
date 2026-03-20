import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from '@/components/layout/Sidebar'
import Header from '@/components/layout/Header'
import ErrorBoundary from '@/components/ErrorBoundary'
import AiChat from '@/components/AiChat'

/** Wrapper que reseta o ErrorBoundary ao mudar de rota — usa key no Outlet */
function RouteErrorBoundary({ children }: { children: React.ReactNode }) {
  return <ErrorBoundary>{children}</ErrorBoundary>
}

export default function AppLayout() {
  const location = useLocation()

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Sidebar fixa a esquerda */}
      <Sidebar />

      {/* Conteudo principal */}
      <div className="lg:pl-64">
        {/* Header */}
        <Header />

        {/* Area de conteudo com scroll */}
        <main className="p-6">
          <RouteErrorBoundary>
            <Outlet key={location.pathname} />
          </RouteErrorBoundary>
        </main>
      </div>

      {/* Assistente IA */}
      <AiChat />
    </div>
  )
}
