import { useState } from 'react'
import { FileOutput, List, Upload } from 'lucide-react'
import HelpButton from '@/components/HelpButton'
import GerarRemessaTab from './GerarRemessaTab'
import RemessasListTab from './RemessasListTab'
import RetornosTab from './RetornosTab'

type Tab = 'gerar' | 'remessas' | 'retornos'

const TABS: Array<{ key: Tab; label: string; icon: React.ReactNode }> = [
  { key: 'gerar', label: 'Gerar Remessa', icon: <FileOutput className="h-4 w-4" /> },
  { key: 'remessas', label: 'Remessas', icon: <List className="h-4 w-4" /> },
  { key: 'retornos', label: 'Retornos', icon: <Upload className="h-4 w-4" /> },
]

export default function RemessasPage() {
  const [tab, setTab] = useState<Tab>('gerar')

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Remessas CNAB</h1>
          <p className="text-sm text-slate-500">
            Gere arquivos de remessa bancaria e processe retornos
          </p>
        </div>
        <HelpButton pageId="remessas" />
      </div>

      {/* Tabs */}
      <div className="border-b border-slate-200">
        <nav className="-mb-px flex gap-6">
          {TABS.map(({ key, label, icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex items-center gap-2 border-b-2 px-1 py-3 text-sm font-medium transition-colors ${
                tab === key
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'
              }`}
            >
              {icon}
              {label}
            </button>
          ))}
        </nav>
      </div>

      {/* Conteudo da tab */}
      {tab === 'gerar' && <GerarRemessaTab />}
      {tab === 'remessas' && <RemessasListTab />}
      {tab === 'retornos' && <RetornosTab />}
    </div>
  )
}
