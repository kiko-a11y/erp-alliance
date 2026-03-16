import { Loader2 } from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'
import { formatBRL } from '@/lib/formatters'
import type { FaturamentoMesItem } from '../useDashboard'

interface Props {
  data: FaturamentoMesItem[] | undefined
  isLoading: boolean
}

function formatCompact(centavos: number): string {
  const reais = centavos / 100
  if (reais >= 1_000_000) return `${(reais / 1_000_000).toFixed(1)}M`
  if (reais >= 1_000) return `${(reais / 1_000).toFixed(0)}k`
  return reais.toFixed(0)
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null

  return (
    <div className="rounded-lg border bg-white p-3 shadow-lg">
      <p className="mb-1 text-sm font-medium text-slate-700">{label}</p>
      {payload.map((entry: any) => (
        <p key={entry.name} className="text-sm" style={{ color: entry.color }}>
          {entry.name}: {formatBRL(entry.value)}
        </p>
      ))}
      {payload.length >= 2 && (
        <p className="mt-1 border-t pt-1 text-xs text-slate-500">
          Taxa: {payload[0].value > 0
            ? `${Math.round((payload[1].value / payload[0].value) * 100)}%`
            : '—'}
        </p>
      )}
    </div>
  )
}

export default function EvolucaoFaturamento({ data, isLoading }: Props) {
  return (
    <div className="rounded-lg border bg-white p-4">
      <h3 className="mb-4 text-sm font-semibold text-slate-700">
        Evolucao do Faturamento — 12 Meses
      </h3>

      {isLoading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-slate-300" />
        </div>
      ) : !data || data.length === 0 ? (
        <div className="flex h-64 items-center justify-center">
          <p className="text-sm text-slate-400">Sem dados no periodo.</p>
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="mes" tick={{ fontSize: 11, fill: '#64748b' }} />
            <YAxis
              tick={{ fontSize: 11, fill: '#64748b' }}
              tickFormatter={(v) => formatCompact(v)}
              width={55}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend
              wrapperStyle={{ fontSize: 12 }}
              formatter={(value: string) => <span className="text-slate-600">{value}</span>}
            />
            <Bar dataKey="previsto" name="Previsto" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
            <Bar dataKey="realizado" name="Realizado" fill="#22c55e" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  )
}
