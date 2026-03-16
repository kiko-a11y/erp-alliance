import { useState } from 'react'
import { formatBRL } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import HelpButton from '@/components/HelpButton'
import { useResumoRecebiveis } from './useDashboardRecebiveis'
import VencendoTab from './tabs/VencendoTab'
import InadimplentesTab from './tabs/InadimplentesTab'
import PorClienteTab from './tabs/PorClienteTab'
import HistoricoTab from './tabs/HistoricoTab'
import SemNotaTab from './tabs/SemNotaTab'
import {
  Clock,
  AlertTriangle,
  CheckCircle2,
  DollarSign,
  FileX,
  CalendarCheck,
  Users,
  History,
  FileWarning,
} from 'lucide-react'

// ---------- Types ----------

type TabId = 'vencendo' | 'inadimplentes' | 'por-cliente' | 'historico' | 'sem-nota'

const TABS: { id: TabId; label: string; icon: typeof Clock }[] = [
  { id: 'vencendo', label: 'Vencendo', icon: CalendarCheck },
  { id: 'inadimplentes', label: 'Inadimplentes', icon: AlertTriangle },
  { id: 'sem-nota', label: 'Sem Nota', icon: FileWarning },
  { id: 'por-cliente', label: 'Por Cliente', icon: Users },
  { id: 'historico', label: 'Historico', icon: History },
]

// ---------- Component ----------

export default function DashboardRecebiveisPage() {
  const [activeTab, setActiveTab] = useState<TabId>('vencendo')
  const { data: resumo } = useResumoRecebiveis()

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Dashboard de Recebiveis</h1>
          <p className="text-sm text-slate-500">
            Visao consolidada de recebiveis, inadimplencia e notas fiscais
          </p>
        </div>
        <HelpButton pageId="dashboard-recebiveis" />
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {/* Vencendo esta semana */}
        <button
          onClick={() => setActiveTab('vencendo')}
          className={cn(
            'rounded-xl border bg-white p-5 shadow-sm text-left transition-all hover:shadow-md',
            activeTab === 'vencendo' && 'ring-2 ring-blue-500'
          )}
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100">
              <Clock className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Vencendo esta semana</p>
              <p className="text-xl font-bold text-blue-600">
                {formatBRL(resumo?.totalVencendoSemana || 0)}
              </p>
              <p className="text-[10px] text-slate-400">{resumo?.qtdVencendoSemana || 0} itens</p>
            </div>
          </div>
        </button>

        {/* Inadimplentes */}
        <button
          onClick={() => setActiveTab('inadimplentes')}
          className={cn(
            'rounded-xl border p-5 shadow-sm text-left transition-all hover:shadow-md',
            (resumo?.qtdInadimplente || 0) > 0 ? 'bg-red-50 border-red-200' : 'bg-white',
            activeTab === 'inadimplentes' && 'ring-2 ring-red-500'
          )}
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-100">
              <AlertTriangle className="h-5 w-5 text-red-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Inadimplentes</p>
              <p className={cn(
                'text-xl font-bold',
                (resumo?.qtdInadimplente || 0) > 0 ? 'text-red-600' : 'text-slate-400'
              )}>
                {formatBRL(resumo?.totalInadimplente || 0)}
              </p>
              <p className="text-[10px] text-slate-400">{resumo?.qtdInadimplente || 0} itens</p>
            </div>
          </div>
        </button>

        {/* Recebido este mês */}
        <button
          onClick={() => setActiveTab('historico')}
          className={cn(
            'rounded-xl border bg-white p-5 shadow-sm text-left transition-all hover:shadow-md',
            activeTab === 'historico' && 'ring-2 ring-emerald-500'
          )}
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Recebido este mes</p>
              <p className="text-xl font-bold text-emerald-600">
                {formatBRL(resumo?.totalRecebidoMes || 0)}
              </p>
              <p className="text-[10px] text-slate-400">{resumo?.qtdRecebidoMes || 0} itens</p>
            </div>
          </div>
        </button>

        {/* Total em aberto */}
        <button
          onClick={() => setActiveTab('por-cliente')}
          className={cn(
            'rounded-xl border bg-white p-5 shadow-sm text-left transition-all hover:shadow-md',
            activeTab === 'por-cliente' && 'ring-2 ring-purple-500'
          )}
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-100">
              <DollarSign className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Total em aberto</p>
              <p className="text-xl font-bold text-purple-600">
                {formatBRL(resumo?.totalEmAberto || 0)}
              </p>
              <p className="text-[10px] text-slate-400">{resumo?.qtdEmAberto || 0} itens</p>
            </div>
          </div>
        </button>

        {/* Sem Nota Fiscal */}
        <button
          onClick={() => setActiveTab('sem-nota')}
          className={cn(
            'rounded-xl border p-5 shadow-sm text-left transition-all hover:shadow-md',
            (resumo?.qtdSemNota || 0) > 0 ? 'bg-amber-50 border-amber-200' : 'bg-white',
            activeTab === 'sem-nota' && 'ring-2 ring-amber-500'
          )}
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100">
              <FileX className="h-5 w-5 text-amber-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Sem Nota Fiscal</p>
              <p className={cn(
                'text-xl font-bold',
                (resumo?.qtdSemNota || 0) > 0 ? 'text-amber-600' : 'text-slate-400'
              )}>
                {formatBRL(resumo?.totalSemNota || 0)}
              </p>
              <p className="text-[10px] text-slate-400">{resumo?.qtdSemNota || 0} itens</p>
            </div>
          </div>
        </button>
      </div>

      {/* Tabs */}
      <div className="rounded-xl border bg-white p-6 shadow-sm">
        {/* Tab bar */}
        <div className="mb-4 flex gap-1 overflow-x-auto border-b pb-2">
          {TABS.map((tab) => {
            const Icon = tab.icon
            const isActive = activeTab === tab.id

            // Badge counts
            let badgeCount = 0
            if (tab.id === 'vencendo') badgeCount = resumo?.qtdVencendoSemana || 0
            if (tab.id === 'inadimplentes') badgeCount = resumo?.qtdInadimplente || 0
            if (tab.id === 'sem-nota') badgeCount = resumo?.qtdSemNota || 0

            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap',
                  isActive
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700'
                )}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
                {badgeCount > 0 && (
                  <Badge
                    variant={tab.id === 'inadimplentes' ? 'destructive' : tab.id === 'sem-nota' ? 'warning' : 'default'}
                    className="ml-1 text-[10px] px-1.5"
                  >
                    {badgeCount}
                  </Badge>
                )}
              </button>
            )
          })}
        </div>

        {/* Tab content */}
        {activeTab === 'vencendo' && <VencendoTab />}
        {activeTab === 'inadimplentes' && <InadimplentesTab />}
        {activeTab === 'por-cliente' && <PorClienteTab />}
        {activeTab === 'historico' && <HistoricoTab />}
        {activeTab === 'sem-nota' && <SemNotaTab />}
      </div>
    </div>
  )
}
