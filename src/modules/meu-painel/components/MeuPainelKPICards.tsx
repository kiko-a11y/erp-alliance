import { DollarSign, Hash, Building2, Loader2 } from 'lucide-react'
import { formatBRL } from '@/lib/formatters'
import type { MeuPainelKPIs } from '../useMeuPainel'

interface Props {
  data: MeuPainelKPIs | undefined
  isLoading: boolean
  isError?: boolean
}

interface CardProps {
  label: string
  valor: string
  sub?: string
  icon: React.ElementType
  cor: 'green' | 'blue' | 'purple'
}

const corClasses: Record<string, { bg: string; icon: string; text: string }> = {
  green: { bg: 'bg-emerald-50', icon: 'text-emerald-600', text: 'text-emerald-700' },
  blue: { bg: 'bg-blue-50', icon: 'text-blue-600', text: 'text-blue-700' },
  purple: { bg: 'bg-purple-50', icon: 'text-purple-600', text: 'text-purple-700' },
}

function KPICard({ label, valor, sub, icon: Icon, cor }: CardProps) {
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
        </div>
      </div>
    </div>
  )
}

export default function MeuPainelKPICards({ data, isLoading, isError }: Props) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex h-[88px] items-center justify-center rounded-lg border bg-white">
            <Loader2 className="h-5 w-5 animate-spin text-slate-300" />
          </div>
        ))}
      </div>
    )
  }

  if (isError || !data) return null

  const topFornecedorNome = data.topFornecedores[0]?.nome ?? '—'

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <KPICard
        label="Total Programado (Mes)"
        valor={formatBRL(data.totalProgramado)}
        sub={`${data.totalProgramadoCount} programacoes`}
        icon={DollarSign}
        cor="green"
      />
      <KPICard
        label="Qtd Programacoes"
        valor={String(data.totalProgramadoCount)}
        icon={Hash}
        cor="blue"
      />
      <KPICard
        label="Top Fornecedor"
        valor={topFornecedorNome}
        sub={data.topFornecedores[0] ? formatBRL(data.topFornecedores[0].valor) : undefined}
        icon={Building2}
        cor="purple"
      />
    </div>
  )
}
