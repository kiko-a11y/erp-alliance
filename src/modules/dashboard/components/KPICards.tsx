import {
  DollarSign,
  Clock,
  ArrowDownCircle,
  AlertTriangle,
  FolderKanban,
  TrendingUp,
  TrendingDown,
  Loader2,
  ArrowUp,
  ArrowDown,
  Minus,
  Building2,
} from 'lucide-react'
import { formatBRL } from '@/lib/formatters'
import type { KPIComparativo } from '../useDashboard'

interface Props {
  data: KPIComparativo | undefined
  margemMedia: number
  isLoading: boolean
}

interface CardProps {
  label: string
  valor: string
  sub?: string
  icon: React.ElementType
  cor: 'green' | 'red' | 'blue' | 'amber' | 'purple' | 'slate' | 'teal'
  variacao?: {
    pct: number
    invertido?: boolean // true = queda é boa (ex: inadimplência)
  }
}

const corClasses: Record<string, { bg: string; icon: string; text: string }> = {
  green: { bg: 'bg-emerald-50', icon: 'text-emerald-600', text: 'text-emerald-700' },
  red: { bg: 'bg-red-50', icon: 'text-red-600', text: 'text-red-700' },
  blue: { bg: 'bg-blue-50', icon: 'text-blue-600', text: 'text-blue-700' },
  amber: { bg: 'bg-amber-50', icon: 'text-amber-600', text: 'text-amber-700' },
  purple: { bg: 'bg-purple-50', icon: 'text-purple-600', text: 'text-purple-700' },
  slate: { bg: 'bg-slate-50', icon: 'text-slate-600', text: 'text-slate-700' },
  teal: { bg: 'bg-teal-50', icon: 'text-teal-600', text: 'text-teal-700' },
}

function calcVariacao(atual: number, anterior: number): number {
  if (anterior === 0) return atual > 0 ? 100 : atual < 0 ? -100 : 0
  return ((atual - anterior) / Math.abs(anterior)) * 100
}

function VariacaoIndicator({ pct, invertido }: { pct: number; invertido?: boolean }) {
  if (Math.abs(pct) < 0.5) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-slate-400">
        <Minus className="h-2.5 w-2.5" />
        estavel
      </span>
    )
  }

  const subiu = pct > 0
  const bom = invertido ? !subiu : subiu

  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[10px] font-semibold ${
        bom ? 'text-emerald-600' : 'text-red-500'
      }`}
    >
      {subiu ? (
        <ArrowUp className="h-2.5 w-2.5" />
      ) : (
        <ArrowDown className="h-2.5 w-2.5" />
      )}
      {Math.abs(Math.round(pct))}%
      <span className="font-normal text-slate-400 ml-0.5">vs mes ant.</span>
    </span>
  )
}

function KPICard({ label, valor, sub, icon: Icon, cor, variacao }: CardProps) {
  const c = corClasses[cor]
  return (
    <div className="rounded-lg border bg-white p-4">
      <div className="flex items-center gap-3">
        <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${c.bg}`}>
          <Icon className={`h-5 w-5 ${c.icon}`} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-slate-500">{label}</p>
          <p className={`text-lg font-bold ${c.text}`}>{valor}</p>
          {sub && <p className="text-xs text-slate-400">{sub}</p>}
          {variacao !== undefined && (
            <VariacaoIndicator pct={variacao.pct} invertido={variacao.invertido} />
          )}
        </div>
      </div>
    </div>
  )
}

export default function KPICards({ data, margemMedia, isLoading }: Props) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex h-[104px] items-center justify-center rounded-lg border bg-white">
            <Loader2 className="h-5 w-5 animate-spin text-slate-300" />
          </div>
        ))}
      </div>
    )
  }

  if (!data) return null

  const { atual, anterior } = data
  const saldoCor = atual.saldoLiquido >= 0 ? 'green' : 'red'

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
      <KPICard
        label="Saldo do Mes"
        valor={formatBRL(atual.saldoLiquido)}
        icon={DollarSign}
        cor={saldoCor}
        variacao={{ pct: calcVariacao(atual.saldoLiquido, anterior.saldoLiquido) }}
      />
      <KPICard
        label="A Pagar Pendente"
        valor={formatBRL(atual.aPagarPendente)}
        sub={`${atual.aPagarPendenteQtd} contas`}
        icon={Clock}
        cor="amber"
        variacao={{ pct: calcVariacao(atual.aPagarPendente, anterior.aPagarPendente), invertido: true }}
      />
      <KPICard
        label="A Receber (Mes)"
        valor={formatBRL(atual.aReceber)}
        sub={`${atual.aReceberQtd} contas`}
        icon={ArrowDownCircle}
        cor="blue"
        variacao={{ pct: calcVariacao(atual.aReceber, anterior.aReceber) }}
      />
      <KPICard
        label="Inadimplencia"
        valor={formatBRL(atual.inadimplencia)}
        sub={`${atual.inadimplenciaQtd} vencidas`}
        icon={AlertTriangle}
        cor={atual.inadimplencia > 0 ? 'red' : 'green'}
        variacao={{ pct: calcVariacao(atual.inadimplencia, anterior.inadimplencia), invertido: true }}
      />
      <KPICard
        label="Projetos Ativos"
        valor={String(atual.projetosAtivos)}
        icon={FolderKanban}
        cor="purple"
      />
      <KPICard
        label="Margem Media"
        valor={`${(margemMedia / 100).toFixed(1)}%`}
        icon={margemMedia >= 0 ? TrendingUp : TrendingDown}
        cor={margemMedia >= 0 ? 'green' : 'red'}
      />
      {data.atual.margemInterna > 0 && (
        <KPICard
          label="Margem Interna"
          valor={formatBRL(data.atual.margemInterna)}
          icon={Building2}
          cor="teal"
        />
      )}
    </div>
  )
}
