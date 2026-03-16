import { useState } from 'react'
import { formatBRL } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import HelpButton from '@/components/HelpButton'
import { useResumoSemanal } from './usePainelFinanceiro'
import FilaSemanaTab from './FilaSemanaTab'
import ParcelasTab from './ParcelasTab'
import CalendarioTab from './CalendarioTab'
import HistoricoTab from './HistoricoTab'
import {
  Clock,
  AlertTriangle,
  CheckCircle2,
  Hourglass,
  CalendarDays,
  ListChecks,
  Layers,
  History,
} from 'lucide-react'

// ---------- Types ----------

type TabId = 'fila' | 'parcelas' | 'calendario' | 'historico'

const TABS: { id: TabId; label: string; icon: typeof Clock }[] = [
  { id: 'fila', label: 'Fila da Semana', icon: ListChecks },
  { id: 'parcelas', label: 'Parcelas', icon: Layers },
  { id: 'calendario', label: 'Calendario', icon: CalendarDays },
  { id: 'historico', label: 'Historico', icon: History },
]

// ---------- Component ----------

export default function PainelFinanceiroPage() {
  const [activeTab, setActiveTab] = useState<TabId>('fila')
  const { data: resumo } = useResumoSemanal()

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Painel Financeiro</h1>
          <p className="text-sm text-slate-500">
            Gestao de pagamentos aprovados, parcelas e execucao
          </p>
        </div>
        <HelpButton pageId="painel-financeiro" />
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          onClick={() => setActiveTab('fila')}
          className={cn(
            'rounded-xl border bg-white p-5 shadow-sm text-left transition-all hover:shadow-md',
            activeTab === 'fila' && 'ring-2 ring-blue-500'
          )}
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100">
              <Clock className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Pagar esta semana</p>
              <p className="text-xl font-bold text-blue-600">
                {formatBRL(resumo?.totalSemana || 0)}
              </p>
              <p className="text-[10px] text-slate-400">{resumo?.qtdSemana || 0} pagamentos</p>
            </div>
          </div>
        </button>

        <div className={cn(
          'rounded-xl border p-5 shadow-sm',
          (resumo?.qtdAtrasado || 0) > 0 ? 'bg-red-50 border-red-200' : 'bg-white'
        )}>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-100">
              <AlertTriangle className="h-5 w-5 text-red-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Atrasados</p>
              <p className={cn('text-xl font-bold', (resumo?.qtdAtrasado || 0) > 0 ? 'text-red-600' : 'text-slate-400')}>
                {formatBRL(resumo?.totalAtrasado || 0)}
              </p>
              <p className="text-[10px] text-slate-400">{resumo?.qtdAtrasado || 0} pagamentos</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-100">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Pago esta semana</p>
              <p className="text-xl font-bold text-green-600">
                {formatBRL(resumo?.totalPagoSemana || 0)}
              </p>
              <p className="text-[10px] text-slate-400">{resumo?.qtdPagoSemana || 0} pagamentos</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100">
              <Hourglass className="h-5 w-5 text-amber-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Aguardando aprovacao</p>
              <p className="text-xl font-bold text-amber-600">
                {formatBRL(resumo?.totalAguardandoAprovacao || 0)}
              </p>
              <p className="text-[10px] text-slate-400">{resumo?.qtdAguardandoAprovacao || 0} pagamentos</p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b">
        <div className="flex gap-1">
          {TABS.map((tab) => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px',
                  activeTab === tab.id
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                )}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
                {tab.id === 'fila' && (resumo?.qtdSemana || 0) > 0 && (
                  <Badge variant="default" className="ml-1 text-[10px] h-5">
                    {resumo?.qtdSemana}
                  </Badge>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'fila' && <FilaSemanaTab />}
      {activeTab === 'parcelas' && <ParcelasTab />}
      {activeTab === 'calendario' && <CalendarioTab />}
      {activeTab === 'historico' && <HistoricoTab />}
    </div>
  )
}
