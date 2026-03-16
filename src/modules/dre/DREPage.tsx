import { useState } from 'react'
import { cn } from '@/lib/utils'
import { FileSpreadsheet, Building2, BarChart3 } from 'lucide-react'
import HelpButton from '@/components/HelpButton'
import DREProjeto from './components/DREProjeto'
import DREEmpresa from './components/DREEmpresa'
import DREComparativo from './components/DREComparativo'

const TABS = [
  { id: 'projeto', label: 'Por Projeto', icon: FileSpreadsheet },
  { id: 'empresa', label: 'Empresa', icon: Building2 },
  { id: 'comparativo', label: 'Comparativo', icon: BarChart3 },
] as const

type TabId = (typeof TABS)[number]['id']

export default function DREPage() {
  const [tab, setTab] = useState<TabId>('projeto')

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">DRE — Demonstracao de Resultado</h1>
          <p className="text-sm text-slate-500">
            Receitas, custos e margem por projeto, consolidado ou comparativo
          </p>
        </div>
        <HelpButton pageId="dre" />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors',
              tab === t.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            )}
          >
            <t.icon className="h-4 w-4" />
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'projeto' && <DREProjeto />}
      {tab === 'empresa' && <DREEmpresa />}
      {tab === 'comparativo' && <DREComparativo />}
    </div>
  )
}
