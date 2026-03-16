import { useMemo } from 'react'
import { Loader2 } from 'lucide-react'
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'
import { formatBRL } from '@/lib/formatters'
import type { FluxoMesData } from '../useDashboard'

interface Props {
  data: FluxoMesData[] | undefined
  isLoading: boolean
}

interface FluxoComSaldo extends FluxoMesData {
  saldo: number
  saldoAcumulado: number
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
    </div>
  )
}

export default function FluxoChart({ data, isLoading }: Props) {
  const dataComSaldo: FluxoComSaldo[] = useMemo(() => {
    if (!data) return []

    let acumulado = 0
    return data.map((item) => {
      const saldo = item.entradas - item.saidas
      acumulado += saldo
      return {
        ...item,
        saldo,
        saldoAcumulado: acumulado,
      }
    })
  }, [data])

  return (
    <div className="rounded-lg border bg-white p-4">
      <h3 className="mb-4 text-sm font-semibold text-slate-700">
        Fluxo de Caixa — Ultimos 6 Meses
      </h3>

      {isLoading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-slate-300" />
        </div>
      ) : dataComSaldo.length === 0 ? (
        <div className="flex h-64 items-center justify-center">
          <p className="text-sm text-slate-400">Sem dados no periodo.</p>
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={280}>
          <ComposedChart data={dataComSaldo} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="mes" tick={{ fontSize: 12, fill: '#64748b' }} />
            <YAxis
              tick={{ fontSize: 11, fill: '#64748b' }}
              tickFormatter={(v) => formatCompact(v)}
              width={60}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend
              wrapperStyle={{ fontSize: 12 }}
              formatter={(value: string) => <span className="text-slate-600">{value}</span>}
            />
            <Bar dataKey="entradas" name="Entradas" fill="#22c55e" radius={[4, 4, 0, 0]} />
            <Bar dataKey="saidas" name="Saidas" fill="#ef4444" radius={[4, 4, 0, 0]} />
            <Line
              type="monotone"
              dataKey="saldoAcumulado"
              name="Saldo Acumulado"
              stroke="#3b82f6"
              strokeWidth={2.5}
              dot={{ r: 4, fill: '#3b82f6', strokeWidth: 0 }}
              activeDot={{ r: 6, fill: '#3b82f6' }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </div>
  )
}
