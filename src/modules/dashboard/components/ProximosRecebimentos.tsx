import { ArrowDownCircle, Loader2, ChevronDown } from 'lucide-react'
import { formatBRL, formatDate } from '@/lib/formatters'
import type { RecebimentoItem } from '../useDashboard'

const OPCOES_DIAS = [7, 15, 30, 45, 60] as const

interface Props {
  data: RecebimentoItem[] | undefined
  isLoading: boolean
  dias: number
  onDiasChange: (dias: number) => void
}

export default function ProximosRecebimentos({ data, isLoading, dias, onDiasChange }: Props) {
  return (
    <div className="rounded-lg border bg-white">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h3 className="text-sm font-semibold text-slate-700">Proximos Recebimentos</h3>
        <div className="relative">
          <select
            value={dias}
            onChange={(e) => onDiasChange(Number(e.target.value))}
            className="appearance-none rounded-md border border-slate-200 bg-slate-50 py-1 pl-2.5 pr-7 text-xs font-medium text-slate-600 focus:border-blue-400 focus:outline-none focus:ring-1 focus:ring-blue-400"
          >
            {OPCOES_DIAS.map((d) => (
              <option key={d} value={d}>
                {d} dias
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        </div>
      </div>

      {isLoading ? (
        <div className="flex h-48 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-slate-300" />
        </div>
      ) : !data || data.length === 0 ? (
        <div className="flex h-48 flex-col items-center justify-center">
          <ArrowDownCircle className="mb-2 h-8 w-8 text-slate-200" />
          <p className="text-sm text-slate-400">Nenhum recebimento nos proximos {dias} dias.</p>
        </div>
      ) : (
        <div className="divide-y max-h-[400px] overflow-y-auto">
          {data.map((item) => {
            const saldo = item.valor - item.valorRecebido

            return (
              <div key={item.id} className="flex items-center justify-between px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-800">
                    {item.cliente}
                    {item.projeto && (
                      <span className="ml-1 text-xs text-slate-400">• {item.projeto}</span>
                    )}
                  </p>
                  <p className="truncate text-xs text-slate-400">{item.descricao}</p>
                </div>
                <div className="ml-3 text-right">
                  <p className="text-sm font-semibold text-blue-600">{formatBRL(saldo)}</p>
                  <p className="text-xs text-slate-400">
                    {item.diasRestantes === 0
                      ? 'Hoje'
                      : item.diasRestantes === 1
                        ? 'Amanha'
                        : `${formatDate(item.dataPrevista)}`}
                  </p>
                </div>
              </div>
            )
          })}
          <div className="px-4 py-2 text-xs text-slate-400 text-right">
            {data.length} conta{data.length !== 1 ? 's' : ''}
            {' • '}
            Total: {formatBRL(data.reduce((s, i) => s + (i.valor - i.valorRecebido), 0))}
          </div>
        </div>
      )}
    </div>
  )
}
