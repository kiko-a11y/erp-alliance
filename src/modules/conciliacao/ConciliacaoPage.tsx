import { useState } from 'react'
import { cn } from '@/lib/utils'
import { FileUp, GitCompare, History } from 'lucide-react'
import HelpButton from '@/components/HelpButton'
import ImportarExtratoTab from './ImportarExtratoTab'
import ConciliacaoTab from './ConciliacaoTab'
import HistoricoTab from './HistoricoTab'

const TABS = [
  { id: 'conciliar', label: 'Conciliar', icon: GitCompare },
  { id: 'importar', label: 'Importar Extrato', icon: FileUp },
  { id: 'historico', label: 'Historico', icon: History },
] as const

type TabId = (typeof TABS)[number]['id']

export default function ConciliacaoPage() {
  const [tab, setTab] = useState<TabId>('conciliar')

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Conciliacao Bancaria</h1>
          <p className="text-sm text-slate-500">
            Importe extratos e concilie com pagamentos e recebimentos do sistema
          </p>
        </div>
        <HelpButton pageId="conciliacao" />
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

      {/* Content */}
      {tab === 'conciliar' && <ConciliacaoTab />}
      {tab === 'importar' && <ImportarExtratoTab onImported={() => setTab('conciliar')} />}
      {tab === 'historico' && <HistoricoTab onSelect={() => setTab('conciliar')} />}
    </div>
  )
}
