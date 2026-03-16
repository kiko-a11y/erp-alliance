import { useState } from 'react'
import { Building2, Users, FileSpreadsheet, Settings, FolderTree } from 'lucide-react'
import BusinessUnitsSection from './components/BusinessUnitsSection'
import UsersSection from './components/UsersSection'
import PlanoContasSection from './components/PlanoContasSection'
import ConfigGeralSection from './components/ConfigGeralSection'
import CentrosDeCustoSection from './components/CentrosDeCustoSection'

type Tab = 'bus' | 'users' | 'plano' | 'centros' | 'geral'

const TABS: Array<{ id: Tab; label: string; icon: React.ElementType }> = [
  { id: 'bus', label: 'Unidades de Negocio', icon: Building2 },
  { id: 'users', label: 'Usuarios', icon: Users },
  { id: 'plano', label: 'Plano de Contas', icon: FileSpreadsheet },
  { id: 'centros', label: 'Centros de Custo', icon: FolderTree },
  { id: 'geral', label: 'Geral', icon: Settings },
]

export default function ConfiguracoesPage() {
  const [tab, setTab] = useState<Tab>('bus')

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Configuracoes</h1>
        <p className="text-sm text-slate-500">Gerencie unidades de negocio, usuarios, plano de contas e configuracoes gerais.</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 rounded-lg border bg-slate-50 p-1">
        {TABS.map((t) => {
          const Icon = t.icon
          const isActive = tab === t.id
          return (
            <button
              key={t.id}
              className={`flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
              onClick={() => setTab(t.id)}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          )
        })}
      </div>

      {/* Content */}
      {tab === 'bus' && <BusinessUnitsSection />}
      {tab === 'users' && <UsersSection />}
      {tab === 'plano' && <PlanoContasSection />}
      {tab === 'centros' && <CentrosDeCustoSection />}
      {tab === 'geral' && <ConfigGeralSection />}
    </div>
  )
}
