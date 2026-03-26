import { Outlet } from 'react-router-dom'
import Sidebar from '@/components/layout/Sidebar'
import Header from '@/components/layout/Header'
import ErrorBoundary from '@/components/ErrorBoundary'
import AiChat from '@/components/AiChat'

export default function AppLayout() {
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
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>

      {/* Assistente IA */}
      <AiChat />
    </div>
  )
}
