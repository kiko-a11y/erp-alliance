import { Loader2 } from 'lucide-react'
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { formatBRL } from '@/lib/formatters'
import type { TopItem } from '../useMeuPainel'

// ─── Paleta de cores ────────────────────────────────────

const COLORS = [
  '#3b82f6', '#22c55e', '#f59e0b', '#ef4444',
  '#8b5cf6', '#06b6d4', '#ec4899', '#64748b',
]

// ─── Tooltip customizado ────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function CustomTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null
  const item = payload[0]
  return (
    <div className="rounded-lg border bg-white p-3 shadow-lg">
      <p className="text-sm font-medium text-slate-700">{item.name || item.payload?.nome}</p>
      <p className="text-sm text-slate-600">{formatBRL(item.value)}</p>
    </div>
  )
}

// ─── Top Grupos (Pie) ───────────────────────────────────

interface ChartProps {
  data: TopItem[] | undefined
  isLoading: boolean
}

function formatCompact(centavos: number): string {
  const reais = centavos / 100
  if (reais >= 1_000_000) return `${(reais / 1_000_000).toFixed(1)}M`
  if (reais >= 1_000) return `${(reais / 1_000).toFixed(0)}k`
  return reais.toFixed(0)
}

export function TopGruposChart({ data, isLoading }: ChartProps) {
  return (
    <div className="rounded-lg border bg-white p-4">
      <h3 className="mb-4 text-sm font-semibold text-slate-700">Top Grupos Programados</h3>

      {isLoading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-slate-300" />
        </div>
      ) : !data || data.length === 0 ? (
        <div className="flex h-64 items-center justify-center">
          <p className="text-sm text-slate-400">Sem dados no periodo.</p>
        </div>
      ) : (
        <div className="flex items-center gap-4">
          <ResponsiveContainer width="50%" height={240}>
            <PieChart>
              <Pie
                data={data}
                dataKey="valor"
                nameKey="nome"
                cx="50%"
                cy="50%"
                outerRadius={90}
                strokeWidth={2}
              >
                {data.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>

          <div className="flex-1 space-y-1.5">
            {data.map((item, i) => (
              <div key={item.nome} className="flex items-center gap-2 text-xs">
                <div
                  className="h-3 w-3 rounded-sm flex-shrink-0"
                  style={{ backgroundColor: COLORS[i % COLORS.length] }}
                />
                <span className="flex-1 truncate text-slate-600">{item.nome}</span>
                <span className="font-mono text-slate-500">{formatCompact(item.valor)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Top Fornecedores (Bar horizontal) ──────────────────

export function TopFornecedoresChart({ data, isLoading }: ChartProps) {
  return (
    <div className="rounded-lg border bg-white p-4">
      <h3 className="mb-4 text-sm font-semibold text-slate-700">Top Fornecedores Programados</h3>

      {isLoading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-slate-300" />
        </div>
      ) : !data || data.length === 0 ? (
        <div className="flex h-64 items-center justify-center">
          <p className="text-sm text-slate-400">Sem dados no periodo.</p>
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={Math.max(240, data.length * 36)}>
          <BarChart data={data} layout="vertical" margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
            <XAxis
              type="number"
              tick={{ fontSize: 11, fill: '#64748b' }}
              tickFormatter={(v) => formatCompact(v)}
            />
            <YAxis
              type="category"
              dataKey="nome"
              tick={{ fontSize: 11, fill: '#64748b' }}
              width={120}
            />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="valor" name="Valor" fill="#3b82f6" radius={[0, 4, 4, 0]} barSize={24} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  )
}
