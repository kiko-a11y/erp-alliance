import { Loader2 } from 'lucide-react'
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'
import { formatBRL } from '@/lib/formatters'
import type { StatusPagarData } from '../useDashboard'

interface Props {
  data: StatusPagarData[] | undefined
  isLoading: boolean
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function CustomTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null
  const item = payload[0].payload as StatusPagarData

  return (
    <div className="rounded-lg border bg-white p-3 shadow-lg">
      <p className="mb-1 text-sm font-medium text-slate-700">{item.label}</p>
      <p className="text-sm text-slate-600">{formatBRL(item.valor)}</p>
      <p className="text-xs text-slate-400">{item.count} contas</p>
    </div>
  )
}

export default function StatusPieChart({ data, isLoading }: Props) {
  return (
    <div className="rounded-lg border bg-white p-4">
      <h3 className="mb-4 text-sm font-semibold text-slate-700">Contas a Pagar por Status</h3>

      {isLoading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-slate-300" />
        </div>
      ) : !data || data.length === 0 ? (
        <div className="flex h-64 items-center justify-center">
          <p className="text-sm text-slate-400">Sem dados.</p>
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={280}>
          <PieChart>
            <Pie
              data={data}
              dataKey="valor"
              nameKey="label"
              cx="50%"
              cy="50%"
              outerRadius={90}
              innerRadius={50}
              paddingAngle={2}
              label={(({ label, percent }: { label: string; percent: number }) =>
                percent > 0.05 ? `${label} ${(percent * 100).toFixed(0)}%` : ''
              ) as any}
              labelLine={false}
              fontSize={10}
            >
              {data.map((entry) => (
                <Cell key={entry.status} fill={entry.cor} />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
            <Legend
              layout="vertical"
              align="right"
              verticalAlign="middle"
              wrapperStyle={{ fontSize: 11 }}
              formatter={(value: string) => <span className="text-slate-600">{value}</span>}
            />
          </PieChart>
        </ResponsiveContainer>
      )}
    </div>
  )
}
