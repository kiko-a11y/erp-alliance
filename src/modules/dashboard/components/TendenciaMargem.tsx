import { Loader2 } from 'lucide-react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts'
import { formatBRL } from '@/lib/formatters'
import type { MargemMesItem } from '../useDashboard'

interface Props {
  data: MargemMesItem[] | undefined
  isLoading: boolean
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null

  const item = payload[0]?.payload as MargemMesItem
  if (!item) return null

  return (
    <div className="rounded-lg border bg-white p-3 shadow-lg">
      <p className="mb-1.5 text-sm font-medium text-slate-700">{label}</p>
      <div className="space-y-0.5 text-xs">
        <p className="text-blue-600">Receita: {formatBRL(item.receita)}</p>
        <p className="text-red-500">Custo: {formatBRL(item.custo)}</p>
        <p className={`font-semibold ${item.margem >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
          Margem: {formatBRL(item.margem)} ({item.margemPct}%)
        </p>
      </div>
    </div>
  )
}

export default function TendenciaMargem({ data, isLoading }: Props) {
  return (
    <div className="rounded-lg border bg-white p-4">
      <h3 className="mb-4 text-sm font-semibold text-slate-700">
        Tendencia de Margem — 12 Meses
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
          <AreaChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
            <defs>
              <linearGradient id="gradientMargem" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="mes" tick={{ fontSize: 11, fill: '#64748b' }} />
            <YAxis
              tick={{ fontSize: 11, fill: '#64748b' }}
              tickFormatter={(v) => `${v}%`}
              width={50}
            />
            <Tooltip content={<CustomTooltip />} />
            <ReferenceLine y={0} stroke="#94a3b8" strokeDasharray="3 3" />
            <Area
              type="monotone"
              dataKey="margemPct"
              stroke="#10b981"
              strokeWidth={2}
              fill="url(#gradientMargem)"
              dot={{ r: 3, fill: '#10b981', strokeWidth: 0 }}
              activeDot={{ r: 5, fill: '#10b981' }}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </div>
  )
}
