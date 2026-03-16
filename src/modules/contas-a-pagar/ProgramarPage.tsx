import { useAuth } from '@/contexts/AuthContext'
import ContaPagarForm from './ContaPagarForm'

export default function ProgramarPage() {
  const { user } = useAuth()

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-10 bg-white border-b border-slate-200 px-4 py-3">
        <div className="mx-auto max-w-3xl flex items-center justify-between">
          <h1 className="text-lg font-bold text-slate-800">naSala ERP</h1>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">{user?.nome}</span>
          </div>
        </div>
      </header>
      <main className="px-4 py-6">
        <ContaPagarForm standalone />
      </main>
    </div>
  )
}
